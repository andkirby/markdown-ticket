/**
 * MDT-300 AC-1–AC-3 under real concurrency: a live writer keeps its lock, a
 * dead writer's lock is taken over, and concurrent creates never share a key.
 * The competing writers are separate processes.
 */

import type { ChildProcess } from 'node:child_process'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import fsp from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { MarkdownService } from '../../../services/MarkdownService.js'
import { replaceTicketFile, withTicketLock } from '../../../services/ticket/ticketFile.js'

const HEADER = 'code: MDT-001\nstatus: Proposed\ntype: Bug Fix\npriority: Medium\n'
const ticketText = (title = 'Sample') => `---\n${HEADER}---\n\n# ${title}\n\nBody.\n`
const SERVICES = resolve(__dirname, '../../../services')

let tempDir: string
let ticketsDir: string
let projectRoot: string
const children: ChildProcess[] = []

beforeEach(() => {
  tempDir = realpathSync(mkdtempSync(join(tmpdir(), 'mdt-write-concurrency-')))
  projectRoot = join(tempDir, 'main')
  ticketsDir = join(projectRoot, 'docs/CRs')
  mkdirSync(ticketsDir, { recursive: true })
})

afterEach(() => {
  jest.restoreAllMocks()
  for (const child of children.splice(0)) {
    if (child.exitCode === null && child.signalCode === null) {
      child.kill('SIGCONT')
      child.kill('SIGKILL')
    }
  }
  rmSync(tempDir, { recursive: true, force: true })
})

function writeTicket(name = 'MDT-001-sample.md', content = ticketText()): string {
  const filePath = join(ticketsDir, name)
  writeFileSync(filePath, content)
  return filePath
}

const lockFiles = () => readdirSync(ticketsDir).filter(name => name.endsWith('.lock'))

/** Write a bun script that imports the shared sources under test. */
function script(name: string, body: string): string {
  const file = join(tempDir, name)
  writeFileSync(file, `
    import { mkdtempSync } from 'node:fs'
    import { tmpdir } from 'node:os'
    import { join } from 'node:path'
    // Each child gets its own config directory, never the user's.
    process.env.CONFIG_DIR = mkdtempSync(join(tmpdir(), 'mdt-child-config-'))
    const report = (value) => console.log(JSON.stringify(value))
    const outcomeOf = (error) => ({ outcome: error && error.code === 'ticket_write_conflict' ? 'conflict' : 'error', code: error && error.code, message: String(error && error.message || error) })
    ${body}
  `)
  return file
}

interface ChildResult { outcome: string, code?: string, message?: string, key?: string }

/** Start a child and resolve with each JSON line it prints. */
function start(file: string, args: string[]): { child: ChildProcess, lines: ChildResult[], next: () => Promise<ChildResult>, exited: Promise<void> } {
  const child = spawn('bun', [file, ...args], { stdio: ['ignore', 'pipe', 'pipe'] })
  children.push(child)
  const lines: ChildResult[] = []
  const waiters: Array<(line: ChildResult) => void> = []
  let buffer = ''
  let stderr = ''
  child.stdout?.on('data', (chunk) => {
    buffer += String(chunk)
    for (let index = buffer.indexOf('\n'); index !== -1; index = buffer.indexOf('\n')) {
      const text = buffer.slice(0, index).trim()
      buffer = buffer.slice(index + 1)
      if (!text.startsWith('{'))
        continue
      const line = JSON.parse(text) as ChildResult
      const waiter = waiters.shift()
      if (waiter)
        waiter(line)
      else
        lines.push(line)
    }
  })
  child.stderr?.on('data', (chunk) => {
    stderr += String(chunk)
  })
  const exited = new Promise<void>(resolvePromise => child.on('close', () => resolvePromise()))
  const next = () => lines.length
    ? Promise.resolve(lines.shift() as ChildResult)
    : new Promise<ChildResult>((resolvePromise, reject) => {
        waiters.push(resolvePromise)
        void exited.then(() => reject(new Error(`child exited without output: ${stderr}`)))
      })
  return { child, lines, next, exited }
}

