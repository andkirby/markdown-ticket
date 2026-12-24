import type { Stats } from 'node:fs'
import { Buffer } from 'node:buffer'
import { execFile } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { chmod, chown, link, lstat, mkdir, open, readdir, readFile, readlink, realpath, rename, stat, unlink } from 'node:fs/promises'
import os from 'node:os'
import * as path from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'

/**
 * The single writer for ticket files (create, attribute and section edits,
 * rename, `MarkdownService.writeMarkdownFile`).
 *
 * - Content is written to a temp file beside the ticket and renamed over it,
 *   so a ticket is either fully replaced or left unchanged. A failed write
 *   removes its temp file. Temp files end in `.tmp` and lock files in `.lock`,
 *   so ticket scans and the `*.md` file watcher never see them.
 * - A new name (create, rename) is published with a hard link of the temp
 *   file, which fails when the name exists. Without hard links the name is
 *   first claimed with an exclusive empty file that the temp file then
 *   replaces; an interruption can leave that empty file behind.
 * - Mutations pass the content their change was computed from. The write is
 *   refused with TicketWriteConflictError when the file no longer holds those
 *   exact bytes, and with TicketFileEncodingError when the file is not valid
 *   UTF-8 (a text edit would change its other bytes).
 * - MDT writers in any process (server, CLI, MCP) hold a lock for the
 *   check-and-replace step; see withTicketLock. Writers that do not use MDT (an
 *   editor, git checkout, an agent editing the file) are detected only up to
 *   the check: a change made between the check and the rename is replaced.
 */

const LOCK_WAIT_MS = 3_000
const CONFLICT_ATTEMPTS = 3
/** Margin for `ps`, which reports elapsed time in whole seconds. */
const START_TOLERANCE_MS = 2_000
const NO_HARD_LINKS = new Set(['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS'])

export const TICKET_WRITE_CONFLICT = 'ticket_write_conflict'
export const TICKET_FILE_ENCODING = 'ticket_file_encoding'

/** The ticket changed, moved, or is being written by another process; nothing was written. */
export class TicketWriteConflictError extends Error {
  readonly code = TICKET_WRITE_CONFLICT
  readonly status = 409
  /** A lock held by another writer, or a different ticket at the path: running the change again cannot help yet. */
  readonly retryable: boolean
  readonly lockPath?: string
  constructor(readonly filePath: string, reason: string, options: { retryable?: boolean, lockPath?: string, advice?: string } = {}) {
    super(`Ticket file ${path.basename(filePath)} ${reason}; nothing was written. ${options.advice ?? 'Retry the change against the current file.'}`)
    this.name = 'TicketWriteConflictError'
    this.retryable = options.retryable ?? true
    this.lockPath = options.lockPath
  }
}

/** Key and creation id: what makes the file read for a change the ticket that change was meant for. */
export interface TicketFileIdentity { code?: string, creationId?: string }

/** Whether `recorded` (parsed from the file) is the ticket `located` names: same key and creationId. */
export function isSameTicket(recorded: TicketFileIdentity | null | undefined, located: TicketFileIdentity): boolean {
  return !!recorded && (recorded.code ?? '').toUpperCase() === (located.code ?? '').toUpperCase() && recorded.creationId === located.creationId
}

/** A different ticket now holds the path; running the change again cannot help. */
export function ticketReplaced(filePath: string): TicketWriteConflictError {
  return new TicketWriteConflictError(filePath, 'was replaced by a different ticket after it was read', { retryable: false })
}

/** The file is not valid UTF-8, so a text edit would change bytes it did not mean to; nothing was written. */
export class TicketFileEncodingError extends Error {
  readonly code = TICKET_FILE_ENCODING
  constructor(readonly filePath: string) {
    super(`Ticket file ${path.basename(filePath)} contains bytes that are not valid UTF-8, which an edit would replace; nothing was written. Fix the file's encoding by hand.`)
    this.name = 'TicketFileEncodingError'
  }
}

function errorCode(error: unknown): string | undefined {
  return error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? error.code : undefined
}

function withCode(message: string, error: unknown): Error {
  if (error instanceof TicketWriteConflictError || error instanceof TicketFileEncodingError)
    return error
  // Keep the fs reason and code visible to callers that map EACCES/EBUSY/EEXIST by message or code.
  const reason = error && typeof error === 'object' && 'message' in error ? String(error.message) : String(error)
  return Object.assign(new Error(`${message}: ${reason}`, { cause: error }), { code: errorCode(error) })
}

