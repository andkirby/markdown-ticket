/**
 * MDT-300: a user-supplied slug, or a ticket key, can never place a ticket
 * file outside the tickets directory. Create and rename reject an unsafe
 * name with one stable code before anything is written or a number is
 * allocated (including a cloud reservation); slugs that work today still do.
 */

import type { Project, ReserveRequest } from '@mdt/domain-contracts'
import type { TicketData } from '../../../models/Ticket.js'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { ProjectStateStore } from '../../../services/cloud-sync/project-state-store.js'
import { resolveTrustedServiceProfile } from '../../../services/cloud-sync/trusted-service-profile.js'
import { INVALID_TICKET_FILE_NAME, ticketFilePath } from '../../../services/ticket/ticketFileName.js'
import { TicketService } from '../../../services/TicketService.js'

const TRAVERSAL = 'a/../../../../escaped'
const ticketText = '---\ncode: MDT-001\nstatus: Proposed\ntype: Bug Fix\npriority: Medium\n---\n\n# Sample\n\nBody.\n'

let tempDir: string
let projectRoot: string
let ticketsDir: string
let project: Project
let previousConfig: string | undefined

beforeEach(() => {
  tempDir = realpathSync(mkdtempSync(join(tmpdir(), 'mdt-ticket-file-name-')))
  // Deep enough that the traversal above lands inside tempDir, where the test can see it.
  projectRoot = join(tempDir, 'a/b/c/main')
  ticketsDir = join(projectRoot, 'docs/CRs')
  mkdirSync(ticketsDir, { recursive: true })
  writeFileSync(join(projectRoot, '.mdt-config.toml'), '[project]\nname="Fixture"\ncode="MDT"\npath="."\nticketsPath="docs/CRs"\n')
  project = { id: 'fixture', project: { code: 'MDT', path: projectRoot, ticketsPath: 'docs/CRs', name: 'Fixture', active: true } } as unknown as Project
  previousConfig = process.env.CONFIG_DIR
  process.env.CONFIG_DIR = join(tempDir, 'config')
  jest.spyOn(console, 'warn').mockImplementation(() => {})
  jest.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  jest.restoreAllMocks()
  if (previousConfig === undefined)
    delete process.env.CONFIG_DIR
  else process.env.CONFIG_DIR = previousConfig
  rmSync(tempDir, { recursive: true, force: true })
})

/** Every file under tempDir except the config directory, relative to tempDir. */
function filesUnder(directory = tempDir): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = join(directory, entry.name)
    if (full === join(tempDir, 'config'))
      return []
    return entry.isDirectory() ? filesUnder(full) : [relative(tempDir, full)]
  })
}

const create = (slug: string, code = 'MDT') => new TicketService(true).createCR({ ...project, project: { ...project.project, code } } as Project, 'Bug Fix', { title: 'Escape', type: 'Bug Fix', slug } as TicketData)

