/**
 * MDT-298 — one frontmatter codec and safe attribute writes.
 *
 * Codec cases exercise updateFrontmatter/readFrontmatter directly. Persistence
 * cases go through the shared TicketService write path (used by CLI, MCP and
 * REST) against a real temp project.
 */

import type { Project } from '../../../models/Project.js'
import type { TicketData, TicketUpdateAttrs } from '../../../models/Ticket.js'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, dirname, join } from 'node:path'
import process from 'node:process'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { parseDocument } from 'yaml'
import { MarkdownService } from '../../../services/MarkdownService.js'
import { ServiceError } from '../../../services/ServiceError.js'
import { readFrontmatter, updateFrontmatter } from '../../../services/ticket/frontmatterCodec.js'
import { TicketService } from '../../../services/TicketService.js'

// The value observed in the SMFL-045 incident.
const OBSERVED = 'Code and specs delivered: API 63ad5877e / PR1258, Site ecdb59715 / PR84.'
const VALUES = [
  OBSERVED,
  'say "hi" and \'yo\'',
  'a # not a comment',
  '#leading hash',
  ...['-', '[', '{', '*', '&', '!', '|', '>'].map(indicator => `${indicator} leading indicator`),
  'null',
  'true',
  '123',
  '1.10',
  'λ ünïcødé — 🚀',
  'line one\nline two',
  'line one\nstatus: Implemented',
]

const HEADER = 'code: MDT-001\nstatus: Proposed\ntype: Bug Fix\npriority: Medium\n'
const REFS_LINE = 'refs: ["gh:acme/widgets#42"]\n'
const BODY = '\n# Title\n\nBody keeps `code: x` and a --- line.\n---\n'
const WITH_REFS = `---\n${HEADER}${REFS_LINE}---\n${BODY}`
const WITHOUT_REFS = `---\n${HEADER}---\n${BODY}`

function frontmatterOf(markdown: string): string {
  return /^---\n([\s\S]*?)\n---\n/.exec(markdown)?.[1] ?? ''
}

function bodyOf(markdown: string): string {
  return markdown.slice(markdown.indexOf('\n---\n', 4))
}

/** Parse with plain strict YAML, independent of the codec under test. */
function strictData(markdown: string): Record<string, unknown> {
  const document = parseDocument(frontmatterOf(markdown))
  expect(document.errors).toEqual([])
  const data: unknown = document.toJS()
  if (!data || typeof data !== 'object')
    throw new Error('frontmatter is not a mapping')
  return data as Record<string, unknown>
}

describe.each([
  ['with refs', WITH_REFS],
  ['without refs', WITHOUT_REFS],
])('MDT-298 attribute values on a ticket %s', (_label, source) => {
  it.each(VALUES)('round-trips %j through strict YAML without touching other fields', async (value) => {
    const updated = updateFrontmatter(source, { implementationNotes: value })
    const before = strictData(source)

    expect(strictData(updated)).toEqual({ ...before, implementationNotes: value })
    expect(readFrontmatter(frontmatterOf(updated)).diagnostics).toEqual([])
    expect(bodyOf(updated)).toBe(bodyOf(source))
    expect(await MarkdownService.parseMarkdownContent(updated)).toMatchObject({
      implementationNotes: value,
      status: 'Proposed',
      ...(before.refs ? { refs: before.refs } : {}),
    })
  })

  it('a value containing newlines cannot add, remove or change another key', () => {
    const updated = updateFrontmatter(source, { implementationNotes: 'line one\nstatus: Implemented\nrefs: []\npriority: Low' })
    const before = strictData(source)
    const after = strictData(updated)

    expect(Object.keys(after)).toEqual([...Object.keys(before), 'implementationNotes'])
    expect(after).toMatchObject({ status: 'Proposed', priority: 'Medium' })
    expect(after.refs).toEqual(before.refs)
  })
})

