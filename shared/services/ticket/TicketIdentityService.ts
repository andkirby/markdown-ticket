import type { TicketClaimResponse, TicketIdentityDiagnostic } from '@mdt/domain-contracts'
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdir, readFile, realpath, stat } from 'node:fs/promises'
import * as path from 'node:path'
import process from 'node:process'
import { promisify } from 'node:util'
import { CoordinatorError, CreationIdSchema } from '@mdt/domain-contracts'
import { MarkdownService } from '../MarkdownService.js'

const git = promisify(execFile)

/** Variables Git sets for hooks. They would point every command at the hook's own checkout instead of `cwd`. */
const HOOK_VARIABLES = ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE', 'GIT_PREFIX']

function gitEnvironment(): NodeJS.ProcessEnv {
  return Object.fromEntries(Object.entries(process.env).filter(([name]) => !HOOK_VARIABLES.includes(name)))
}

export interface TicketIdentityFile {
  code: string
  ticketNumber: number
  creationId?: string
  claimedCode?: string
  absolutePath: string
  relativePath: string
  root: string
  valid: boolean
  /** Set when the file itself cannot be read as a ticket (as opposed to an identity conflict). */
  problem?: string
  contentHash?: string
}
export interface TicketIdentityInventory extends RepositoryLayout {
  minimumTicketNumber: number
  files: TicketIdentityFile[]
  diagnostics: TicketIdentityDiagnostic[]
}

/**
 * Relative authorized paths only; the transport must never pick one arbitrary match.
 * When the only match is a file that cannot be read as a ticket, the message says so.
 */
export class TicketIdentityConflictError extends Error {
  readonly code = 'ticket_key_ambiguous'
  readonly status = 409
  constructor(readonly key: string, readonly paths: string[], problem?: string) {
    super(problem && paths.length === 1
      ? `Ticket ${key} cannot be read: ${paths[0]} ${problem}`
      : `Ticket ${key} is ambiguous: ${paths.join(', ')}`)
    this.name = 'TicketIdentityConflictError'
  }
}

export interface RepositoryLayout {
  physicalRepoPath: string
  /** The project's directory in every checkout of the repository; the checkout of `projectRoot` comes first. */
  roots: string[]
  /**
   * Label of each root's paths in messages, parallel to `roots`. It is the
   * same from every checkout and never absolute: '' when the repository has a
   * single checkout, 'main' for the main checkout, and 'worktrees/<name>' for
   * a linked worktree (<name> as in `.git/worktrees/<name>`). A bare
   * repository is not a checkout, so it has no root.
   */
  labels: string[]
}

interface WorktreeRecord {
  path: string
  bare: boolean
}

/** Records of `git worktree list --porcelain -z`; the first is the main worktree (or the bare repository). */
function parseWorktreeList(stdout: string): WorktreeRecord[] {
  const records: WorktreeRecord[] = []
  for (const line of stdout.split('\0')) {
    if (line.startsWith('worktree '))
      records.push({ path: line.slice('worktree '.length), bare: false })
    else if (line === 'bare' && records.length)
      records[records.length - 1].bare = true
  }
  return records
}

/** Worktree checkout path -> its name under `<common dir>/worktrees/`, read from each `gitdir` file. */
async function linkedWorktreeNames(physicalRepoPath: string): Promise<Map<string, string>> {
  const names = new Map<string, string>()
  const area = path.join(physicalRepoPath, 'worktrees')
  const entries = await readdir(area, { withFileTypes: true }).catch(() => [])
  await Promise.all(entries.filter(entry => entry.isDirectory()).map(async (entry) => {
    const gitFile = (await readFile(path.join(area, entry.name, 'gitdir'), 'utf8').catch(() => '')).trim()
    if (gitFile)
      names.set(await realpathOrSelf(path.dirname(path.resolve(area, entry.name, gitFile))), entry.name)
  }))
  return names
}

async function realpathOrSelf(target: string): Promise<string> {
  return realpath(target).catch(() => path.resolve(target))
}