function tempPathFor(target: string): string {
  return `${target}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`
}

async function resolveTarget(filePath: string): Promise<string> {
  return realpath(filePath).catch(async () => path.join(await realpath(path.dirname(filePath)).catch(() => path.dirname(filePath)), path.basename(filePath)))
}

const sameFile = (a: Stats, b: Stats) => a.ino === b.ino && a.dev === b.dev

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

function decodeUtf8(bytes: Buffer, filePath: string): string {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  }
  catch {
    throw new TicketFileEncodingError(filePath)
  }
}

/** Read a ticket for editing; throws TicketFileEncodingError instead of replacing invalid bytes. */
export async function readTicketText(filePath: string): Promise<string> {
  return decodeUtf8(await readFile(filePath), filePath)
}

// ── Lock ────────────────────────────────────────────────────────────────────

interface LockOwner { host: string, pid: number, started: number }

const run = promisify(execFile)
const LOCK_ENTRY = /^([0-9a-f]{12})-(\d+)-(\d+)-[0-9a-f]{8}$/
/** Recorded when this process cannot read its own start time: its pid alone then identifies it. */
const UNKNOWN_START = 0

async function procText(file: string): Promise<string> {
  return readFile(file, 'utf8').then(text => text.trim(), () => '')
}

/**
 * Start time of a running process; `gone` when it does not exist, undefined
 * when it cannot be determined. Linux: clock ticks since boot from /proc,
 * exact and independent of wall-clock changes (the host identity includes the
 * boot id). Elsewhere: epoch ms from the elapsed time `ps` reports.
 */
async function processStart(pid: number): Promise<number | 'gone' | undefined> {
  if (process.platform === 'linux') {
    const stats = await procText(`/proc/${pid}/stat`)
    if (!stats)
      return 'gone'
    const ticks = Number(stats.slice(stats.lastIndexOf(')') + 2).split(' ')[19])
    return Number.isSafeInteger(ticks) ? ticks : undefined
  }
  if (process.platform === 'win32')
    return undefined
  try {
    const { stdout } = await run('ps', ['-o', 'etime=', '-p', String(pid)], { env: { ...process.env, LC_ALL: 'C' }, timeout: 5_000 })
    const match = /^(?:(?:(\d+)-)?(\d+):)?(\d+):(\d+)$/.exec(stdout.trim())
    if (!match)
      return undefined
    const [, days = 0, hours = 0, minutes, seconds] = match
    return Date.now() - (((Number(days) * 24 + Number(hours)) * 60 + Number(minutes)) * 60 + Number(seconds)) * 1000
  }
  catch (error) {
    // `ps -p` exits 1 when there is no such process.
    return error && typeof error === 'object' && 'code' in error && error.code === 1 ? 'gone' : undefined
  }
}

/**
 * Whether the process now using the owner's pid is the owner. Linux compares
 * ticks exactly. Elsewhere the owner recorded its runtime start, which is at
 * or after its process start, while a process that reused the pid started
 * after the owner: only a start later than the recorded one, beyond `ps`
 * rounding, proves reuse.
 */
function sameProcess(started: number, recorded: number): boolean {
  if (recorded === UNKNOWN_START)
    return true
  return process.platform === 'linux' ? started === recorded : started <= recorded + START_TOLERANCE_MS
}

let currentOwner: Promise<LockOwner> | undefined

/**
 * This process: host identity (host name; on Linux also the boot id and the
 * pid namespace, so containers sharing a mount never compare each other's
 * pids), pid and start time.
 */
function lockOwner(): Promise<LockOwner> {
  currentOwner ??= (async () => {
    const linux = process.platform === 'linux'
    const [bootId, pidNamespace, started] = await Promise.all([
      linux ? procText('/proc/sys/kernel/random/boot_id') : '',
      linux ? readlink('/proc/self/ns/pid').catch(() => '') : '',
      linux ? processStart(process.pid) : undefined,
    ])
    const host = createHash('sha256').update([os.hostname(), bootId, pidNamespace].join('\0')).digest('hex').slice(0, 12)
    return { host, pid: process.pid, started: linux ? (typeof started === 'number' ? started : UNKNOWN_START) : Math.round(performance.timeOrigin) }
  })()
  return currentOwner
}

