#!/usr/bin/env bun
/**
 * Automatic dev ports for linked git worktrees — nobody picks or checks a port.
 *
 * The main checkout keeps the documented defaults (backend 3001, MCP HTTP 3002,
 * frontend 3075). Every OTHER linked worktree gets its own random port group in
 * 31100-39999: frontend = base, backend = base + 1, MCP HTTP = base + 2. The base
 * is written once to the worktree's gitignored `.env.local`, which the backend
 * (dotenv), Vite (loadEnv) and `mcp-server dev` (--env-file-if-exists) already
 * read — so every launch path (`bun run dev:full`, `dev:server`, a bare `vite`,
 * an agent) picks the same ports with no flags and no coordination.
 *
 * The base is random, not lowest-free, so a new worktree rarely reuses the origin
 * (`localhost:<port>`) of a deleted one and inherits its browser localStorage.
 * The range stays below 49152, where macOS hands out ports for outgoing connections.
 *
 * Registry: `<git-dir>/mdt-dev-ports` holds the base. For a linked worktree the git
 * dir is `<common>/worktrees/<name>/`, which git deletes when the worktree is
 * removed, so ports are released with no cleanup step. A random base is rejected
 * when its group overlaps another worktree's group (idle worktrees included — a
 * bind check alone only sees running servers) or when any of its ports is bound.
 *
 * Idempotent and fail-open: it never exits non-zero, because a dev script must
 * not be blocked by it. Explicit BACKEND_PORT / FRONTEND_PORT in `.env` /
 * `.env.local` (outside our managed block) or in the real env always win: the block
 * then leaves the pinned key out, because dotenv keeps the last duplicate in a file.
 * Rewrites keep every line outside the block, including after a damaged block.
 *
 * Usage: bun scripts/worktree-ports.ts [--quiet] [--json]
 */
import { spawnSync } from 'node:child_process'
import { randomInt } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { join } from 'node:path'
import process from 'node:process'

const BASE_FILE = 'mdt-dev-ports'
const LOCK_DIR = 'mdt-dev-ports.lock'
const PORT_MIN = 31_100
const PORT_MAX = 39_999
const PORTS_PER_WORKTREE = 3
const MAX_ATTEMPTS = 200
const LOCK_TIMEOUT_MS = 10_000
const LOCK_STALE_MS = 30_000
const BLOCK_START = '# >>> mdt-worktree-ports (managed by scripts/worktree-ports.ts — do not edit)'
const BLOCK_END = '# <<< mdt-worktree-ports'
const PROBE_HOSTS = ['127.0.0.1', '0.0.0.0', '::1'] as const
const MANAGED_KEYS = ['BACKEND_PORT', 'FRONTEND_PORT'] as const

interface DevPorts { base: number, frontend: number, backend: number, mcp: number }
interface RepoInfo { root: string, gitDir: string, commonDir: string }
type RandomInt = (min: number, maxExclusive: number) => number

const args = new Set(process.argv.slice(2))
const quiet = args.has('--quiet')
const asJson = args.has('--json')

function git(cwd: string, gitArgs: string[]): string | null {
  const result = spawnSync('git', gitArgs, { cwd, encoding: 'utf8' })
  return result.status === 0 ? result.stdout.trim() : null
}

function resolveRepo(cwd: string): RepoInfo | null {
  const out = git(cwd, ['rev-parse', '--path-format=absolute', '--show-toplevel', '--git-dir', '--git-common-dir'])
  const [root, gitDir, commonDir] = out?.split('\n') ?? []
  return root && gitDir && commonDir ? { root, gitDir, commonDir } : null
}

export function portsForBase(base: number): DevPorts {
  return { base, frontend: base, backend: base + 1, mcp: base + 2 }
}

function readBaseFile(dir: string): number | null {
  try {
    const base = Number.parseInt(readFileSync(join(dir, BASE_FILE), 'utf8').trim(), 10)
    return Number.isInteger(base) && base >= PORT_MIN && base <= PORT_MAX - (PORTS_PER_WORKTREE - 1) ? base : null
  }
  catch {
    return null
  }
}

function claimedBases(commonDir: string): number[] {
  let names: string[] = []
  try {
    names = readdirSync(join(commonDir, 'worktrees'))
  }
  catch {}
  return names.flatMap((name) => {
    const base = readBaseFile(join(commonDir, 'worktrees', name))
    return base === null ? [] : [base]
  })
}