export async function repositoryRoots(projectRoot: string): Promise<RepositoryLayout> {
  const root = await realpath(projectRoot)
  const env = gitEnvironment()
  try {
    const { stdout } = await git('git', ['rev-parse', '--show-toplevel', '--git-common-dir'], { cwd: root, env })
    const [top, common] = stdout.trim().split('\n')
    if (!top || !common)
      throw new Error('Invalid repository identity')
    const physicalRepoPath = await realpath(path.resolve(root, common))
    const offset = path.relative(top, root)
    const worktrees = await git('git', ['worktree', 'list', '--porcelain', '-z'], { cwd: root, env })
    const records = parseWorktreeList(worktrees.stdout)
    const names = await linkedWorktreeNames(physicalRepoPath)
    const checkouts = await Promise.all(records.filter(record => !record.bare).map(async (record, index) => {
      const checkout = await realpathOrSelf(record.path)
      const isMain = index === 0 && !records[0].bare
      return { root: path.join(checkout, offset), label: isMain ? 'main' : `worktrees/${names.get(checkout) ?? path.basename(checkout)}` }
    }))
    const unique = checkouts.filter((checkout, index) => checkouts.findIndex(other => other.root === checkout.root) === index)
    const current = unique.find(checkout => checkout.root === root) ?? { root, label: unique.length ? 'current' : '' }
    const ordered = [current, ...unique.filter(checkout => checkout.root !== root)]
    const labels = ordered.length > 1 ? ordered.map(checkout => checkout.label) : ['']
    return { physicalRepoPath, roots: ordered.map(checkout => checkout.root), labels }
  }
  catch (error) {
    // A non-Git project is supported. Permission, malformed output, or worktree
    // inventory errors must not silently turn a physical repository into one root.
    const stderr = error && typeof error === 'object' && 'stderr' in error ? String(error.stderr) : ''
    if (stderr.includes('not a git repository'))
      return { physicalRepoPath: root, roots: [root], labels: [''] }
    throw new CoordinatorError('reservation_state_conflict', { message: 'Cannot verify repository and worktree identity' })
  }
}