describe('MDT-298 codec preservation', () => {
  it('keeps order, comments, unknown fields, refs style and body; quotes only the changed value', () => {
    const source = '---\n# owner note\ncode: MDT-001\nstatus: Proposed # inline\ncustomField: keep me\nrefs: ["a:1", "b:2"]\npriority: Medium\n---\n\n# T\n'
    const updated = updateFrontmatter(source, { priority: 'High', implementationNotes: OBSERVED })

    expect(frontmatterOf(updated)).toBe([
      '# owner note',
      'code: MDT-001',
      'status: Proposed # inline',
      'customField: keep me',
      'refs: ["a:1", "b:2"]',
      'priority: High',
      `implementationNotes: "${OBSERVED}"`,
    ].join('\n'))
    expect(bodyOf(updated)).toBe(bodyOf(source))
  })

  it('writes refs through the codec as a double-quoted flow sequence', async () => {
    const updated = updateFrontmatter(WITHOUT_REFS, { refs: ['work:PRJ-1', 'future:raw, punctuation: λ'] })

    expect(frontmatterOf(updated)).toContain('refs: ["work:PRJ-1", "future:raw, punctuation: λ"]')
    expect(await MarkdownService.parseMarkdownContent(updated)).toMatchObject({ refs: ['work:PRJ-1', 'future:raw, punctuation: λ'] })
  })
})

describe('MDT-298 legacy frontmatter reads', () => {
  beforeEach(() => {
    jest.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    jest.restoreAllMocks()
  })

  it.each([
    ['with refs', REFS_LINE],
    ['without refs', ''],
  ])('reads an unquoted colon-space value (invalid YAML) on a ticket %s', async (_label, refsLine) => {
    const source = `---\n${HEADER}${refsLine}implementationNotes: ${OBSERVED}\n---\n${BODY}`
    const result = readFrontmatter(frontmatterOf(source))

    expect(result.diagnostics).toEqual([expect.stringMatching(/not valid YAML.*legacy line reader/)])
    expect(result.data).toMatchObject({ code: 'MDT-001', implementationNotes: OBSERVED })
    expect(await MarkdownService.parseMarkdownContent(source)).toMatchObject({
      code: 'MDT-001',
      implementationNotes: OBSERVED,
      ...(refsLine ? { refs: ['gh:acme/widgets#42'] } : {}),
    })
  })

  it('falls back when valid YAML has the wrong shape: an indented colon-space line becomes a nested map', () => {
    const notes = 'Refactored top files. Target files: src/cli/index.ts (79 lines), src/config/index.ts'
    const yamlText = `${HEADER}implementationNotes:\n  ${notes}`
    expect(parseDocument(yamlText).errors).toEqual([])

    const result = readFrontmatter(yamlText)

    expect(result.diagnostics).toEqual([expect.stringMatching(/'implementationNotes' not matching the ticket schema/)])
    expect(result.data).toMatchObject({ status: 'Proposed', implementationNotes: notes })
  })

  it('reads numbers and booleans in schema string fields as their source text, without a fallback', async () => {
    const source = `---\n${HEADER}relatedTickets: 210\nphaseEpic: 2025\ncomponent: true\nimplementationNotes: 1.10\n---\n${BODY}`
    const result = readFrontmatter(frontmatterOf(source))

    expect(result.diagnostics).toEqual([])
    expect(result.data).toMatchObject({ relatedTickets: '210', phaseEpic: '2025', component: 'true', implementationNotes: '1.10' })
    expect(await MarkdownService.parseMarkdownContent(source)).toMatchObject({ relatedTickets: ['210'], phaseEpic: '2025', component: 'true' })
  })

  it('the next write rewrites legacy frontmatter as valid YAML and keeps every value and comment', () => {
    const source = `---\n${HEADER}# keep me\n${REFS_LINE}customField: kept\nimplementationNotes: ${OBSERVED}\n---\n${BODY}`
    const updated = updateFrontmatter(source, { priority: 'High' })

    expect(strictData(updated)).toEqual({
      code: 'MDT-001',
      status: 'Proposed',
      type: 'Bug Fix',
      priority: 'High',
      refs: ['gh:acme/widgets#42'],
      customField: 'kept',
      implementationNotes: OBSERVED,
    })
    expect(frontmatterOf(updated)).toContain('# keep me\nrefs: ["gh:acme/widgets#42"]')
    expect(readFrontmatter(frontmatterOf(updated)).diagnostics).toEqual([])
    expect(bodyOf(updated)).toBe(bodyOf(source))
  })
})

/** The service accepts every TICKET_UPDATE_ATTRS field; its parameter type predates implementationNotes. */
function attrs(values: TicketUpdateAttrs): Partial<TicketData> {
  return values as Partial<TicketData>
}

function makeProject(projectRoot: string): Project {
  return ({
    id: 'mdt',
    project: { path: projectRoot, code: 'MDT', ticketsPath: 'docs/CRs', name: 'Test Project', active: true },
  }) as unknown as Project
}