function parseLockEntry(base: string, name: string): LockOwner | undefined {
  if (!name.startsWith(`${base}.`) || !name.endsWith('.lock'))
    return undefined
  const match = LOCK_ENTRY.exec(name.slice(base.length + 1, -'.lock'.length))
  return match ? { host: match[1], pid: Number(match[2]), started: Number(match[3]) } : undefined
}

/**
 * Only a provably dead owner loses its lock: same host identity, and either no
 * process with that pid or one that started at a different time (pid reuse).
 * The verdict on the start time is cached per entry for one acquisition.
 */
async function ownerAlive(owner: LockOwner, self: LockOwner, verified: Map<string, boolean>, entry: string): Promise<boolean> {
  if (owner.host !== self.host)
    return true
  try {
    process.kill(owner.pid, 0)
  }
  catch (error) {
    if (errorCode(error) === 'ESRCH')
      return false
  }
  let alive = verified.get(entry)
  if (alive === undefined) {
    const started = owner.pid === self.pid ? self.started : await processStart(owner.pid)
    alive = started === undefined || (started !== 'gone' && sameProcess(started, owner.started))
    verified.set(entry, alive)
  }
  return alive
}

function lockConflict(target: string, lockPath: string, owner: LockOwner, self: LockOwner): TicketWriteConflictError {
  const lockFile = path.basename(lockPath)
  return owner.host === self.host
    ? new TicketWriteConflictError(target, `is being written by process ${owner.pid} (lock file ${lockFile})`, { retryable: false, lockPath, advice: 'Retry when that write finishes.' })
    : new TicketWriteConflictError(target, `is locked by process ${owner.pid} on another host or container (lock file ${lockFile})`, { retryable: false, lockPath, advice: 'Retry later; if no MDT writer is running there, delete the lock file.' })
}

/** Other writers' entries for `base` whose owner may be alive; provably dead owners' entries are deleted. */
async function liveEntries(directory: string, base: string, own: string, self: LockOwner, verified: Map<string, boolean>): Promise<Array<{ name: string, owner: LockOwner }>> {
  const live: Array<{ name: string, owner: LockOwner }> = []
  for (const name of await readdir(directory)) {
    const owner = name === own ? undefined : parseLockEntry(base, name)
    if (!owner)
      continue
    if (await ownerAlive(owner, self, verified, name))
      live.push({ name, owner })
    else
      await unlink(path.join(directory, name)).catch(() => {})
  }
  return live
}

/** Whether `own` was created before every entry in `others` (ties by name), so the others give way to it. */
async function isOldest(directory: string, own: string, others: ReadonlyArray<{ name: string }>): Promise<boolean> {
  const created = (name: string) => lstat(path.join(directory, name)).then(stats => stats.mtimeMs, () => undefined)
  const mine = await created(own)
  if (mine === undefined)
    return false
  for (const { name } of others) {
    const theirs = await created(name)
    if (theirs !== undefined && (theirs < mine || (theirs === mine && name < own)))
      return false
  }
  return true
}

/**
 * Take the lock on one path. Each writer creates its own entry
 * `<path>.<host>-<pid>-<start>-<random>.lock` and then lists the others: it
 * holds the lock only if no other entry has a live owner. Of two writers that
 * create entries at the same time, at least one sees the other, so at most one
 * proceeds. A provably dead owner's entry is deleted by whoever finds it; the
 * unique names mean such a deletion can never remove a live writer's entry.
 *
 * Waiting writers list before creating an entry, and when entries collide the
 * oldest stays while the others withdraw, so contention cannot starve every
 * writer. After LOCK_WAIT_MS of a live owner the writer fails with a conflict
 * naming the lock file.
 */
async function acquire(target: string, self: LockOwner): Promise<string> {
  const directory = path.dirname(target)
  const base = path.basename(target)
  const entryName = `${base}.${self.host}-${self.pid}-${self.started}-${randomBytes(4).toString('hex')}.lock`
  const entry = path.join(directory, entryName)
  const verified = new Map<string, boolean>()
  const deadline = Date.now() + LOCK_WAIT_MS
  let created = false
  try {
    for (;;) {
      const others = await liveEntries(directory, base, entryName, self, verified)
      if (!others.length && created)
        return entry
      if (!others.length) {
        await (await open(entry, 'wx')).close()
        created = true
        continue
      }
      if (Date.now() > deadline) {
        const [blocker] = others as [{ name: string, owner: LockOwner }]
        throw lockConflict(target, path.join(directory, blocker.name), blocker.owner, self)
      }
      if (created && !await isOldest(directory, entryName, others)) {
        await unlink(entry).catch(() => {})
        created = false
      }
      await sleep(5 + Math.random() * 20)
    }
  }
  catch (error) {
    if (created)
      await unlink(entry).catch(() => {})
    throw withCode(`Failed to lock ${target}`, error)
  }
}

