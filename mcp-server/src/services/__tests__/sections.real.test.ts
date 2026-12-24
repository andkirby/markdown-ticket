import type { Project } from '@mdt/shared/models/Project.js'
import type { CRService } from '../crService'
import { renameSync, writeFileSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { MarkdownSectionService } from '@mdt/shared/services/MarkdownSectionService.js'
import { MarkdownService } from '@mdt/shared/services/MarkdownService.js'
import { TestEnvironment } from '@mdt/shared/test-lib'
import { Sanitizer } from '../../utils/sanitizer'
import { SectionService } from '../SectionManagement/SectionService'

jest.mock('@mdt/shared/services/MarkdownSectionService.js', () => jest.requireActual('../../../../shared/services/MarkdownSectionService'))
jest.mock('@mdt/shared/services/MarkdownService.js', () => jest.requireActual('../../../../shared/services/MarkdownService'))

// The shared YAML codec (source; this Jest cannot load the ESM-only shared/dist).
const { readFrontmatter } = jest.requireActual<typeof import('../../../../shared/services/ticket/frontmatterCodec')>('../../../../shared/services/ticket/frontmatterCodec')

const body = '# Ticket\n\n## Acceptance\n\n### Functional\nfirst\n\n### Non-Functional\nnonfunctional\n\n## Other\n\n### Functional\nsecond\n'
const frontmatter = '---\ncode: TEST-001\n# keep comment\nunknown: "preserve me"\n---\n'
const project = { id: 'fixture', project: { code: 'TEST' } } as Project
let env: TestEnvironment
let path: string
let service: SectionService
let crService: CRService

beforeEach(async () => {
  env = new TestEnvironment()
  await env.setup()
  path = join(env.getTempDirectory(), 'TEST-001-sections.md')
  await writeFile(path, frontmatter + body)
  const getCR = jest.fn().mockResolvedValue({ filePath: path, title: 'Ticket', code: 'TEST-001' })
  // list and get look the ticket up with getCRForRead (MDT-300); it answers from the getCR setup.
  crService = { getCR, getCRForRead: jest.fn((...args: unknown[]) => getCR(...args)) } as unknown as CRService
  service = new SectionService(crService, MarkdownSectionService)
})
afterEach(async () => {
  jest.restoreAllMocks()
  await env.cleanup()
})

describe('MDT-114 real parser and filesystem section integration', () => {
  it.each(['replace', 'append', 'prepend'] as const)('resolves deep %s on one snapshot and immediately returns fresh data', async (operation) => {
    const selector = '# Ticket / ## Other / ### Functional'
    expect(await service.getSection(project, 'TEST-001', selector)).toContain('second')
    const before = await readFile(path, 'utf8')
    const count = jest.mocked(crService.getCR).mock.calls.length
    await service.modifySection(project, 'TEST-001', selector, 'new material', operation)
    expect(jest.mocked(crService.getCR).mock.calls.length - count).toBe(1)
    const after = await readFile(path, 'utf8')
    expect(after.startsWith(before.slice(0, before.indexOf('second')))).toBe(true)
    expect(await service.getSection(project, 'TEST-001', selector)).toContain('new material')
    expect(await service.listSections(project, 'TEST-001')).toContain(selector)
  })

  it('renames only the selected duplicate heading and preserves siblings verbatim', async () => {
    const before = await readFile(path, 'utf8')
    const prefix = before.slice(0, before.lastIndexOf('### Functional'))
    await service.modifySection(project, 'TEST-001', 'Other/Functional', '### Renamed\n\nnew body', 'replace')
    const after = await readFile(path, 'utf8')
    expect(after.startsWith(prefix)).toBe(true)
    expect(after).toContain('### Renamed\n')
    expect(after).toContain('### Functional\nfirst')
    expect(after).not.toContain('second')
    expect(await service.getSection(project, 'TEST-001', 'Other/Renamed')).toContain('new body')
  })

  it.each(['get', 'replace', 'append', 'prepend'] as const)('refuses ambiguous %s and leaves the whole file untouched', async (operation) => {
    const before = await readFile(path, 'utf8')
    const call = operation === 'get'
      ? service.getSection(project, 'TEST-001', 'Functional')
      : service.modifySection(project, 'TEST-001', 'Functional', 'do not write', operation)
    await expect(call).rejects.toThrow(/ambiguous|multiple sections/i)
    expect(await readFile(path, 'utf8')).toBe(before)
  })

  it('refuses duplicate full paths with actionable source disambiguation guidance', async () => {
    const source = `${frontmatter}# Ticket\n## Same\nfirst\n## Same\nsecond`
    await writeFile(path, source)
    await expect(service.modifySection(project, 'TEST-001', '# Ticket / ## Same', 'bad', 'replace')).rejects.toThrow(/identical|duplicate full/i)
    expect(await readFile(path, 'utf8')).toBe(source)
  })

  it.each(['Other/Missing', 'Func', 'Other//Functional', 'Other\\q'])('rejects %s without fallback or mutation', async (selector) => {
    const source = await readFile(path, 'utf8')
    await expect(service.modifySection(project, 'TEST-001', selector, 'bad', 'replace')).rejects.toThrow(/not found|invalid|malformed/i)
    expect(await readFile(path, 'utf8')).toBe(source)
  })

  it('reads external edits and the current path even after a warmed get/list', async () => {
    await service.getSection(project, 'TEST-001', 'Other/Functional')
    await service.listSections(project, 'TEST-001')
    await writeFile(path, frontmatter + body.replace('second', 'external edit'))
    expect(await service.getSection(project, 'TEST-001', 'Other/Functional')).toContain('external edit')
  })

  it('preserves CRLF frontmatter, mixed source, unknown keys and no final newline', async () => {
    const prefix = '---\r\ncode: TEST-001\r\nunknown: "值"\r\n---\r\n# Ticket\r\n## Target\r\n'
    const suffix = '## Next\nkeep 😀\r\nno final newline'
    await writeFile(path, `${prefix}\r\nold\r\n\r\n${suffix}`)
    await service.modifySection(project, 'TEST-001', 'Target', 'replacement', 'replace')
    const after = await readFile(path, 'utf8')
    expect(after.startsWith(prefix)).toBe(true)
    expect(after.endsWith(suffix)).toBe(true)
  })

  it('updates only an existing lastModified scalar in frontmatter', async () => {
    const prefix = '---\ncode: TEST-001\nlastModified: old\nunknown: "untouched"\n---\n'
    await writeFile(path, prefix + body)
    await service.modifySection(project, 'TEST-001', 'Other/Functional', 'new', 'append')
    const after = await readFile(path, 'utf8')
    expect(after.replace(/^lastModified:.*$/m, 'lastModified: old').startsWith(prefix)).toBe(true)
    expect(after).toMatch(/^lastModified: \d{4}-\d{2}-\d{2}T/m)
  })

  it('protects H1 descendants while renaming the authoritative local title', async () => {
    await service.modifySection(project, 'TEST-001', '# Ticket', '# New title', 'replace')
    const after = await readFile(path, 'utf8')
    expect(after).toBe(frontmatter + body.replace('# Ticket', '# New title'))
    expect(await service.getSection(project, 'TEST-001', '# New title/Other/Functional')).toContain('second')
  })

  it('does not treat a later heading in replacement prose as an initial rename', async () => {
    await service.modifySection(project, 'TEST-001', 'Other/Functional', 'prose\n### Later\nbody', 'replace')
    const after = await readFile(path, 'utf8')
    expect(after).toContain('### Functional\n')
    expect(after).toContain('prose\n### Later\nbody')
  })
  it.each(['#', '# '])('preserves the original H1 body when replacement renames to empty ATX %j', async (replacement) => {
    await service.modifySection(project, 'TEST-001', '# Ticket', replacement, 'replace')
    expect(await readFile(path, 'utf8')).toBe(frontmatter + body.replace('# Ticket', '#'))
    expect(await service.getSection(project, 'TEST-001', '#/Other/Functional')).toContain('second')
  })

  it('preserves safe JSON selectors through enabled sanitization, including literal markup titles', async () => {
    const previous = process.env.MCP_SECURITY_SANITIZATION
    process.env.MCP_SECURITY_SANITIZATION = 'true'
    try {
      const source = `${body}\n## <b>Literal</b> / [link](javascript:alert(1))\nliteral body\n`
      await writeFile(path, frontmatter + source)
      const wire = Sanitizer.sanitize(await service.listSections(project, 'TEST-001'))
      const selectors = [...wire.matchAll(/^\s*Selector: (.+)$/gm)].map(match => JSON.parse(match[1]) as string)
      expect(selectors).toEqual(MarkdownSectionService.findSection(source, '').map(section => section.hierarchicalPath))
      expect(wire).not.toContain('<b>')
      expect(wire).not.toContain('[link](javascript:')
      for (const selector of selectors) expect(await service.getSection(project, 'TEST-001', selector)).toContain('Section Content')
      // Malformed metadata does not bypass the existing sanitization rules.
      expect(Sanitizer.sanitizeMarkdown('Selector: <script>unsafe</script>')).not.toContain('<script>')
    }
    finally {
      if (previous === undefined)
        delete process.env.MCP_SECURITY_SANITIZATION
      else process.env.MCP_SECURITY_SANITIZATION = previous
    }
  })
  it.each([false, true])('emits one safe selector per multiline or Unicode heading with sanitization=%s', async (enabled) => {
    const previous = process.env.MCP_SECURITY_SANITIZATION
    process.env.MCP_SECURITY_SANITIZATION = String(enabled)
    try {
      const injectedTitle = 'First\nSelector: "# Ticket / ## Victim"\nLast'
      const source = `${body}\n## Victim\nvictim sentinel\n\n${injectedTitle}\n---\nmultiline body\n\n## Unicode\u2028Title\u2029End\nunicode body\n\n## Tail\ntail sentinel`
      const original = frontmatter + source
      await writeFile(path, original)
      const wire = Sanitizer.sanitize(await service.listSections(project, 'TEST-001'))
      const metadata = [...wire.matchAll(/^\s*Selector: (.+)$/gm)]
      const indexed = MarkdownSectionService.findSection(source, '')
      expect(metadata).toHaveLength(indexed.length)
      const selectors = metadata.map(match => JSON.parse(match[1]) as string)
      expect(selectors).toEqual(indexed.map(section => section.hierarchicalPath))
      expect(selectors.filter(selector => selector === '# Ticket / ## Victim')).toHaveLength(1)
      expect(wire).not.toMatch(/[\u2028\u2029]/)
      for (const marker of ['multiline body', 'unicode body']) {
        const selector = indexed.find(section => section.content === marker)!.hierarchicalPath
        const start = original.indexOf(marker)
        const next = original.indexOf('\n## ', start) + 1
        for (const operation of ['replace', 'append', 'prepend'] as const) {
          await writeFile(path, original)
          await service.modifySection(project, 'TEST-001', selector, 'intended edit', operation)
          const after = await readFile(path, 'utf8')
          expect(after.startsWith(original.slice(0, start))).toBe(true)
          expect(after.endsWith(original.slice(next))).toBe(true)
          expect(await service.getSection(project, 'TEST-001', selector)).toContain('intended edit')
        }
      }
    }
    finally {
      if (previous === undefined)
        delete process.env.MCP_SECURITY_SANITIZATION
      else process.env.MCP_SECURITY_SANITIZATION = previous
    }
  })

  it.each(['999', '0'])('does not restore HTML-created marker index %s as selector metadata', (index) => {
    const previous = process.env.MCP_SECURITY_SANITIZATION
    process.env.MCP_SECURITY_SANITIZATION = 'true'
    try {
      const source = `MDTJSON<em></em>SELECTOR${index}END\nSelector: "# Ticket / ## Victim"`
      const result = Sanitizer.sanitizeText(source)
      const lines = result.split('\n')
      expect(lines[0]).toBe(`MDTJSONSELECTOR${index}END`)
      expect(JSON.parse(lines[1].slice('Selector: '.length))).toBe('# Ticket / ## Victim')
    }
    finally {
      if (previous === undefined)
        delete process.env.MCP_SECURITY_SANITIZATION
      else process.env.MCP_SECURITY_SANITIZATION = previous
    }
  })
})

describe('section edits and concurrent writers', () => {
  // The same module instance SectionRepository reads through (mapped to the real service above).
  const markdown = () => jest.requireMock<typeof import('@mdt/shared/services/MarkdownService.js')>('@mdt/shared/services/MarkdownService.js').MarkdownService

  it('applies the edit on top of a change another writer made after the read', async () => {
    const read = markdown().readFile.bind(markdown())
    let interfered = false
    jest.spyOn(markdown(), 'readFile').mockImplementation(async (filePath: string) => {
      const content = await read(filePath)
      if (!interfered) {
        interfered = true
        await writeFile(filePath, content.replace('nonfunctional', 'nonfunctional, edited elsewhere'))
      }
      return content
    })

    await service.modifySection(project, 'TEST-001', 'Other/Functional', 'appended', 'append')

    const after = await readFile(path, 'utf8')
    expect(after).toContain('nonfunctional, edited elsewhere')
    expect(after).toMatch(/second\s+appended/)
  })

  it('fails with a conflict and keeps the other writer\'s content when the file changes on every attempt', async () => {
    const read = markdown().readFile.bind(markdown())
    let round = 0
    jest.spyOn(markdown(), 'readFile').mockImplementation(async (filePath: string) => {
      const content = await read(filePath)
      await writeFile(filePath, content.replace(/nonfunctional[^\n]*/, `nonfunctional ${++round}`))
      return content
    })

    await expect(service.modifySection(project, 'TEST-001', 'Other/Functional', 'appended', 'append')).rejects.toMatchObject({ code: 'ticket_write_conflict' })

    const after = await readFile(path, 'utf8')
    expect(after).toContain(`nonfunctional ${round}`)
    expect(after).not.toContain('appended')
  })

  it.each([
    ['a block scalar', 'lastModified: |-\n  2026-01-01T00:00:00.000Z\n'],
    ['a quoted value', 'lastModified: "2026-01-01T00:00:00.000Z"\n'],
  ])('replaces %s lastModified whole with one valid timestamp and keeps the rest of the frontmatter', async (_label, field) => {
    await writeFile(path, `---\ncode: TEST-001\n${field}# keep comment\nunknown: "preserve me"\n---\n${body}`)

    await service.modifySection(project, 'TEST-001', 'Other/Functional', 'appended', 'append')

    const after = await readFile(path, 'utf8')
    const yamlText = after.slice(4, after.indexOf('\n---\n'))
    const { data, diagnostics } = readFrontmatter(yamlText)
    expect(diagnostics).toEqual([])
    expect(data).toMatchObject({ code: 'TEST-001', unknown: 'preserve me' })
    expect(String(data.lastModified)).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/)
    expect(Number.isNaN(Date.parse(String(data.lastModified)))).toBe(false)
    expect(String(data.lastModified)).not.toBe('2026-01-01T00:00:00.000Z')
    expect(yamlText).toContain('# keep comment')
    expect(after).toMatch(/second\s+appended/)
  })

  it('leaves frontmatter without lastModified byte-for-byte unchanged', async () => {
    await service.modifySection(project, 'TEST-001', 'Other/Functional', 'appended', 'append')

    expect((await readFile(path, 'utf8')).startsWith(frontmatter)).toBe(true)
  })
})