describe('MDT-300 create rejects a slug that is not a safe file name', () => {
  it('a traversal slug is rejected with invalid_ticket_file_name and no file appears anywhere', async () => {
    const before = filesUnder()

    await expect(create(TRAVERSAL)).rejects.toMatchObject({ code: INVALID_TICKET_FILE_NAME, field: 'slug' })

    expect(filesUnder()).toEqual(before)
  })

  it.each([
    ['a forward slash', 'a/b'],
    ['a backslash', 'a\\b'],
    ['a dot segment', '..'],
    ['a single dot', '.'],
    ['a NUL byte', 'a\u0000b'],
    ['a newline', 'a\nb'],
    ['DEL', 'a\u007Fb'],
    ['an empty value', ''],
    ['only whitespace', '   '],
    ['a name too long for the file system', 'x'.repeat(177)],
    ['a multi-byte name too long for the file system', 'é'.repeat(89)],
  ])('%s is rejected and nothing is written', async (_label, slug) => {
    const before = filesUnder()

    await expect(create(slug)).rejects.toMatchObject({ code: INVALID_TICKET_FILE_NAME, field: 'slug' })

    expect(filesUnder()).toEqual(before)
  })

  it.each([
    ['a canonical slug', 'paste-to-shell'],
    ['mixed case, dots and underscores', 'Mixed_Case.v2'],
    ['non-ASCII letters', 'ünïcödé-日本'],
    ['a space', 'with space'],
    ['the longest ASCII slug', 'x'.repeat(176)],
    ['the longest two-byte slug', 'é'.repeat(88)],
  ])('%s still creates the ticket in the tickets directory', async (_label, slug) => {
    const ticket = await create(slug)

    expect(ticket.filePath).toBe(join(ticketsDir, `MDT-001-${slug}.md`))
    expect(readdirSync(ticketsDir)).toEqual([`MDT-001-${slug}.md`])
  })

  it('a project code that is not a canonical key prefix cannot reach the file name', async () => {
    const before = filesUnder()

    await expect(create('fine', '../../../../escaped')).rejects.toMatchObject({ code: INVALID_TICKET_FILE_NAME, field: 'key' })

    expect(filesUnder()).toEqual(before)
  })

  it('a cloud-bound create rejects the slug before it reserves a number', async () => {
    const stateStoreRoot = join(tempDir, 'config')
    await new ProjectStateStore({ rootDir: stateStoreRoot, profile: resolveTrustedServiceProfile({ operatorOrigins: [] }) }).write('fixture', { version: 2, state: 'enabled', cloudProjectId: 'fixture-cloud', serviceOrigin: 'https://mdt-sync.constantapp.org' })
    const reserve = jest.fn(async (req: ReserveRequest) => ({ protocolVersion: req.protocolVersion, creationId: req.creationId, minimumTicketNumber: req.minimumTicketNumber, ticketNumber: 1, reservationId: 'fixture-reservation', state: 'reserved', replayed: false }))
    const acknowledge = jest.fn(async () => ({ acknowledged: true as const, projectionVersion: 1, projectRevision: 1, replayed: false }))
    const service = new TicketService(true, { stateStoreRoot, journalRoot: join(tempDir, 'config/journals'), credentialProvider: { resolve: async () => ({ kind: 'human', cfAccessToken: 'fixture' }) }, coordinatorFactory: () => ({ reserve, acknowledge }) } as never)
    const before = filesUnder()

    await expect(service.createCR(project, 'Bug Fix', { title: 'Escape', type: 'Bug Fix', slug: TRAVERSAL } as TicketData)).rejects.toMatchObject({ code: INVALID_TICKET_FILE_NAME })

    expect(reserve).not.toHaveBeenCalled()
    expect(filesUnder()).toEqual(before)
  })
})

describe('MDT-300 rename rejects a slug that is not a safe file name', () => {
  it.each([
    ['a traversal slug', TRAVERSAL],
    ['a backslash', 'a\\b'],
    ['a dot segment', '..'],
    ['a control character', 'a\tb'],
    ['an empty value', ''],
    ['a name too long for the file system', 'x'.repeat(177)],
  ])('%s is rejected and the source stays byte-identical', async (_label, slug) => {
    const source = join(ticketsDir, 'MDT-001-sample.md')
    writeFileSync(source, ticketText)
    const before = filesUnder()

    await expect(new TicketService(true).renameTicket(project, 'MDT-001', 'Escaped', slug)).rejects.toMatchObject({ code: INVALID_TICKET_FILE_NAME, field: 'slug' })

    expect(filesUnder()).toEqual(before)
    expect(readFileSync(source, 'utf8')).toBe(ticketText)
  })

  it('a non-ASCII slug still renames the ticket in place', async () => {
    writeFileSync(join(ticketsDir, 'MDT-001-sample.md'), ticketText)

    const renamed = await new TicketService(true).renameTicket(project, 'MDT-001', 'Neu', 'größe-日本')

    expect(renamed.filePath).toBe(join(ticketsDir, 'MDT-001-größe-日本.md'))
    expect(readdirSync(ticketsDir)).toEqual(['MDT-001-größe-日本.md'])
  })

  it('a ticket whose code is not a canonical key is not renamed outside the tickets directory', async () => {
    const source = join(ticketsDir, 'MDT-001-sample.md')
    const text = ticketText.replace('code: MDT-001', 'code: ../../../../escaped')
    writeFileSync(source, text)
    const before = filesUnder()

    await expect(new TicketService(true).renameTicket(project, '../../../../escaped', 'Escaped')).rejects.toBeDefined()

    expect(filesUnder()).toEqual(before)
    expect(readFileSync(source, 'utf8')).toBe(text)
  })
})

describe('MDT-300 the final path stays inside the tickets directory', () => {
  it.each(['../escaped.md', 'nested/MDT-001.md', '/tmp/MDT-001.md', '..'])('%s is refused', (name) => {
    expect(() => ticketFilePath(ticketsDir, name)).toThrow(expect.objectContaining({ code: INVALID_TICKET_FILE_NAME }))
  })

  it('a plain file name resolves inside the directory', () => {
    expect(ticketFilePath(ticketsDir, 'MDT-001-ok.md')).toBe(join(ticketsDir, 'MDT-001-ok.md'))
  })
})
