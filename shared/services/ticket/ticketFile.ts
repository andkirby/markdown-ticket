import type { Stats } from 'node:fs'
import { randomBytes } from 'node:crypto'
import { chmod, chown, link, lstat, mkdir, open, readFile, realpath, rename, stat, unlink } from 'node:fs/promises'
import * as path from 'node:path'
import process from 'node:process'

/**
 * The single writer for ticket files (create, attribute and section edits,
 * rename, `MarkdownService.writeMarkdownFile`).
 *
 * - Content is written to a temp file beside the ticket and renamed over it,
 *   so a ticket is either fully replaced or left unchanged. A failed write
 *   removes its temp file. Temp files end in `.tmp` and lock files in `.lock`,
 *   so ticket scans and the `*.md` file watcher never see them.
 * - Creating never replaces an existing file (hard link of the temp file).
 * - Mutations pass the content their change was computed from. The write is
 *   refused with TicketWriteConflictError when the file no longer holds it.
 *   MDT writers in any process (server, CLI, MCP) take a short-lived lock file
 *   for the check-and-replace step, so two of them cannot both pass the check.
 *   A lock older than LOCK_STALE_MS is treated as left by a crashed process and
 *   removed. Writers that do not use MDT (an editor, git checkout, an agent
 *   editing the file) are still only detected up to the check: a change made
 *   between the check and the rename, a sub-millisecond window, is replaced.
 */

const LOCK_STALE_MS = 10_000
const LOCK_WAIT_MS = 3_000
const CONFLICT_ATTEMPTS = 3

export const TICKET_WRITE_CONFLICT = 'ticket_write_conflict'

/** The ticket changed (or moved) after it was read; nothing was written. */
export class TicketWriteConflictError extends Error {
  readonly code = TICKET_WRITE_CONFLICT
  readonly status = 409
  constructor(readonly filePath: string, reason: string) {
    super(`Ticket file ${path.basename(filePath)} ${reason}; nothing was written. Retry the change against the current file.`)
    this.name = 'TicketWriteConflictError'
  }
}

function errorCode(error: unknown): string | undefined {
  return error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? error.code : undefined
}

function withCode(message: string, error: unknown): Error {
  // Keep the fs reason and code visible to callers that map EACCES/EBUSY/EEXIST by message or code.
  const reason = error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error)
  return Object.assign(new Error(`${message}: ${reason}`, { cause: error }), { code: errorCode(error) })
}

function tempPathFor(target: string): string {
  return `${target}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`
}

async function resolveTarget(filePath: string): Promise<string> {
  return realpath(filePath).catch(() => filePath)
}