/**
 * Wait until no MDT writer holds the lock on any of `filePaths`, as a rename
 * does on both names while it moves a ticket. False at once when none is held,
 * and when the wait ends in a conflict.
 */
export async function waitForTicketWriters(filePaths: readonly string[]): Promise<boolean> {
  const self = await lockOwner()
  const targets = [...new Set(await Promise.all(filePaths.map(resolveTarget)))]
  const held = await Promise.all(targets.map(async target => (await liveEntries(path.dirname(target), path.basename(target), '', self, new Map()).catch(() => [])).length > 0))
  if (!held.includes(true))
    return false
  return withTicketLock(targets, async () => true).catch(() => false)
}

/**
 * Run `action` holding the cross-process lock on every path in `targets`
 * (taken in sorted order). `action` receives `assertHeld`, which fails with a
 * conflict if one of this writer's lock entries was removed: call it right
 * before replacing a file.
 */
export async function withTicketLock<T>(targets: string | readonly string[], action: (assertHeld: () => Promise<void>) => Promise<T>): Promise<T> {
  const self = await lockOwner()
  const held: Array<{ target: string, entry: string }> = []
  try {
    for (const target of [...new Set(typeof targets === 'string' ? [targets] : targets)].sort())
      held.push({ target, entry: await acquire(target, self) })
    return await action(async () => {
      for (const { target, entry } of held) {
        if (!await lstat(entry).then(() => true, () => false))
          throw new TicketWriteConflictError(target, `lost its lock while being written (lock file ${path.basename(entry)} was removed)`)
      }
    })
  }
  finally {
    await Promise.all(held.map(({ entry }) => unlink(entry).catch(() => {})))
  }
}

// ── Writes ──────────────────────────────────────────────────────────────────

/** The file must still hold exactly `expected` (compared as bytes) and be valid UTF-8. */
async function assertHolds(target: string, expected: string): Promise<void> {
  const current = await readFile(target).catch((error: unknown) => {
    if (errorCode(error) === 'ENOENT')
      return undefined
    throw error
  })
  if (current === undefined)
    throw new TicketWriteConflictError(target, 'was moved or deleted after it was read')
  decodeUtf8(current, target)
  if (!current.equals(Buffer.from(expected, 'utf8')))
    throw new TicketWriteConflictError(target, 'changed after it was read')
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
    await withTicketLock(target, async (assertHeld) => {
      await assertHolds(target, expected)
      await assertHeld()
      await rename(temp, target)
    })
  }
  catch (error) {
    await unlink(temp).catch(() => {})
    throw withCode(`Failed to write ${target}`, error)
  }
}

/**
 * Give the complete temp file the new name `destination`, failing with EEXIST
 * if that name exists. With hard links this is one atomic step. Without them
 * the name is claimed by an exclusive empty file that the temp file replaces;
 * an interruption between the two leaves that empty file.
 */
async function publishNew(temp: string, destination: string): Promise<void> {
  try {
    await link(temp, destination)
    return
  }
  catch (error) {
    if (!NO_HARD_LINKS.has(errorCode(error) ?? ''))
      throw error
  }
  const claim = await open(destination, 'wx')
  const claimed = await claim.stat().finally(() => claim.close())
  try {
    await rename(temp, destination)
  }
  catch (error) {
    const current = await lstat(destination).catch(() => undefined)
    if (current && sameFile(current, claimed) && current.size === 0)
      await unlink(destination).catch(() => {})
    throw error
  }
}

/**
 * Create a ticket file that must not exist yet. Fails with code EEXIST and
 * leaves the existing file untouched.
 */
export async function createTicketFile(filePath: string, content: string): Promise<void> {
  const temp = tempPathFor(filePath)
  try {
    await writeTemp(temp, content)
    await publishNew(temp, filePath)
  }
  catch (error) {
    throw withCode(`Failed to create ${filePath}`, error)
  }
  finally {
    await unlink(temp).catch(() => {})
  }
}