/** Replace the ticket from another process, computed from the content it reads now. */
function writerScript(): string {
  return script('writer.ts', `
    import { readFileSync } from 'node:fs'
    import { replaceTicketFile } from ${JSON.stringify(join(SERVICES, 'ticket/ticketFile.ts'))}
    const [file, title] = process.argv.slice(2)
    const current = readFileSync(file, 'utf8')
    try {
      await replaceTicketFile(file, current.replace(/^# .*$/m, '# ' + title), { expected: current })
      report({ outcome: 'ok' })
    }
    catch (error) { report(outcomeOf(error)) }
  `)
}

describe('AC-3 a live writer keeps its lock', () => {
  it('a writer paused inside the lock is not overtaken: another process fails with a conflict naming the lock file', async () => {
    const filePath = writeTicket()
    const original = readFileSync(filePath, 'utf8')
    // Pause this process's writer after it took the lock and checked the
    // content, right before it replaces the file.
    let reached!: () => void
    const paused = new Promise<void>((resolvePromise) => {
      reached = resolvePromise
    })
    let release!: () => void
    const gate = new Promise<void>((resolvePromise) => {
      release = resolvePromise
    })
    const realRename = fsp.rename.bind(fsp)
    jest.spyOn(fsp, 'rename').mockImplementation(async (from, to) => {
      if (String(to) === filePath) {
        reached()
        await gate
      }
      return realRename(from, to)
    })
    const writerA = replaceTicketFile(filePath, ticketText('Writer A'), { expected: original })
    await paused
    // Far older than any age limit: age alone must not break a live writer's lock.
    const old = new Date(Date.now() - 600_000)
    for (const name of lockFiles())
      utimesSync(join(ticketsDir, name), old, old)

    const writerB = await start(writerScript(), [filePath, 'Writer B']).next()

    expect(writerB).toMatchObject({ outcome: 'conflict', message: expect.stringMatching(/MDT-001-sample\.md\.[^ ]*\.lock/) })
    expect(readFileSync(filePath, 'utf8')).toBe(original)
    release()
    await writerA
    expect(readFileSync(filePath, 'utf8')).toBe(ticketText('Writer A'))
    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-sample.md'])
  }, 30_000)
})

/** Hold the ticket lock in another process: until killed (`hold`) or for 300 ms (`release`); optionally as another host. */
function holderScript(): string {
  return script('holder.ts', `
    import os from 'node:os'
    const [file, mode, host] = process.argv.slice(2)
    if (host)
      os.hostname = () => host
    const { withTicketLock } = await import(${JSON.stringify(join(SERVICES, 'ticket/ticketFile.ts'))})
    await withTicketLock(file, async () => {
      report({ outcome: 'locked' })
      await new Promise(r => mode === 'release' ? setTimeout(r, 300) : undefined)
    })
    report({ outcome: 'released' })
  `)
}

async function crashWhileHolding(filePath: string, host?: string): Promise<void> {
  const holder = start(holderScript(), [filePath, 'hold', ...(host ? [host] : [])])
  expect(await holder.next()).toEqual({ outcome: 'locked' })
  holder.child.kill('SIGKILL')
  await holder.exited
  expect(lockFiles()).toHaveLength(1)
}

