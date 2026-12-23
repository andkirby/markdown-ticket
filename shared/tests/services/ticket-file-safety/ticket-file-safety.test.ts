/**
 * Ticket file safety (MDT-299 F-W1–F-W5): atomic writes, no-overwrite create,
 * safe rename, conflict detection across writers, and reported unreadable files.
 */

import type { Project } from '../../../models/Project.js'
import type { Ticket, TicketData } from '../../../models/Ticket.js'
import type { TicketRepository } from '../../../services/ticket/TicketRepository.js'
import { spawn } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { MarkdownService } from '../../../services/MarkdownService.js'
import { MarkdownTicketRepository } from '../../../services/ticket/MarkdownTicketRepository.js'
import { createTicketFile, moveTicketFile, replaceTicketFile, TicketWriteConflictError } from '../../../services/ticket/ticketFile.js'
import { clearTicketFileDiagnostics, MISSING_FRONTMATTER_MESSAGE, setTicketFileDiagnosticsMode, ticketFileDiagnostics } from '../../../services/ticket/ticketFileDiagnostics.js'
import { TicketService } from '../../../services/TicketService.js'

const HEADER = 'code: MDT-001\nstatus: Proposed\ntype: Bug Fix\npriority: Medium\n'
const ticketText = (frontmatter = HEADER, title = 'Sample') => `---\n${frontmatter}---\n\n# ${title}\n\nBody.\n`

function makeProject(projectRoot: string): Project {
  return ({
    id: 'mdt',
    project: { path: projectRoot, code: 'MDT', ticketsPath: 'docs/CRs', name: 'Test Project', active: true },
  }) as unknown as Project
}

let tempDir: string
let ticketsDir: string
let project: Project

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'mdt-file-safety-'))
  ticketsDir = join(tempDir, 'main/docs/CRs')
  mkdirSync(ticketsDir, { recursive: true })
  project = makeProject(join(tempDir, 'main'))
  clearTicketFileDiagnostics()
  jest.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  jest.restoreAllMocks()
  setTicketFileDiagnosticsMode('log')
  clearTicketFileDiagnostics()
  if (existsSync(ticketsDir))
    chmodSync(ticketsDir, 0o755)
  rmSync(tempDir, { recursive: true, force: true })
})

function writeTicket(name = 'MDT-001-sample.md', content = ticketText()): string {
  const filePath = join(ticketsDir, name)
  writeFileSync(filePath, content)
  return filePath
}

function repositoryOf(service: TicketService): TicketRepository {
  return (service as unknown as { repository: TicketRepository }).repository
}

/** Resolve the project reference without a registry. */
function withProject(service: TicketService): TicketService {
  const internals = service as unknown as { projectService: { getProject: (ref: string) => Promise<{ data: Project }> } }
  jest.spyOn(internals.projectService, 'getProject').mockResolvedValue({ data: project })
  return service
}

describe('AC-1 atomic ticket writes', () => {
  it.each([
    ['MarkdownService.writeFile (section edits)', (filePath: string) => MarkdownService.writeFile(filePath, ticketText(HEADER, 'Edited'))],
    ['MarkdownService.writeMarkdownFile', async (filePath: string) => {
      const ticket = await MarkdownService.parseMarkdownFile(filePath)
      await MarkdownService.writeMarkdownFile(filePath, { ...(ticket as Ticket), content: '# Edited\n' })
    }],
  ])('%s replaces the file in one rename, keeps its mode and leaves no temp file', async (_label, write) => {
    const filePath = writeTicket()
    chmodSync(filePath, 0o640)
    const before = statSync(filePath)

    await write(filePath)

    const after = statSync(filePath)
    expect(readFileSync(filePath, 'utf8')).toContain('# Edited')
    // A rename-based replace creates a new inode; an in-place write keeps the old one.
    expect(after.ino).not.toBe(before.ino)
    expect(after.mode & 0o777).toBe(0o640)
    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-sample.md'])
  })

  it('a failed replace leaves the previous file intact and no temp or lock file', async () => {
    const filePath = writeTicket()
    const before = readFileSync(filePath)
    chmodSync(ticketsDir, 0o555)

    await expect(MarkdownService.writeFile(filePath, 'partial')).rejects.toThrow(/EACCES|permission/i)

    chmodSync(ticketsDir, 0o755)
    expect(readFileSync(filePath)).toEqual(before)
    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-sample.md'])
  })

  it('createTicketFile never replaces an existing file', async () => {
    const filePath = writeTicket()
    const before = readFileSync(filePath, 'utf8')

    await expect(createTicketFile(filePath, 'other')).rejects.toMatchObject({ code: 'EEXIST' })

    expect(readFileSync(filePath, 'utf8')).toBe(before)
    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-sample.md'])
  })

  it('a non-reserved create refuses to overwrite a file already at the ticket path', async () => {
    const filePath = writeTicket('MDT-001-sample.md', 'hand-written notes\n')
    const repository = new MarkdownTicketRepository({ getProjectConfig: () => null }, { getTemplate: () => ({ template: '## Body\n' }) } as never)
    const ticket = { code: 'MDT-001', title: 'Sample', status: 'Proposed', type: 'Bug Fix', priority: 'Medium', filePath, relatedTickets: [], dependsOn: [], blocks: [] } as unknown as Ticket

    await expect(repository.create(ticket, { title: 'Sample', type: 'Bug Fix' } as TicketData, false)).rejects.toMatchObject({ code: 'EEXIST' })

    expect(readFileSync(filePath, 'utf8')).toBe('hand-written notes\n')
  })
})