/** Fresh, fail-closed inventory; no cached WorktreeService map or number fallback. */
export async function scanTicketIdentities(projectRoot: string, ticketsPath: string, projectCode: string): Promise<TicketIdentityInventory> {
  const layout = await repositoryRoots(projectRoot)
  const files: TicketIdentityFile[] = []
  const diagnostics: TicketIdentityDiagnostic[] = []
  const scannedDirectories = new Set<string>()
  let highest = 0
  const escaped = projectCode.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const pattern = new RegExp(`^(${escaped}-(\\d+))(?:-.+)?\\.md$`, 'i')
  const ticketDirectories = await Promise.all(layout.roots.map(root => realpathOrSelf(path.resolve(root, ticketsPath))))
  // A tickets directory outside the checkouts that every checkout shares belongs to none of them.
  const sharedDirectory = new Set(ticketDirectories).size === 1
  for (const [index, root] of layout.roots.entries()) {
    const dir = ticketDirectories[index]
    if (scannedDirectories.has(dir))
      continue
    scannedDirectories.add(dir)
    const relativeDirectory = path.relative(root, dir)
    const external = relativeDirectory === '..' || relativeDirectory.startsWith(`..${path.sep}`) || path.isAbsolute(relativeDirectory)
    const prefix = layout.labels[index] && !(external && sharedDirectory) ? `${layout.labels[index]}/` : ''
    const label = (file: string) => `${prefix}${external ? path.join('tickets-root', path.relative(dir, file)) : path.relative(root, file)}`.split(path.sep).join('/')
    let names
    try {
      names = await readdir(dir, { withFileTypes: true })
    }
    catch (error) {
      const errno = error && typeof error === 'object' && 'code' in error ? error.code : undefined
      const rootAvailable = await stat(root).then(value => value.isDirectory(), () => false)
      const cause = !rootAvailable ? 'worktree_unavailable' : errno === 'EACCES' || errno === 'EPERM' ? 'permission_denied' : 'tickets_directory_unavailable'
      diagnostics.push({
        code: projectCode.toUpperCase(),
        filePath: label(dir),
        state: 'verification_pending',
        cause,
        message: `Ticket inventory is incomplete (${cause}${errno === 'ENOENT' || errno === 'EACCES' || errno === 'EPERM' ? `: ${errno}` : ''})`,
        nextAction: !rootAvailable
          ? 'Restore or inspect this worktree or mount. Only after confirming it is permanently removed, review git worktree list --porcelain and git worktree prune --dry-run before pruning stale metadata.'
          : 'Verify the configured tickets directory exists and is readable, then explicitly retry. Preserve any existing files.',
      })
      continue
    }
    const candidates: string[] = []
    for (const item of names) {
      if (pattern.test(item.name)) {
        if (!item.isFile()) {
          diagnostics.push({ code: projectCode, filePath: label(path.join(dir, item.name)), state: 'verification_pending', message: 'Ticket entry is not a regular canonical file' })
          continue
        }
        candidates.push(path.join(dir, item.name))
      }
      else if (item.isFile() && item.name.toLowerCase().endsWith('.md')) {
        candidates.push(path.join(dir, item.name))
      }
      else if (item.isDirectory() && new RegExp(`^${escaped}-\\d+$`, 'i').test(item.name)) {
        const nested = path.join(dir, item.name, `${item.name}.md`)
        try {
          await readFile(nested)
          candidates.push(nested)
        }
        catch (error) {
          if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT'))
            diagnostics.push({ code: item.name, filePath: label(nested), state: 'verification_pending', message: 'Canonical ticket file could not be read' })
        }
      }
    }
    for (const absolutePath of candidates) {
      const match = path.basename(absolutePath).match(pattern)
      let ticketNumber = Number(match?.[2])
      let code = `${projectCode.toUpperCase()}-${String(ticketNumber).padStart(3, '0')}`
      let creationId: string | undefined
      let claimedCode: string | undefined
      let contentHash: string | undefined
      let problem: string | undefined
      let valid = !!match && Number.isSafeInteger(ticketNumber) && ticketNumber > 0 && ticketNumber < Number.MAX_SAFE_INTEGER
      try {
        const content = await readFile(absolutePath, 'utf8')
        contentHash = createHash('sha256').update(content).digest('hex')
        const ticket = await MarkdownService.parseMarkdownContent(content, absolutePath, root)
        claimedCode = ticket?.code.toUpperCase()
        if (!match) {
          const claimed = claimedCode?.match(new RegExp(`^${escaped}-(\\d+)$`, 'i'))
          if (!claimed)
            continue
          ticketNumber = Number(claimed[1])
          code = `${projectCode.toUpperCase()}-${String(ticketNumber).padStart(3, '0')}`
        }
        valid = valid && ticket?.code.toUpperCase() === code
        creationId = ticket?.creationId
        if (creationId && !CreationIdSchema.safeParse(creationId).success)
          valid = false
        if (!ticket)
          problem = 'has no readable frontmatter block'
      }
      catch (error) {
        valid = false
        problem = `could not be read (${error && typeof error === 'object' && 'code' in error ? String(error.code) : 'read error'})`
      }
      if (!match && !claimedCode)
        continue
      files.push({ code, claimedCode, ticketNumber, creationId, absolutePath, relativePath: label(absolutePath), root, valid, ...(problem && !valid ? { problem } : {}), contentHash })
      if (!valid) {
        const unsafe = !Number.isSafeInteger(ticketNumber) || ticketNumber <= 0 || ticketNumber >= Number.MAX_SAFE_INTEGER
        diagnostics.push({ code, filePath: label(absolutePath), state: 'verification_pending', cause: unsafe ? 'unsupported_ticket_number' : 'invalid_ticket', message: unsafe ? 'Ticket number exceeds the supported safe range' : `Ticket filename, frontmatter, or creation identity cannot be verified${problem ? `: file ${problem}` : ''}`, nextAction: 'Preserve this file and resolve its filename, key and creation identity explicitly before creating another ticket.' })
      }
      if (Number.isSafeInteger(ticketNumber) && ticketNumber > 0 && ticketNumber < Number.MAX_SAFE_INTEGER)
        highest = Math.max(highest, ticketNumber)
    }
  }
  if (highest + 1 >= Number.MAX_SAFE_INTEGER) {
    const last = files.find(file => file.ticketNumber === highest)
    diagnostics.push({ code: last?.code ?? projectCode.toUpperCase(), filePath: last?.relativePath ?? '.', state: 'verification_pending', cause: 'number_range_exhausted', message: 'Ticket numbering has no supported next number', nextAction: 'Preserve allocated identities. Operator review is required before any further creation.' })
  }
  return { ...layout, files, diagnostics, minimumTicketNumber: highest + 1 }
}