describe('AC-3 locks left by other processes', () => {
  it('a writer that crashed while holding the lock does not block the next one, and its lock file is removed', async () => {
    const filePath = writeTicket()
    await crashWhileHolding(filePath)

    // A lock judged live would end in a conflict after the wait, not a write.
    await replaceTicketFile(filePath, ticketText('After crash'), { expected: ticketText() })

    expect(readFileSync(filePath, 'utf8')).toBe(ticketText('After crash'))
    expect(lockFiles()).toEqual([])
  }, 30_000)

  it('a lock whose pid now belongs to a different process (pid reuse) is taken over', async () => {
    const filePath = writeTicket()
    await crashWhileHolding(filePath)
    const [crashed] = lockFiles()
    // Same host identity, but the pid is a live process that started long after the recorded start.
    const unrelated = spawn('sleep', ['30'])
    children.push(unrelated)
    const reused = (crashed as string).replace(/\.([0-9a-f]{12})-\d+-\d+-([0-9a-f]{8})\.lock$/, `.$1-${unrelated.pid}-1000-$2.lock`)
    rmSync(join(ticketsDir, crashed as string))
    writeFileSync(join(ticketsDir, reused), '')

    await replaceTicketFile(filePath, ticketText('After reuse'), { expected: ticketText() })

    expect(readFileSync(filePath, 'utf8')).toBe(ticketText('After reuse'))
    expect(lockFiles()).toEqual([])
  }, 30_000)

  it('a live holder delays the writer until it releases the lock', async () => {
    const filePath = writeTicket()
    const holder = start(holderScript(), [filePath, 'release'])
    expect(await holder.next()).toEqual({ outcome: 'locked' })

    await replaceTicketFile(filePath, ticketText('After release'), { expected: ticketText() })

    expect(await holder.next()).toEqual({ outcome: 'released' })
    expect(readFileSync(filePath, 'utf8')).toBe(ticketText('After release'))
    expect(lockFiles()).toEqual([])
  }, 30_000)

  it('a lock from another host or container is never broken; the conflict names the lock file', async () => {
    const filePath = writeTicket()
    await crashWhileHolding(filePath, 'container-a1b2c3')
    const [lock] = lockFiles()

    const error = await replaceTicketFile(filePath, ticketText('Mine'), { expected: ticketText() }).catch((caught: unknown) => caught)

    expect(error).toMatchObject({ code: 'ticket_write_conflict', retryable: false, lockPath: join(ticketsDir, lock as string) })
    expect((error as Error).message).toContain(`another host or container (lock file ${lock})`)
    expect(readFileSync(filePath, 'utf8')).toBe(ticketText())
    rmSync(join(ticketsDir, lock as string))
    await replaceTicketFile(filePath, ticketText('Mine'), { expected: ticketText() })
    expect(readFileSync(filePath, 'utf8')).toBe(ticketText('Mine'))
  }, 30_000)

  it('writers that all find one dead lock never lose an acknowledged change', async () => {
    const filePath = writeTicket()
    await crashWhileHolding(filePath)
    const addScript = script('add.ts', `
      import { existsSync } from 'node:fs'
      import { TicketService } from ${JSON.stringify(join(SERVICES, 'TicketService.ts'))}
      const [root, value, go] = process.argv.slice(2)
      const project = { id: 'mdt', project: { path: root, code: 'MDT', ticketsPath: 'docs/CRs', name: 'Test', active: true } }
      const service = new TicketService(true)
      service.projectService.getProject = async () => ({ data: project })
      report({ outcome: 'ready' })
      while (!existsSync(go)) await new Promise(r => setTimeout(r, 1))
      try {
        await service.updateTicketAttributes({ projectRef: 'mdt', ticketKey: 'MDT-001', operations: [{ field: 'relatedTickets', op: 'add', value }] })
        report({ outcome: 'ok', key: value })
      }
      catch (error) { report(outcomeOf(error)) }
    `)
    const go = join(tempDir, 'go')
    const writers = ['MDT-101', 'MDT-102', 'MDT-103', 'MDT-104'].map(value => start(addScript, [projectRoot, value, go]))
    for (const writer of writers)
      expect(await writer.next()).toEqual({ outcome: 'ready' })

    writeFileSync(go, '')
    const results = await Promise.all(writers.map(writer => writer.next()))

    expect(results.filter(result => result.outcome !== 'ok' && result.outcome !== 'conflict')).toEqual([])
    const acknowledged = results.filter(result => result.outcome === 'ok').map(result => result.key)
    expect(acknowledged.length).toBeGreaterThan(0)
    const final = await MarkdownService.parseMarkdownFile(filePath)
    expect([...(final?.relatedTickets ?? [])].sort()).toEqual(acknowledged.sort())
    expect(lockFiles()).toEqual([])
  }, 60_000)
})