describe('MDT-298 safe attribute writes (TicketService)', () => {
  let tempDir: string
  let ticketsDir: string
  let service: TicketService
  let project: Project

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), 'mdt-298-'))
    const projectRoot = join(tempDir, 'main')
    ticketsDir = join(projectRoot, 'docs/CRs')
    mkdirSync(ticketsDir, { recursive: true })
    service = new TicketService(true)
    project = makeProject(projectRoot)
    jest.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.restoreAllMocks()
    if (existsSync(ticketsDir))
      chmodSync(ticketsDir, 0o755)
    rmSync(tempDir, { recursive: true, force: true })
  })

  const writeTicket = (frontmatter: string): string => {
    const filePath = join(ticketsDir, 'MDT-001-sample.md')
    writeFileSync(filePath, `---\n${frontmatter}---\n\n# Sample\n\nBody.\n`)
    return filePath
  }

  it.each([
    ['with refs', REFS_LINE],
    ['without refs', ''],
  ])('persists the observed colon-space note on a ticket %s', async (_label, refsLine) => {
    const filePath = writeTicket(`${HEADER}${refsLine}`)

    await expect(service.updateCRAttrs(project, 'MDT-001', attrs({ implementationNotes: OBSERVED }))).resolves.toBe(true)

    const ticket = await service.getCR(project, 'MDT-001')
    expect(ticket).toMatchObject({ implementationNotes: OBSERVED, status: 'Proposed', priority: 'Medium' })
    expect(ticket?.refs).toEqual(refsLine ? ['gh:acme/widgets#42'] : undefined)
    expect(strictData(readFileSync(filePath, 'utf8')).implementationNotes).toBe(OBSERVED)
  })

  it('a newline value cannot change status through the status + attribute write', async () => {
    writeTicket(HEADER)

    await service.updateCRPartial(project, 'MDT-001', { status: 'In Progress', ...attrs({ implementationNotes: 'one\nstatus: Implemented' }) })

    expect(await service.getCR(project, 'MDT-001')).toMatchObject({ status: 'In Progress', implementationNotes: 'one\nstatus: Implemented' })
  })

  it('keeps invalid legacy tickets readable through get and list, then normalizes them on write', async () => {
    const filePath = writeTicket(`${HEADER}implementationNotes: ${OBSERVED}\n`)

    expect(await service.getCR(project, 'MDT-001')).toMatchObject({ implementationNotes: OBSERVED })
    expect(await MarkdownService.scanTicketMetadata(ticketsDir)).toEqual([expect.objectContaining({ code: 'MDT-001', implementationNotes: OBSERVED })])
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(`${basename(filePath)}: Frontmatter is not valid YAML`))

    await service.updateCRStatus(project, 'MDT-001', 'Implemented')

    expect(strictData(readFileSync(filePath, 'utf8'))).toMatchObject({ status: 'Implemented', implementationNotes: OBSERVED })
  })

  it('a rejected update leaves the ticket bytes unchanged and reports the real validation failure', async () => {
    // refs must be a YAML string array; the codec cannot repair a scalar safely.
    const filePath = writeTicket(`${HEADER}refs: gh:#42\n`)
    const before = readFileSync(filePath)

    const error = await service.updateCRAttrs(project, 'MDT-001', attrs({ implementationNotes: OBSERVED })).catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ServiceError)
    expect(error).toMatchObject({ code: 'VALIDATION_ERROR', message: expect.stringMatching(/MDT-001 was not changed: .*'refs' not matching the ticket schema/) })
    expect((error as Error).message).not.toMatch(/ambiguous/i)
    expect(readFileSync(filePath)).toEqual(before)
    expect(readdirSync(dirname(filePath))).toEqual([basename(filePath)])
  })

  const unprivileged = typeof process.getuid === 'function' && process.getuid() !== 0
  ;(unprivileged ? it : it.skip)('a failed file replacement leaves the ticket bytes unchanged', async () => {
    const filePath = writeTicket(HEADER)
    const before = readFileSync(filePath)
    chmodSync(ticketsDir, 0o555)

    await expect(service.updateCRAttrs(project, 'MDT-001', attrs({ implementationNotes: OBSERVED }))).rejects.toThrow(/Permission denied/)

    chmodSync(ticketsDir, 0o755)
    expect(readFileSync(filePath)).toEqual(before)
    expect(readdirSync(ticketsDir)).toEqual([basename(filePath)])
  })
})