/** Same creation may be present in distinct Git worktrees; two slugs in one root cannot. */
export function assertUnambiguousTicket(inventory: TicketIdentityInventory, code: string): void {
  const direct = inventory.files.filter(file => file.code.toUpperCase() === code.toUpperCase() || file.claimedCode === code.toUpperCase())
  const claimedIdentities = new Set(direct.map(file => file.creationId).filter(Boolean))
  const matches = inventory.files.filter(file => direct.includes(file) || (file.creationId && claimedIdentities.has(file.creationId)))
  const roots = new Set(matches.map(file => file.root))
  const identities = new Set(matches.map(file => file.creationId))
  if (direct.some(file => !file.valid) || matches.some(file => file.code.toUpperCase() !== code.toUpperCase()) || (matches.length > 1 && (roots.size !== matches.length || identities.size !== 1 || !matches[0].creationId)))
    throw new TicketIdentityConflictError(code, matches.map(file => file.relativePath).sort(), matches.length === 1 ? matches[0].problem : undefined)
}

/** Local detail/status routing only. Never use this exception as cloud creation evidence. */
export async function assertRoutedTicket(inventory: TicketIdentityInventory, code: string, projectRoot: string): Promise<void> {
  try {
    assertUnambiguousTicket(inventory, code)
  }
  catch (error) {
    if (!(error instanceof TicketIdentityConflictError) || !await hasInheritedCopy(inventory, code, projectRoot))
      throw error
  }
}

async function hasInheritedCopy(inventory: TicketIdentityInventory, key: string, projectRoot: string): Promise<boolean> {
  const code = key.toUpperCase()
  const claims = inventory.files.filter(file => file.code === code || file.claimedCode === code)
  if (inventory.diagnostics.length || claims.length !== 2 || claims.some(file => !file.valid || file.code !== code || file.creationId)
    || claims[0].root === claims[1].root || !claims.some(file => file.root === inventory.roots[0])) {
    return false
  }

  try {
    const root = await realpath(projectRoot)
    const target = claims.find(file => file.root === root)
    const copy = claims.find(file => file !== target)
    if (!target || !copy)
      return false
    const relative = path.relative(target.root, target.absolutePath)
    if (!relative || path.isAbsolute(relative) || relative === '..' || relative.startsWith(`..${path.sep}`) || relative !== path.relative(copy.root, copy.absolutePath))
      return false
    const gitPath = relative.split(path.sep).join('/')

    const run = async (cwd: string, ...args: string[]) => (await git('git', ['--literal-pathspecs', ...args], { cwd, env: gitEnvironment(), timeout: 2000 })).stdout.trim()
    const [head, copyHead] = await Promise.all([run(target.root, 'rev-parse', 'HEAD'), run(copy.root, 'rev-parse', 'HEAD')])
    const base = await run(target.root, 'merge-base', '--all', head, copyHead)
    if (!/^[\da-f]{40}(?:[\da-f]{24})?$/.test(base))
      return false

    // Only the non-target file must still have its original bytes after a write.
    const [changes, entry] = await Promise.all([
      run(target.root, 'rev-list', '-1', '--full-history', head, copyHead, `^${base}`, '--', gitPath),
      run(target.root, 'ls-tree', '-z', base, '--', gitPath),
      run(target.root, 'diff-index', '--cached', '--quiet', head, '--', gitPath),
      run(copy.root, 'diff-index', '--cached', '--quiet', copyHead, '--', gitPath),
    ])
    const blob = /^100(?:644|755) blob ([\da-f]+)\t/.exec(entry)?.[1]
    if (changes || !blob)
      return false
    const [original, current] = await Promise.all([
      git('git', ['cat-file', 'blob', blob], { cwd: target.root, env: gitEnvironment(), encoding: 'buffer', timeout: 2000 }),
      readFile(copy.absolutePath),
    ])
    return original.stdout.equals(current)
  }
  catch {
    return false
  }
}

type InheritedPaths = (roots: string[], directory: string) => Promise<Set<string>>

/**
 * True when every copy of a ticket without a creation identity is the same
 * committed ticket: one valid copy per checkout, all at the same path, and
 * that path was inherited by all of them (see `readInheritedPaths`). Later
 * edits to a copy do not change which ticket it is.
 */