describe('AC-3 waiting for a lock', () => {
  it('a writer waiting for a held lock creates no lock entries until the holder releases it', async () => {
    const filePath = writeTicket()
    const realOpen = fsp.open.bind(fsp)
    const realReaddir = fsp.readdir.bind(fsp)
    const entries: string[] = []
    let listings = 0
    jest.spyOn(fsp, 'open').mockImplementation(((file: string, ...rest: never[]) => {
      if (String(file).endsWith('.lock'))
        entries.push(String(file))
      return realOpen(file, ...rest)
    }) as typeof fsp.open)
    jest.spyOn(fsp, 'readdir').mockImplementation(((directory: string, ...rest: never[]) => {
      if (String(directory) === ticketsDir)
        listings++
      return realReaddir(directory, ...rest)
    }) as typeof fsp.readdir)
    let waiter: Promise<void> | undefined

    await withTicketLock(filePath, async () => {
      const held = listings
      waiter = replaceTicketFile(filePath, ticketText('Waiter'), { expected: ticketText() })
      // Let the waiter look at the held lock several times.
      const looked = () => listings >= held + 3
      while (!looked())
        await new Promise(resolvePromise => setTimeout(resolvePromise, 10))
      // Entries a waiter keeps creating while it waits make every waiter see another one: under contention none proceeds.
      expect(entries).toHaveLength(1)
    })
    await waiter

    expect(entries).toHaveLength(2)
    expect(readFileSync(filePath, 'utf8')).toBe(ticketText('Waiter'))
    expect(lockFiles()).toEqual([])
  }, 30_000)
})

describe('AC-1 concurrent local creates', () => {
  it('processes creating tickets at the same moment get distinct keys, one file per key', async () => {
    const createScript = script('create.ts', `
      import { existsSync } from 'node:fs'
      import { TicketService } from ${JSON.stringify(join(SERVICES, 'TicketService.ts'))}
      const [root, slug, go] = process.argv.slice(2)
      const project = { id: 'mdt', project: { path: root, code: 'MDT', ticketsPath: 'docs/CRs', name: 'Test', active: true } }
      const service = new TicketService(true)
      report({ outcome: 'ready' })
      while (!existsSync(go)) await new Promise(r => setTimeout(r, 1))
      try {
        const ticket = await service.createCR(project, 'Bug Fix', { title: slug, slug, type: 'Bug Fix', priority: 'Medium', content: '## Body\\n\\ntext\\n' })
        report({ outcome: 'ok', key: ticket.code })
      }
      catch (error) { report(outcomeOf(error)) }
    `)
    const go = join(tempDir, 'go')
    const creators = ['alpha', 'bravo', 'charlie', 'delta'].map(slug => start(createScript, [projectRoot, slug, go]))
    for (const creator of creators)
      expect(await creator.next()).toEqual({ outcome: 'ready' })

    writeFileSync(go, '')
    const results = await Promise.all(creators.map(creator => creator.next()))

    expect(results.filter(result => result.outcome !== 'ok')).toEqual([])
    const keys = results.map(result => result.key)
    expect(new Set(keys).size).toBe(keys.length)
    const files = readdirSync(ticketsDir).filter(name => name.endsWith('.md'))
    expect(files).toHaveLength(keys.length)
    const fileKeys = files.map(name => name.slice(0, 'MDT-000'.length))
    expect(new Set(fileKeys).size).toBe(files.length)
    expect([...fileKeys].sort()).toEqual([...keys].sort())
    for (const file of files)
      expect((await MarkdownService.parseMarkdownFile(join(ticketsDir, file)))?.code).toBe(file.slice(0, 'MDT-000'.length))
    expect(lockFiles()).toEqual([])
    expect(existsSync(go)).toBe(true)
  }, 60_000)
})