/** True when nothing is bound to `port` on any probed host (a missing address family counts as free). */
async function isPortFree(port: number): Promise<boolean> {
  const probe = (host: string) => new Promise<boolean>((resolve) => {
    const server = createServer()
    server.once('error', (error: NodeJS.ErrnoException) => {
      resolve(error.code === 'EADDRNOTAVAIL' || error.code === 'EAFNOSUPPORT')
    })
    server.listen({ port, host, exclusive: true }, () => {
      server.close(() => resolve(true))
    })
  })
  const results = await Promise.all(PROBE_HOSTS.map(probe))
  return results.every(Boolean)
}

async function isBaseUsable(base: number): Promise<boolean> {
  const { frontend, backend, mcp } = portsForBase(base)
  const free = await Promise.all([frontend, backend, mcp].map(isPortFree))
  return free.every(Boolean)
}

/** Random base whose port group overlaps no claimed group and is currently bindable; null after MAX_ATTEMPTS. */
export async function chooseBase(
  claimed: readonly number[],
  isUsable: (base: number) => Promise<boolean> = isBaseUsable,
  random: RandomInt = (min, maxExclusive) => randomInt(min, maxExclusive),
): Promise<number | null> {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const base = random(PORT_MIN, PORT_MAX - PORTS_PER_WORKTREE + 2)
    const overlaps = claimed.some(other => Math.abs(other - base) < PORTS_PER_WORKTREE)
    if (!overlaps && await isUsable(base))
      return base
  }
  return null
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

/** Cross-process mutex (mkdir is atomic) so two worktrees created at once cannot pick overlapping groups. */
async function withLock<T>(lockPath: string, fn: () => Promise<T>): Promise<T> {
  const deadline = Date.now() + LOCK_TIMEOUT_MS
  for (;;) {
    try {
      mkdirSync(lockPath)
      break
    }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST')
        throw error
      try {
        if (Date.now() - statSync(lockPath).mtimeMs > LOCK_STALE_MS)
          rmSync(lockPath, { recursive: true, force: true })
      }
      catch {}
      if (Date.now() > deadline)
        throw new Error('timed out waiting for the port lock')
      await sleep(100)
    }
  }
  try {
    return await fn()
  }
  finally {
    rmSync(lockPath, { recursive: true, force: true })
  }
}

async function ensureBase(repo: RepoInfo): Promise<number> {
  const existing = readBaseFile(repo.gitDir)
  if (existing !== null)
    return existing
  return withLock(join(repo.commonDir, LOCK_DIR), async () => {
    const raced = readBaseFile(repo.gitDir)
    if (raced !== null)
      return raced
    const base = await chooseBase(claimedBases(repo.commonDir))
    if (base === null)
      throw new Error(`no free port group in ${PORT_MIN}-${PORT_MAX} after ${MAX_ATTEMPTS} tries`)
    writeFileSync(join(repo.gitDir, BASE_FILE), `${base}\n`)
    return base
  })
}

function readIfExists(path: string): string {
  try {
    return readFileSync(path, 'utf8')
  }
  catch {
    return ''
  }
}