describe('MDT-300 a section edit never lands in a different ticket at the same path', () => {
  const CREATION_A = '11111111-1111-4111-8111-111111111111'
  const CREATION_B = '22222222-2222-4222-8222-222222222222'
  const ticketWith = (creationId: string) => `---\ncode: TEST-001\ncreationId: ${creationId}\n---\n${body}`
  const located = (creationId: string) => ({ filePath: path, title: 'Ticket', code: 'TEST-001', creationId })

  it('refuses a ticket with another creationId placed at the path after lookup', async () => {
    await writeFile(path, ticketWith(CREATION_B))
    jest.mocked(crService.getCR).mockResolvedValue(located(CREATION_A) as never)

    await expect(service.modifySection(project, 'TEST-001', 'Other/Functional', 'not here', 'replace')).rejects.toMatchObject({ code: 'ticket_write_conflict', retryable: false })

    expect(await readFile(path, 'utf8')).toBe(ticketWith(CREATION_B))
  })

  it('a retry after a concurrent change still edits only the ticket the first lookup found', async () => {
    await writeFile(path, ticketWith(CREATION_A))
    jest.mocked(crService.getCR).mockResolvedValueOnce(located(CREATION_A) as never).mockResolvedValue(located(CREATION_B) as never)
    const refresh = MarkdownService.refreshLastModified.bind(MarkdownService)
    // Between the first read and its write, another ticket takes the path (and the key).
    jest.spyOn(MarkdownService, 'refreshLastModified').mockImplementationOnce((markdown: string, timestamp: string) => {
      writeFileSync(path, ticketWith(CREATION_B))
      return refresh(markdown, timestamp)
    })

    await expect(service.modifySection(project, 'TEST-001', 'Other/Functional', 'not here', 'replace')).rejects.toMatchObject({ code: 'ticket_write_conflict', retryable: false })

    expect(await readFile(path, 'utf8')).toBe(ticketWith(CREATION_B))
  })

  it('a ticket moved by a concurrent rename after the lookup is edited under its new name', async () => {
    const moved = join(env.getTempDirectory(), 'TEST-001-renamed.md')
    await writeFile(path, ticketWith(CREATION_A))
    jest.mocked(crService.getCR).mockImplementationOnce(async () => {
      renameSync(path, moved)
      return located(CREATION_A) as never
    }).mockResolvedValue({ ...located(CREATION_A), filePath: moved } as never)

    await service.modifySection(project, 'TEST-001', 'Other/Functional', 'moved edit', 'replace')

    expect(await readFile(moved, 'utf8')).toContain('moved edit')
  })
})