describe('AC-2 rename never loses ticket content', () => {
  const service = () => new TicketService(true)

  it('renames to the new slug, leaving exactly one file with the new title', async () => {
    writeTicket()

    await service().renameTicket(project, 'MDT-001', 'Renamed ticket')

    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-renamed-ticket.md'])
    expect(readFileSync(join(ticketsDir, 'MDT-001-renamed-ticket.md'), 'utf8')).toBe(ticketText(HEADER, 'Renamed ticket'))
  })

  it('refuses to replace a different file at the new path and keeps both files', async () => {
    const original = writeTicket()
    const other = join(ticketsDir, 'MDT-001-renamed-ticket.md')
    // Not ticket-shaped for this key's identity scan to object to: plain notes.
    const repository = new MarkdownTicketRepository({ getProjectConfig: () => null }, { getTemplate: () => ({ template: '' }) } as never)
    const ticket = await MarkdownService.parseMarkdownFile(original) as Ticket
    writeFileSync(other, 'someone else\'s notes\n')

    await expect(repository.rename(ticket, 'MDT-001', 'Renamed ticket')).rejects.toMatchObject({ code: 'EEXIST' })

    expect(readFileSync(other, 'utf8')).toBe('someone else\'s notes\n')
    // The retitle step completed in place; the content is under the old name.
    expect(readFileSync(original, 'utf8')).toBe(ticketText(HEADER, 'Renamed ticket'))
  })

  it('an interrupted rename (new title, old name) is completed by running the rename again', async () => {
    writeTicket('MDT-001-sample.md', ticketText(HEADER, 'Renamed ticket'))

    await service().renameTicket(project, 'MDT-001', 'Renamed ticket')

    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-renamed-ticket.md'])
  })

  it('moveTicketFile fails with a conflict when the source changed after it was read', async () => {
    const original = writeTicket()

    await expect(moveTicketFile(original, join(ticketsDir, 'MDT-001-x.md'), { expected: 'stale' })).rejects.toBeInstanceOf(TicketWriteConflictError)

    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-sample.md'])
  })
})