/** Lines this script writes inside its block; nothing else is ever removed from .env.local. */
const MANAGED_LINE = /^(?:# worktree ports:.*|(?:BACKEND_PORT|FRONTEND_PORT|MCP_HTTP_PORT|MDT_ALLOWED_ORIGINS)=.*)$/

/**
 * Remove the managed block. A damaged block (closing marker missing or removed, or foreign
 * lines inside it) loses only its markers and the lines this script writes; every other
 * line is kept, so a user setting after or inside the block survives the rewrite.
 */
export function stripBlock(text: string): string {
  const lines = text.split('\n')
  const kept: string[] = []
  const dropTrailingBlank = () => {
    while (kept.length > 0 && kept[kept.length - 1].trim() === '')
      kept.pop()
  }
  for (let i = 0; i < lines.length; i++) {
    if (lines[i] !== BLOCK_START && lines[i] !== BLOCK_END) {
      kept.push(lines[i])
      continue
    }
    dropTrailingBlank()
    while (i + 1 < lines.length && (MANAGED_LINE.test(lines[i + 1]) || lines[i + 1] === BLOCK_END))
      i++
  }
  return kept.join('\n').trimEnd()
}

const pinPattern = (key: string) => new RegExp(`^\\s*(?:export\\s+)?${key}\\s*=\\s*['"]?([^'"#\\s]*)`, 'm')

/** Values the operator pinned by hand in .env / .env.local, outside our managed block. */
export function pinnedValues(texts: readonly string[]): Partial<Record<typeof MANAGED_KEYS[number], string>> {
  const text = texts.map(stripBlock).join('\n')
  const pinned: Partial<Record<typeof MANAGED_KEYS[number], string>> = {}
  for (const key of MANAGED_KEYS) {
    const match = pinPattern(key).exec(text)
    if (match)
      pinned[key] = match[1]
  }
  return pinned
}

/**
 * The managed block. A pinned key is left out: dotenv keeps the last duplicate in a file, so
 * a managed line below the operator's pin would otherwise override it. The CORS origins follow
 * a pinned frontend port.
 */
export function renderBlock(ports: DevPorts, pinned: Partial<Record<typeof MANAGED_KEYS[number], string>> = {}): string {
  const frontend = pinned.FRONTEND_PORT ?? String(ports.frontend)
  const backend = pinned.BACKEND_PORT ?? String(ports.backend)
  const origins = /^\d+$/.test(frontend) ? [`http://localhost:${frontend}`, `http://127.0.0.1:${frontend}`].join(',') : null
  const mark = (key: typeof MANAGED_KEYS[number]) => (pinned[key] !== undefined ? ' (pinned)' : '')
  return [
    BLOCK_START,
    `# worktree ports: frontend ${frontend}${mark('FRONTEND_PORT')}, backend ${backend}${mark('BACKEND_PORT')}, mcp-http ${ports.mcp}`,
    ...(pinned.BACKEND_PORT === undefined ? [`BACKEND_PORT=${ports.backend}`] : []),
    ...(pinned.FRONTEND_PORT === undefined ? [`FRONTEND_PORT=${ports.frontend}`] : []),
    `MCP_HTTP_PORT=${ports.mcp}`,
    ...(origins ? [`MDT_ALLOWED_ORIGINS=${origins}`] : []),
    BLOCK_END,
  ].join('\n')
}

/** Next .env.local content: user lines unchanged, then the managed block. */
export function nextEnvLocal(current: string, ports: DevPorts, pinned: Partial<Record<typeof MANAGED_KEYS[number], string>> = {}): string {
  const base = stripBlock(current)
  return `${base ? `${base}\n\n` : ''}${renderBlock(ports, pinned)}\n`
}

/** Returns true when the file changed. Atomic replace; new files are 0600 (.env.local may later hold secrets). */
function writeEnvBlock(root: string, ports: DevPorts, pinned: Partial<Record<typeof MANAGED_KEYS[number], string>>): boolean {
  const target = join(root, '.env.local')
  const current = readIfExists(target)
  const next = nextEnvLocal(current, ports, pinned)
  if (next === current)
    return false
  const temp = `${target}.${process.pid}.tmp`
  writeFileSync(temp, next, { mode: 0o600 })
  renameSync(temp, target)
  return true
}

function report(payload: Record<string, unknown>, line: string): void {
  if (asJson)
    console.log(JSON.stringify(payload))
  else if (!quiet)
    console.log(line)
}

async function main(): Promise<void> {
  const repo = resolveRepo(process.cwd())
  if (!repo) {
    report({ linked: false, managed: false }, '[worktree-ports] not a git checkout: default ports')
    return
  }
  if (repo.gitDir === repo.commonDir) {
    report({ linked: false, managed: false, backend: 3001, mcp: 3002, frontend: 3075 }, '[worktree-ports] main checkout: default ports (backend 3001, frontend 3075, mcp-http 3002)')
    return
  }
  const pinned = pinnedValues(['.env.local', '.env'].map(name => readIfExists(join(repo.root, name))))
  const ports = portsForBase(await ensureBase(repo))
  const changed = writeEnvBlock(repo.root, ports, pinned)
  const effective = { ...ports, frontend: Number(pinned.FRONTEND_PORT ?? ports.frontend), backend: Number(pinned.BACKEND_PORT ?? ports.backend) }
  const pinnedNote = Object.keys(pinned).length > 0 ? `; ${Object.keys(pinned).join(', ')} set by hand` : ''
  report(
    { linked: true, managed: true, changed, ...effective, pinned: Object.keys(pinned) },
    `[worktree-ports] worktree ports: frontend :${effective.frontend} | backend :${effective.backend} | mcp-http :${ports.mcp} (.env.local${pinnedNote})`,
  )
}

if (import.meta.main) {
  main().catch((error) => {
    console.error(`[worktree-ports] warning: ${error instanceof Error ? error.message : String(error)}; default ports stay in effect`)
  })
}