/** Write and flush a new temp file; the target keeps its mode and, where allowed, its owner. */
async function writeTemp(temp: string, content: string, like?: Stats): Promise<void> {
  await mkdir(path.dirname(temp), { recursive: true })
  const handle = await open(temp, 'wx')
  try {
    await handle.writeFile(content, 'utf8')
    await handle.sync()
  }
  finally {
    await handle.close()
  }
  if (like) {
    await chown(temp, like.uid, like.gid).catch(() => {})
    await chmod(temp, like.mode & 0o7777)
  }
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/**
 * Cross-process lock held only for check-and-replace (milliseconds). A crash
 * while holding it leaves `<ticket>.lock`; the next writer removes it once it
 * is older than LOCK_STALE_MS. Exclusion can fail only after a crash or a
 * suspension longer than LOCK_STALE_MS inside the lock: two writers breaking
 * the same stale lock at the same moment, or the suspended one resuming, could
 * proceed together.
 */
async function withLock<T>(target: string, action: () => Promise<T>): Promise<T> {
  const lockPath = `${target}.lock`
  const deadline = Date.now() + LOCK_WAIT_MS
  for (;;) {
    try {
      const handle = await open(lockPath, 'wx')
      await handle.writeFile(`${process.pid} ${new Date().toISOString()}\n`).finally(() => handle.close())
      break
    }
    catch (error) {
      if (errorCode(error) !== 'EEXIST')
        throw withCode(`Failed to lock ${target}`, error)
      const age = await stat(lockPath).then(stats => Date.now() - stats.mtimeMs, () => undefined)
      if (age === undefined)
        continue
      // Also stale when dated in the future (clock change), so it cannot stay stuck.
      if (Math.abs(age) > LOCK_STALE_MS) {
        await unlink(lockPath).catch(() => {})
        continue
      }
      if (Date.now() > deadline)
        throw new TicketWriteConflictError(target, `is being written by another process (lock ${path.basename(lockPath)} held for ${Math.round(age)} ms)`)
      await sleep(5 + Math.random() * 20)
    }
  }
  try {
    return await action()
  }
  finally {
    await unlink(lockPath).catch(() => {})
  }
}

async function readCurrent(target: string): Promise<string | undefined> {
  try {
    return await readFile(target, 'utf8')
  }
  catch (error) {
    if (errorCode(error) === 'ENOENT')
      return undefined
    throw error
  }
}

export interface ReplaceTicketFileOptions {
  /** Content the new content was computed from; the write fails with TicketWriteConflictError if the file differs. */
  expected?: string
}

/**
 * Replace a ticket file atomically. A symlinked ticket keeps its link; the
 * target keeps its permissions and, where the process may set it, its owner.
 */
export async function replaceTicketFile(filePath: string, content: string, options: ReplaceTicketFileOptions = {}): Promise<void> {
  const target = await resolveTarget(filePath)
  const temp = tempPathFor(target)
  try {
    await writeTemp(temp, content, await stat(target).catch(() => undefined))
    if (options.expected === undefined) {
      await rename(temp, target)
      return
    }
    const expected = options.expected
    await withLock(target, async () => {
      const current = await readCurrent(target)
      if (current === undefined)
        throw new TicketWriteConflictError(target, 'was moved or deleted after it was read')
      if (current !== expected)
        throw new TicketWriteConflictError(target, 'changed after it was read')
      await rename(temp, target)
    })
  }
  catch (error) {
    await unlink(temp).catch(() => {})
    if (error instanceof TicketWriteConflictError)
      throw error
    throw withCode(`Failed to write ${target}`, error)
  }
}

/**
 * Create a ticket file that must not exist yet. Fails with code EEXIST and
 * leaves the existing file untouched. On filesystems without hard links the
 * existence check and the rename are separate steps.
 */
export async function createTicketFile(filePath: string, content: string): Promise<void> {
  const temp = tempPathFor(filePath)
  try {
    await writeTemp(temp, content)
    try {
      await link(temp, filePath)
    }
    catch (error) {
      const code = errorCode(error)
      if (code !== 'EPERM' && code !== 'ENOTSUP' && code !== 'EOPNOTSUPP' && code !== 'ENOSYS')
        throw error
      if (await lstat(filePath).then(() => true, () => false))
        throw Object.assign(new Error(`EEXIST: file already exists, ${filePath}`), { code: 'EEXIST' })
      await rename(temp, filePath)
    }
  }
  catch (error) {
    throw withCode(`Failed to create ${filePath}`, error)
  }
  finally {
    await unlink(temp).catch(() => {})
  }
}

/**
 * Rename a ticket file in one atomic step, so an interruption leaves exactly
 * one file under either name. Refuses to replace a different existing file
 * (a case-only rename of the same file is allowed). Holds the source lock, so
 * a concurrent MDT write to the old path fails with a conflict instead of
 * recreating it.
 */
export async function moveTicketFile(from: string, to: string, options: ReplaceTicketFileOptions = {}): Promise<void> {
  const target = await resolveTarget(from)
  await withLock(target, async () => {
    const source = await lstat(from).catch(() => undefined)
    if (!source)
      throw new TicketWriteConflictError(from, 'was moved or deleted after it was read')
    if (options.expected !== undefined && await readCurrent(target) !== options.expected)
      throw new TicketWriteConflictError(from, 'changed after it was read')
    const existing = await lstat(to).catch(() => undefined)
    if (existing && (existing.ino !== source.ino || existing.dev !== source.dev))
      throw Object.assign(new Error(`Cannot rename ${path.basename(from)}: ${path.basename(to)} already exists`), { code: 'EEXIST' })
    try {
      await rename(from, to)
    }
    catch (error) {
      throw withCode(`Failed to rename ${from} to ${to}`, error)
    }
  })
}

/**
 * Run a read-compute-write operation again when the file changed underneath
 * it, so the change is applied to the latest content. After CONFLICT_ATTEMPTS
 * conflicts the TicketWriteConflictError is returned to the caller.
 */
export async function retryOnWriteConflict<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation()
    }
    catch (error) {
      if (!(error instanceof TicketWriteConflictError) || attempt >= CONFLICT_ATTEMPTS)
        throw error
    }
  }
}