export interface MoveTicketFileOptions {
  /** Content the move was computed from; the source must still hold it. */
  expected: string
  /** Content for the new name (a retitle); defaults to `expected`. */
  content?: string
}

/**
 * Rename a ticket file, optionally with new content, holding the lock on both
 * names. The complete new file is published under `to` (never replacing an
 * existing file: EEXIST, and the source stays unchanged), then the source is
 * removed. Lookups that see both names meanwhile wait (waitForTicketWriters).
 * An interruption between the two leaves the source and its finished copy;
 * completeTicketMove recognizes that state. A case-only rename on a
 * case-insensitive filesystem renames the same file in place.
 */
export async function moveTicketFile(from: string, to: string, options: MoveTicketFileOptions): Promise<void> {
  const source = await resolveTarget(from)
  const destination = await resolveTarget(to)
  const content = options.content ?? options.expected
  await withTicketLock([source, destination], async (assertHeld) => {
    await assertHolds(source, options.expected)
    const sourceStats = await stat(source)
    const existing = await lstat(destination).catch(() => undefined)
    const temp = tempPathFor(destination)
    try {
      await writeTemp(temp, content, sourceStats)
      await assertHeld()
      if (existing && sameFile(existing, sourceStats) && source.toLowerCase() === destination.toLowerCase()) {
        // realpath returns the name as stored, so take the new spelling from `to`.
        const renamed = path.join(path.dirname(destination), path.basename(to))
        await rename(source, renamed)
        await rename(temp, renamed)
        return
      }
      await publishNew(temp, destination)
    }
    catch (error) {
      throw errorCode(error) === 'EEXIST'
        ? Object.assign(new Error(`Cannot rename ${path.basename(from)}: ${path.basename(to)} already exists`), { code: 'EEXIST' })
        : withCode(`Failed to rename ${from} to ${to}`, error)
    }
    finally {
      await unlink(temp).catch(() => {})
    }
    try {
      await unlink(source)
    }
    catch (error) {
      throw withCode(`Renamed to ${to} but could not remove ${from}; run the rename again to finish it`, error)
    }
  })
}

/**
 * Finish a move that stopped after publishing the new name: removes an empty
 * claim left at `destination`, or the source when `destination` holds what the
 * move was writing (`isFinished(sourceText, destinationText)`). Returns false,
 * changing nothing, for any other pair of files.
 */
export async function completeTicketMove(source: string, destination: string, isFinished: (sourceText: string, destinationText: string) => boolean): Promise<boolean> {
  return withTicketLock([await resolveTarget(source), await resolveTarget(destination)], async (assertHeld) => {
    const [sourceStats, destinationStats] = await Promise.all([lstat(source).catch(() => undefined), lstat(destination).catch(() => undefined)])
    if (!sourceStats?.isFile() || !destinationStats?.isFile())
      return false
    if (destinationStats.size === 0) {
      await assertHeld()
      await unlink(destination)
      return true
    }
    if (!isFinished(await readTicketText(source), await readTicketText(destination)))
      return false
    await assertHeld()
    await unlink(source)
    return true
  })
}

/**
 * Delete a ticket file under its lock, only while `isTicket(currentText)`
 * holds; otherwise TicketWriteConflictError and the file stays. A symlinked
 * ticket loses its link, not the file it points to.
 */
export async function removeTicketFile(filePath: string, isTicket: (text: string) => Promise<boolean>): Promise<void> {
  await withTicketLock(await resolveTarget(filePath), async (assertHeld) => {
    const text = await readFile(filePath, 'utf8').catch((error: unknown) => {
      if (errorCode(error) === 'ENOENT')
        throw new TicketWriteConflictError(filePath, 'was moved or deleted after it was read', { advice: 'Look the ticket up again.' })
      throw error
    })
    if (!await isTicket(text))
      throw ticketReplaced(filePath)
    await assertHeld()
    await unlink(filePath)
  })
}

/**
 * Run a read-compute-write operation again when the file changed underneath
 * it, so the change is applied to the latest content. After CONFLICT_ATTEMPTS
 * conflicts, or a conflict that a rerun cannot resolve (a held lock, a
 * different ticket at the path), the TicketWriteConflictError is returned to
 * the caller.
 */
export async function retryOnWriteConflict<T>(operation: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation()
    }
    catch (error) {
      if (!(error instanceof TicketWriteConflictError) || !error.retryable || attempt >= CONFLICT_ATTEMPTS)
        throw error
    }
  }
}
