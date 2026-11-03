import { performance } from 'node:perf_hooks'
import { MarkdownSectionService as Sections } from '../MarkdownSectionService'

const document = '# Ticket\n\n## 1. Acceptance\n\n### Functional\nalpha\n\n### Non-Functional\nbeta\n\n## Other\n\n### Functional\ngamma\n'

describe('MDT-114 shared real section index', () => {
  it('lists source order and round-trips every unique canonical selector', () => {
    const sections = Sections.findSection(document, '')
    expect(sections.map(s => s.headerText)).toEqual(['# Ticket', '## 1. Acceptance', '### Functional', '### Non-Functional', '## Other', '### Functional'])
    for (const section of sections) {
      expect(Sections.findSection(document, section.hierarchicalPath)).toEqual([section])
    }
  })

  it('matches exact normalized names and consecutive hierarchy suffixes at any depth', () => {
    expect(Sections.findSection(document, 'Functional')).toHaveLength(2)
    expect(Sections.findSection(document, 'non-functional')).toHaveLength(1)
    expect(Sections.findSection(document, 'func')).toHaveLength(0)
    expect(Sections.findSection(document, ' ticket/ acceptance /functional ')).toHaveLength(1)
    expect(Sections.findSection(document, '## Acceptance/### Functional')).toHaveLength(1)
    expect(Sections.findSection(document, '#### Functional')).toHaveLength(0)
    expect(Sections.findSection(document, 'Acceptance/Missing')).toHaveLength(0)
  })

  it('returns every identical full path instead of silently choosing the first', () => {
    const source = '# Ticket\n## Same\nfirst\n## Same\nsecond'
    expect(Sections.findSection(source, '# Ticket / ## Same')).toHaveLength(2)
  })

  it('recognizes actual document ATX and Setext headings, excluding code and containers', () => {
    const source = '# Ticket\n\n```md\n## Fake\n```\n\n~~~\n# Also fake\n~~~\n\n    ## Indented code\n\n> ## Quote\n\n- item\n\n  ### List heading\n\n<div>\n## HTML block\n</div>\n\n   ## Actual ##\nbody\n\nSetext\n------\nbody\n\n#### Skipped\nlast'
    expect(Sections.findSection(source, '').map(s => s.headerText)).toEqual(['# Ticket', '## Actual', '## Setext', '#### Skipped'])
    expect(Sections.findSection(source, 'Ticket/Setext/Skipped')).toHaveLength(1)
  })

  it('escapes literal slash, backslash and title-leading hashes with no hierarchy collisions', () => {
    const source = '# Ticket\n## A / B\nliteral\n## A\n### B\nnested\n## C \\ D\nbackslash\n## # literal\nhash\n##\nempty'
    const sections = Sections.findSection(source, '')
    for (const section of sections) expect(Sections.findSection(source, section.hierarchicalPath)).toEqual([section])
    expect(Sections.findSection(source, 'A \\/ B')[0].content).toBe('literal')
    expect(Sections.findSection(source, 'A/B')[0].content).toBe('nested')
  })

  it.each(['A//B', '/A', 'A/', 'A\\', 'A\\q'])('rejects malformed selector %s', (selector) => {
    expect(() => Sections.findSection(document, selector)).toThrow(/invalid|malformed/i)
  })

  it.each(['\n', '\r\n'])('preserves all bytes outside a replaced subtree with %j endings', (eol) => {
    const prefix = `# Tést 😀${eol}${eol}## Before${eol}untouched${eol}${eol}## Selected${eol}`
    const body = `${eol}old${eol}### Child${eol}nested${eol}${eol}`
    const suffix = `## After\r\nkeep mixed\nno final newline`
    const source = prefix + body + suffix
    const section = Sections.findSection(source, 'Selected')[0]
    const updated = Sections.replaceSection(source, section, 'new')
    expect(updated.startsWith(prefix)).toBe(true)
    expect(updated.endsWith(suffix)).toBe(true)
    expect(updated).not.toContain('nested')
    expect(updated).toContain('new')
  })

  it('preserves descendant protection for empty or header-only H1 replacement', () => {
    const section = Sections.findSection(document, '# Ticket')[0]
    expect(Sections.replaceSection(document, section, '')).toBe(document)
    expect(Sections.replaceSection(document, section, '# Renamed')).toContain('### Non-Functional\nbeta')
  })

  it('preserves existing subtree bytes when appending or prepending', () => {
    const source = '# Ticket\r\n## Target\r\n\r\n  old  \n### Child\r\nnested\n\n## Next\nuntouched'
    const target = Sections.findSection(source, 'Target')[0]
    for (const updated of [Sections.appendToSection(source, target, 'added'), Sections.prependToSection(source, target, 'added')]) {
      expect(updated).toContain('  old  \n### Child\r\nnested\n\n')
      expect(updated.endsWith('## Next\nuntouched')).toBe(true)
    }
  })

  it('resolves a typical 100-heading CR below the 50ms warmed budget', () => {
    const source = `# Ticket\n${Array.from({ length: 100 }, (_, i) => `## Section ${i}\n${'body '.repeat(40)}\n`).join('')}`
    Sections.findSection(source, 'Section 99')
    const start = performance.now()
    for (let i = 0; i < 20; i++) expect(Sections.findSection(source, 'Section 99')).toHaveLength(1)
    expect((performance.now() - start) / 20).toBeLessThan(50)
  })
  it.each(['#', '# ', '##'])('protects H1 descendants for empty ATX heading-only payload %j', (replacement) => {
    const section = Sections.findSection(document, '# Ticket')[0]
    expect(Sections.replaceSection(document, section, replacement)).toBe(document)
  })
})
