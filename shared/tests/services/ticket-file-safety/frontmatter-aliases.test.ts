/**
 * MDT-300: legacy values that look like YAML aliases stay readable. Reads
 * recover the literal text or report the YAML problem; a write that would have
 * to guess what an alias meant is refused.
 */

import type { Project } from '../../../models/Project.js'
import type { TicketData } from '../../../models/Ticket.js'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { FrontmatterError, readFrontmatter, updateFrontmatter } from '../../../services/ticket/frontmatterCodec.js'
import { TicketService } from '../../../services/TicketService.js'

const HEADER = 'code: MDT-001\nstatus: Proposed\ntype: Bug Fix\npriority: Medium\n'
const ticket = (frontmatter: string) => `---\n${frontmatter}---\n\n# Sample\n\nBody.\n`
const UNRESOLVED = `${HEADER}assignee: *oncall\n`
// The anchor is declared in another entry; an unrelated invalid line forces the legacy reader.
const ANCHOR_AND_LEGACY = `${HEADER}assignee: &lead Alice\ncomponent: *lead\nimplementationNotes: Code delivered: test\n`
const VALID_ALIAS = `${HEADER}assignee: &lead Alice\ncomponent: *lead\n`

describe('codec', () => {
  it('reads an unresolved alias as its literal text and names the YAML problem', () => {
    const { data, diagnostics } = readFrontmatter(UNRESOLVED)

    expect(data).toMatchObject({ code: 'MDT-001', assignee: '*oncall' })
    expect(diagnostics).toEqual([expect.stringContaining('Unresolved alias')])
  })

  it('reads an alias whose anchor is in another legacy entry without throwing', () => {
    const { data, diagnostics } = readFrontmatter(ANCHOR_AND_LEGACY)

    expect(data).toMatchObject({ code: 'MDT-001', component: '*lead', implementationNotes: 'Code delivered: test' })
    expect(diagnostics.join('\n')).toContain('component')
  })

  it.each([
    ['an unresolved alias', UNRESOLVED],
    ['an alias read without its anchor', ANCHOR_AND_LEGACY],
  ])('refuses to rewrite frontmatter with %s', (_label, frontmatter) => {
    expect(() => updateFrontmatter(ticket(frontmatter), { priority: 'High' })).toThrow(FrontmatterError)
    expect(() => updateFrontmatter(ticket(frontmatter), { priority: 'High' })).toThrow(/alias/)
  })

  it('valid YAML with an anchor and its alias reads and writes as YAML', () => {
    expect(readFrontmatter(VALID_ALIAS)).toEqual({ data: expect.objectContaining({ assignee: 'Alice', component: 'Alice' }), diagnostics: [] })

    const updated = updateFrontmatter(ticket(VALID_ALIAS), { priority: 'High' })

    expect(updated).toBe(ticket(VALID_ALIAS.replace('priority: Medium', 'priority: High')))
  })
})

describe('tickets with alias-like legacy values', () => {
  let tempDir: string
  let filePath: string
  let project: Project

  beforeEach(() => {
    tempDir = realpathSync(mkdtempSync(join(tmpdir(), 'mdt-aliases-')))
    mkdirSync(join(tempDir, 'docs/CRs'), { recursive: true })
    filePath = join(tempDir, 'docs/CRs/MDT-001-sample.md')
    project = ({ id: 'mdt', project: { path: tempDir, code: 'MDT', ticketsPath: 'docs/CRs', name: 'Test', active: true } }) as unknown as Project
    jest.spyOn(console, 'warn').mockImplementation(() => {})
  })

  afterEach(() => {
    jest.restoreAllMocks()
    rmSync(tempDir, { recursive: true, force: true })
  })

  it.each([
    ['an unresolved alias', UNRESOLVED, { assignee: '*oncall' }],
    ['an alias read without its anchor', ANCHOR_AND_LEGACY, { component: '*lead' }],
  ])('a ticket with %s is readable, and an attribute write is refused without changing it', async (_label, frontmatter, expected) => {
    writeFileSync(filePath, ticket(frontmatter))
    const service = new TicketService(true)

    expect(await service.getCR(project, 'MDT-001')).toMatchObject({ code: 'MDT-001', ...expected })
    await expect(service.updateCRAttrs(project, 'MDT-001', { priority: 'High' } as Partial<TicketData>)).rejects.toMatchObject({ code: 'VALIDATION_ERROR' })
    expect(readFileSync(filePath, 'utf8')).toBe(ticket(frontmatter))
  })
})
