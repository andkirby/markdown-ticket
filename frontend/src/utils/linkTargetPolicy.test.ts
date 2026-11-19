import { describe, expect, it } from 'bun:test'
import { resolveDocumentReference } from './documentReferenceResolver'
import { createLinkContext, LinkNormalizer } from './linkNormalization'
import { classifyLink } from './linkProcessor'
import { documentHrefStatus, documentPathStatus, hasNonWebScheme, indexedDocumentTarget, isValidExternalHref } from './linkTargetPolicy'

describe('MDT-287 canonical target policy through public adapters', () => {
  it.each([
    ['TP0-10000.md#intro', 'ticket', '/prj/MDT/ticket/TP0-10000#intro'],
    ['CR-A001#intro', 'ticket', '/prj/MDT/ticket/CR-A001#intro'],
    ['OTHER-123', 'ticket', '/prj/MDT/ticket/OTHER-123'],
    ['https://example.com/guide#intro', 'external', 'https://example.com/guide#intro'],
    ['mailto:reader@example.com', 'external', 'mailto:reader@example.com'],
    ['#intro', 'anchor', '#intro'],
  ])('shares target facts for %s while retaining bare-key precedence', (href, type, target) => {
    expect(classifyLink(href, 'MDT')).toMatchObject({ type, href: target, isValid: true })
    expect(LinkNormalizer.normalizeLink(href, createLinkContext({ currentProject: 'MDT', sourcePath: 'docs/guide.md' })))
      .toMatchObject({ type, webHref: target, isValid: true })
  })

  it('resolves source-relative documents without applying the legacy normalization guard', () => {
    const href = '../MDT-155/preview.html#foo/bar'
    expect(resolveDocumentReference(href, { projectCode: 'MDT', sourcePath: 'MDT-287/plan.md', ticketKey: 'MDT-287', ticketsPath: '.tickets' }))
      .toBe('/prj/MDT/ticket/MDT-155/preview.html#foo/bar')
    expect(LinkNormalizer.normalizeLink(href, createLinkContext({ currentProject: 'MDT', sourcePath: 'MDT-287/plan.md' })))
      .toMatchObject({ type: 'broken', isValid: false, error: 'Path traversal attempt detected' })
  })

  it('keeps inline and prose index eligibility distinct from explicit authored hrefs', () => {
    const lookup = { fileExists: () => false, findUniqueByBasename: () => 'src/THEME.md' }
    expect(indexedDocumentTarget('THEME.md#intro', lookup, 'inline')).toEqual({ filePath: 'src/THEME.md', anchor: '#intro' })
    expect(indexedDocumentTarget('other/THEME.md#intro', lookup, 'inline')).toBeNull()
    expect(indexedDocumentTarget('other/THEME.md#intro', lookup, 'prose')).toEqual({ filePath: 'src/THEME.md', anchor: '#intro' })
    expect(indexedDocumentTarget('THEME.md#intro', lookup, 'explicit')).toBeNull()
    expect(indexedDocumentTarget('../THEME.md', lookup, 'prose')).toBeNull()
  })

  it('requires positive directory coverage before interpreting absence', () => {
    const index = { has: (p: string) => p === 'docs/a b.html', coversPrefix: (p: string) => p === 'docs/' }
    expect(documentPathStatus('docs/a b.html', index)).toBe('existing')
    expect(documentHrefStatus('/prj/MDT/documents?file=docs%2Fa%20b.html#intro', index)).toBe('existing')
    expect(documentPathStatus('docs/missing.md', index)).toBe('missing')
    expect(documentPathStatus('.tickets/MDT-287.md', index)).toBe('unknown')
    expect(documentPathStatus('docs/missing.md', null)).toBe('unknown')
    expect(documentHrefStatus('/prj/MDT/ticket/MDT-287', index)).toBe('unknown')
  })

  it('validates absolute external schemes without browser-origin state', () => {
    expect(isValidExternalHref('tel:+1234')).toBe(true)
    expect(isValidExternalHref('https://example.com')).toBe(true)
    expect(isValidExternalHref('https://')).toBe(false)
    expect(isValidExternalHref('javascript:alert(1)')).toBe(false)
  })
})

describe('non-web schemes never classify as link targets', () => {
  it.each([
    'javascript:alert(1)//a.md',
    'javascript:alert(1)//a.html#intro',
    'javascript:alert(1)//a.txt',
    'JaVaScRiPt:alert(1)//a.md',
    ' javascript:alert(1)//a.md',
    'java\tscript:alert(1)//a.md',
    'java\nscript:alert(1)//a.md',
    '\u0001javascript:alert(1)//a.md',
    'data:text/html,<script>alert(1)</script>//a.md',
    'vbscript:msgbox(1)//a.md',
    'file:///etc/passwd.txt',
  ])('rejects %j whatever suffix it carries', (href) => {
    expect(hasNonWebScheme(href)).toBe(true)
    expect(classifyLink(href, 'MDT')).toMatchObject({ type: 'unknown', isValid: false })
  })

  it.each([
    ['MDT-100', 'ticket'],
    ['OTHER-123', 'ticket'],
    ['docs/guide.md', 'document'],
    ['./a b.md#intro', 'document'],
    ['../shared/logo.png', 'file'],
    ['/prj/MDT/ticket/MDT-100', 'ticket'],
    ['#intro', 'anchor'],
    ['https://example.com/a.md', 'external'],
    ['mailto:reader@example.com', 'external'],
    ['tel:+1234', 'external'],
  ])('leaves %j classified as %s', (href, type) => {
    expect(hasNonWebScheme(href)).toBe(false)
    expect(classifyLink(href, 'MDT')).toMatchObject({ type })
  })
})