describe('AC-3 a change made after the read is never silently dropped', () => {
  it('replaceTicketFile refuses content computed from an older read', async () => {
    const filePath = writeTicket()
    writeFileSync(filePath, ticketText(HEADER.replace('Medium', 'High')))

    const error = await replaceTicketFile(filePath, 'mine', { expected: ticketText() }).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(TicketWriteConflictError)
    expect(error).toMatchObject({ code: 'ticket_write_conflict', message: expect.stringContaining('MDT-001-sample.md changed after it was read') })
    expect(readFileSync(filePath, 'utf8')).toBe(ticketText(HEADER.replace('Medium', 'High')))
    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-sample.md'])
  })

  it('an attribute update is applied on top of a change another writer made after the read', async () => {
    const filePath = writeTicket()
    const service = new TicketService(true)
    const repository = repositoryOf(service)
    const read = repository.readContent.bind(repository)
    let interfered = false
    jest.spyOn(repository, 'readContent').mockImplementation(async (path: string) => {
      const content = await read(path)
      if (!interfered) {
        interfered = true
        writeFileSync(filePath, content.replace('priority: Medium\n', 'priority: Medium\nassignee: other-writer\n'))
      }
      return content
    })

    await service.updateCRAttrs(project, 'MDT-001', { priority: 'High' } as Partial<TicketData>)

    expect(await service.getCR(project, 'MDT-001')).toMatchObject({ priority: 'High', assignee: 'other-writer' })
  })

  it('a relation add computed from a stale read is recomputed, keeping the other writer\'s entry', async () => {
    const filePath = writeTicket()
    const service = withProject(new TicketService(true))
    const repository = repositoryOf(service)
    const read = repository.readContent.bind(repository)
    let interfered = false
    jest.spyOn(repository, 'readContent').mockImplementation(async (path: string) => {
      const content = await read(path)
      if (!interfered) {
        interfered = true
        writeFileSync(filePath, content.replace('priority: Medium\n', 'priority: Medium\nrelatedTickets: MDT-100\n'))
      }
      return content
    })

    const result = await service.updateTicketAttributes({ projectRef: 'mdt', ticketKey: 'MDT-001', operations: [{ field: 'relatedTickets', op: 'add', value: 'MDT-200' }] })

    expect(result.changedFields).toEqual(['relatedTickets'])

    expect((await service.getCR(project, 'MDT-001'))?.relatedTickets).toEqual(['MDT-100', 'MDT-200'])
  })

  it('a status update is applied on top of a change another writer made after the read', async () => {
    const filePath = writeTicket()
    const service = new TicketService(true)
    const repository = repositoryOf(service)
    const read = repository.readContent.bind(repository)
    let interfered = false
    jest.spyOn(repository, 'readContent').mockImplementation(async (path: string) => {
      const content = await read(path)
      if (!interfered) {
        interfered = true
        writeFileSync(filePath, content.replace('priority: Medium', 'priority: Critical'))
      }
      return content
    })

    await service.updateCRStatus(project, 'MDT-001', 'In Progress')

    expect(await service.getCR(project, 'MDT-001')).toMatchObject({ status: 'In Progress', priority: 'Critical' })
  })

  it('fails with a conflict, keeping the other writer\'s content, when the file changes on every attempt', async () => {
    const filePath = writeTicket()
    const service = new TicketService(true)
    const repository = repositoryOf(service)
    const read = repository.readContent.bind(repository)
    let round = 0
    jest.spyOn(repository, 'readContent').mockImplementation(async (path: string) => {
      const content = await read(path)
      writeFileSync(filePath, content.replace(/\n# Sample/, `\nedit ${++round}\n# Sample`))
      return content
    })

    await expect(service.updateCRAttrs(project, 'MDT-001', { priority: 'High' } as Partial<TicketData>)).rejects.toBeInstanceOf(TicketWriteConflictError)

    const final = readFileSync(filePath, 'utf8')
    expect(final).toContain(`edit ${round}`)
    expect(final).toContain('priority: Medium')
    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-sample.md'])
  })

  it('a crashed writer\'s lock dated in the future (clock change) does not stay stuck', async () => {
    const filePath = writeTicket()
    const lock = `${filePath}.lock`
    writeFileSync(lock, '999999 crashed\n')
    const future = new Date(Date.now() + 3_600_000)
    utimesSync(lock, future, future)

    await replaceTicketFile(filePath, ticketText(HEADER, 'After future lock'), { expected: ticketText() })

    expect(readFileSync(filePath, 'utf8')).toContain('After future lock')
    expect(existsSync(lock)).toBe(false)
  })

  it('a stale lock left by a crashed writer is removed; a held lock delays the writer until released', async () => {
    const filePath = writeTicket()
    const lock = `${filePath}.lock`
    writeFileSync(lock, '999999 crashed\n')
    const old = new Date(Date.now() - 60_000)
    utimesSync(lock, old, old)

    await replaceTicketFile(filePath, ticketText(HEADER, 'After stale lock'), { expected: ticketText() })
    expect(readFileSync(filePath, 'utf8')).toContain('After stale lock')
    expect(existsSync(lock)).toBe(false)

    writeFileSync(lock, 'held\n')
    setTimeout(() => rmSync(lock, { force: true }), 200)
    await replaceTicketFile(filePath, ticketText(HEADER, 'After held lock'), { expected: ticketText(HEADER, 'After stale lock') })
    expect(readFileSync(filePath, 'utf8')).toContain('After held lock')
    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-sample.md'])
  })

  it('writers in separate processes never lose an acknowledged change', async () => {
    const filePath = writeTicket()
    const servicePath = resolve(__dirname, '../../../services/TicketService.ts')
    const script = join(tempDir, 'writer.ts')
    writeFileSync(script, `
      import { TicketService } from ${JSON.stringify(servicePath)}
      const [root, value] = process.argv.slice(2)
      const project = { id: 'mdt', project: { path: root, code: 'MDT', ticketsPath: 'docs/CRs', name: 'Test', active: true } }
      const service = new TicketService(true)
      service.projectService.getProject = async () => ({ data: project })
      try {
        // Read-modify-write of the relation list, the pattern that used to drop concurrent entries.
        await service.updateTicketAttributes({ projectRef: 'mdt', ticketKey: 'MDT-001', operations: [{ field: 'relatedTickets', op: 'add', value }] })
        console.log('ok')
      }
      catch (error) {
        console.log(error && error.code === 'ticket_write_conflict' ? 'conflict' : 'error ' + String(error))
      }
    `)
    const values = ['MDT-101', 'MDT-102', 'MDT-103', 'MDT-104']
    const run = (value: string) => new Promise<{ value: string, outcome: string }>((resolvePromise) => {
      const child = spawn('bun', [script, join(tempDir, 'main'), value], { stdio: ['ignore', 'pipe', 'pipe'] })
      let stdout = ''
      child.stdout.on('data', (chunk) => {
        stdout += String(chunk)
      })
      child.on('close', () => resolvePromise({ value, outcome: stdout.trim().split('\n').pop() ?? '' }))
    })

    const results = await Promise.all(values.map(run))

    expect(results.map(result => result.outcome).filter(outcome => outcome !== 'ok' && outcome !== 'conflict')).toEqual([])
    const final = await MarkdownService.parseMarkdownFile(filePath)
    // Every acknowledged add is on disk; a writer that lost every retry was told so.
    const acknowledged = results.filter(result => result.outcome === 'ok').map(result => result.value)
    expect(acknowledged.length).toBeGreaterThan(0)
    expect([...(final?.relatedTickets ?? [])].sort()).toEqual(acknowledged.sort())
    expect(final).toMatchObject({ code: 'MDT-001', status: 'Proposed', priority: 'Medium' })
    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-sample.md'])
  }, 60_000)
})

describe('AC-4/AC-5 unreadable ticket files are reported', () => {
  it('records a ticket-named file without frontmatter and keeps listing the others', async () => {
    writeTicket()
    const missing = writeTicket('MDT-002-no-frontmatter.md', '# No frontmatter\n')
    writeTicket('README.md', '# Readme\n')
    setTicketFileDiagnosticsMode('collect')

    const tickets = await MarkdownService.scanMarkdownFiles(ticketsDir, join(tempDir, 'main'))
    const metadata = await MarkdownService.scanTicketMetadata(ticketsDir)

    expect(tickets.map(ticket => ticket.code)).toEqual(['MDT-001'])
    expect(metadata.map(ticket => ticket.code)).toEqual(['MDT-001'])
    expect(ticketFileDiagnostics()).toEqual([{ filePath: missing, messages: [MISSING_FRONTMATTER_MESSAGE] }])
    expect(console.warn).not.toHaveBeenCalled()
  })

  it('log mode reports each file once until its problem changes, and forgets it once fixed', async () => {
    const filePath = writeTicket('MDT-002-no-frontmatter.md', '# No frontmatter\n')

    await MarkdownService.scanMarkdownFiles(ticketsDir)
    await MarkdownService.scanMarkdownFiles(ticketsDir)
    expect(console.warn).toHaveBeenCalledTimes(1)
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('MDT-002-no-frontmatter.md: File has no frontmatter block'))

    writeFileSync(filePath, ticketText(HEADER.replace('MDT-001', 'MDT-002')))
    await MarkdownService.scanMarkdownFiles(ticketsDir)
    expect(ticketFileDiagnostics(filePath)).toEqual([])
  })

  it('getting a ticket whose file has no frontmatter names the file and the problem', async () => {
    writeTicket('MDT-001-no-frontmatter.md', '# No frontmatter\n')

    await expect(new TicketService(true).getCR(project, 'MDT-001')).rejects.toMatchObject({
      code: 'ticket_key_ambiguous',
      message: 'Ticket MDT-001 cannot be read: docs/CRs/MDT-001-no-frontmatter.md has no readable frontmatter block',
    })
  })
})
