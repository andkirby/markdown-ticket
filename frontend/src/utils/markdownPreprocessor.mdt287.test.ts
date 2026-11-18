import { describe, expect, it } from 'bun:test'
import { preprocessMarkdown } from './markdownPreprocessor'

const config = { enableAutoLinking: true, enableTicketLinks: true, enableDocumentLinks: true }

describe('MDT-287 resolution across protected and prose syntax', () => {
  it.each([
    ['notes.md#intro', 'MDT-287/plan.md', 'docs/CRs', '/prj/MDT/ticket/MDT-287/notes.md#intro'],
    ['.tickets/MDT-155-title.md#intro', 'docs/guide.md', '.tickets', '/prj/MDT/ticket/MDT-155#intro'],
    ['../guide.html#foo/bar', 'docs/nested/source.md', '.tickets', '/prj/MDT/documents?file=docs%2Fguide.html#foo/bar'],
  ])('retains the same contextual destination for %s', (href, source, ticketsPath, target) => {
    for (const [input, label] of [[`[label](${href})`, 'label'], [`\`${href}\``, `\`${href}\``], [href, href]]) {
      expect(preprocessMarkdown(input, 'MDT', config, source, ticketsPath)).toBe(`[${label}](${target})`)
    }
  })

  it('retains the characterized prose ticket-prefix limitation while explicit/inline paths resolve fully', () => {
    const href = '../MDT-155/preview.html#intro'
    expect(preprocessMarkdown(`[label](${href})`, 'MDT', config, 'MDT-287/plan.md')).toBe('[label](/prj/MDT/ticket/MDT-155/preview.html#intro)')
    expect(preprocessMarkdown(`\`${href}\``, 'MDT', config, 'MDT-287/plan.md')).toBe('[`../MDT-155/preview.html#intro`](/prj/MDT/ticket/MDT-155/preview.html#intro)')
    expect(preprocessMarkdown(href, 'MDT', config, 'MDT-287/plan.md')).toBe('../MDT-155/[preview.html#intro](/prj/MDT/ticket/MDT-287/preview.html#intro)')
  })

  it('protects fenced code, ordinary inline code and already-linked ticket text', () => {
    const input = '```ts\nMDT-155 notes.md\n```\n`git mv old.md new.md`\n[MDT-155](https://example.com)'
    expect(preprocessMarkdown(input, 'MDT', config, 'MDT-287/plan.md')).toBe(input)
  })

  it('decodes an inline path once and keeps its rich code label and anchor', () => {
    expect(preprocessMarkdown('`docs/a%20b.md#intro`', 'MDT', config, 'MDT-287/plan.md', 'docs/CRs', p => p === 'docs/a b.md'))
      .toBe('[`docs/a%20b.md#intro`](/prj/MDT/documents?file=docs%2Fa%20b.md#intro)')
  })

  it('retains authored encoding for an unknown prose ticket-filename path in repository context', () => {
    expect(preprocessMarkdown('docs/a%20b/MDT-155.md#x', 'MDT', config, 'docs/nested/source.md'))
      .toBe('[docs/a%20b/MDT-155.md#x](/prj/MDT/documents?file=docs%2Fnested%2Fdocs%2Fa%2520b%2FMDT-155.md#x)')
  })

  it('preserves URL-in-code escaping and never reprocesses its generated anchor', () => {
    expect(preprocessMarkdown('`curl https://example.com?a=1&b=2`', 'MDT', config, 'MDT-287/plan.md'))
      .toBe('<code>curl <a href="https://example.com?a=1&amp;b=2">https://example.com?a=1&amp;b=2</a></code>')
  })

  it('keeps explicit relative resolution distinct from positive-index prose/inline fallback', () => {
    const args = ['MDT', config, 'MDT-287/plan.md', 'docs/CRs', (p: string) => p === 'src/THEME.md', () => 'src/THEME.md'] as const
    expect(preprocessMarkdown('[theme](THEME.md)', ...args)).toBe('[theme](/prj/MDT/ticket/MDT-287/THEME.md)')
    expect(preprocessMarkdown('THEME.md', ...args)).toBe('[THEME.md](/prj/MDT/documents?file=src%2FTHEME.md)')
    expect(preprocessMarkdown('`THEME.md`', ...args)).toBe('[`THEME.md`](/prj/MDT/documents?file=src%2FTHEME.md)')
  })

  it('returns every byte when automatic linking is disabled', () => {
    const input = '[notes](notes.md) `notes.md` MDT-155\n  - nested'
    expect(preprocessMarkdown(input, 'MDT', { ...config, enableAutoLinking: false }, 'MDT-287/plan.md')).toBe(input)
  })
})