async function isInheritedLegacyTicket(inventory: TicketIdentityInventory, code: string, inheritedPaths: InheritedPaths): Promise<boolean> {
  const copies = inventory.files.filter(file => file.code === code || file.claimedCode === code)
  const relatives = new Set(copies.map(file => path.relative(file.root, file.absolutePath)))
  const roots = [...new Set(copies.map(file => file.root))].sort()
  if (copies.length < 2 || roots.length !== copies.length || relatives.size !== 1
    || copies.some(file => !file.valid || file.code !== code || file.creationId)) {
    return false
  }
  const [relative] = relatives
  const directory = path.dirname(relative).split(path.sep).join('/')
  return (await inheritedPaths(roots, directory)).has(relative.split(path.sep).join('/'))
}

/**
 * Files below `directory` that exist in the newest commit all checkouts share
 * and that no checkout has deleted in a commit since: a file deleted and
 * created again may be another ticket. A replacement without a separate
 * deleting commit cannot be told from an edit. Empty when Git cannot answer.
 */
async function readInheritedPaths(roots: string[], directory: string): Promise<Set<string>> {
  const env = gitEnvironment()
  const run = async (cwd: string, ...args: string[]) =>
    (await git('git', ['--literal-pathspecs', ...args], { cwd, env, timeout: 10_000, maxBuffer: 64 * 1024 * 1024 })).stdout
  const names = (output: string) => output.split('\0').map(name => name.replace(/^\n+/, '')).filter(Boolean)
  try {
    const heads = await Promise.all(roots.map(async root => (await run(root, 'rev-parse', 'HEAD')).trim()))
    const base = (await run(roots[0], 'merge-base', '--octopus', ...heads)).trim()
    if (!base)
      return new Set()
    const [present, deleted] = await Promise.all([
      run(roots[0], 'ls-tree', '-r', '-z', '--name-only', base, '--', `${directory}/`),
      run(roots[0], '-c', 'log.diffMerges=separate', 'log', '-m', '--full-history', '--no-renames', '--diff-filter=D', '--name-only', '--relative', '--format=', '-z', ...heads, `^${base}`, '--', directory),
    ])
    const inherited = new Set(names(present))
    names(deleted).forEach(name => inherited.delete(name))
    return inherited
  }
  catch {
    return new Set()
  }
}

/** Gate for creating a cloud-numbered ticket: the inventory is complete and every key in it names one ticket. */
export async function assertSafeTicketInventory(inventory: TicketIdentityInventory): Promise<void> {
  if (inventory.diagnostics.length)
    throw new CoordinatorError('reservation_state_conflict', { message: `Canonical ticket inventory is incomplete or invalid: ${inventory.diagnostics.slice(0, 4).map(item => `${item.filePath} (${item.cause ?? 'invalid_ticket'}): ${item.nextAction ?? item.message}`).join('; ')}` })
  const cache = new Map<string, Promise<Set<string>>>()
  const inheritedPaths: InheritedPaths = (roots, directory) => {
    const key = [...roots, directory].join('\0')
    const paths = cache.get(key) ?? readInheritedPaths(roots, directory)
    cache.set(key, paths)
    return paths
  }
  for (const code of new Set(inventory.files.map(file => file.code))) {
    try {
      assertUnambiguousTicket(inventory, code)
    }
    catch (error) {
      if (!(error instanceof TicketIdentityConflictError) || !await isInheritedLegacyTicket(inventory, code, inheritedPaths))
        throw error
    }
  }
}

/** Observation never creates/acks/publishes. A number alone is not provenance. */
export function classifyTicketIdentity(file: TicketIdentityFile, claim?: TicketClaimResponse): TicketIdentityDiagnostic {
  const result = (state: TicketIdentityDiagnostic['state'], message: string): TicketIdentityDiagnostic => ({ code: file.code, filePath: file.relativePath, state, message })
  if (!file.valid || !claim || !file.creationId || (claim.state !== 'unreserved' && !claim.creationId))
    return result('verification_pending', 'Creation identity is unverified; inspect or explicitly reconcile this file')
  if (claim.ticketNumber !== file.ticketNumber || (claim.creationId && claim.creationId !== file.creationId))
    return result('conflict', 'Ticket number belongs to a different creation; preserve the file and resolve explicitly')
  if (claim.state === 'unreserved')
    return result('unmanaged', 'Ticket has no coordinator claim; explicit operator registration is required')
  if (claim.state === 'acknowledged')
    return result('verified', 'Existing ticket creation identity verified')
  return result('verification_pending', 'Ticket number is reserved or retired; explicit owned recovery or operator reconciliation is required')
}
