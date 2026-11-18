import { describe, expect, it } from 'bun:test'
import { readerTargetFromFile, readerTargetFromRoute, readerTargetHref, readerTargetKey } from './readerTargets'

describe('Reader target decisions', () => {
  it.each([
    ['.tickets/TP0-042-slug.md', '/prj/TP0/ticket/TP0-042'],
    ['.tickets/TP0-042/requirements.trace.md', '/prj/TP0/ticket/TP0-042/requirements.trace.md'],
    ['.tickets/TP0-042/preview.html', '/prj/TP0/ticket/TP0-042/preview.html'],
    ['docs/a b.md', '/prj/TP0/read?doc=docs%2Fa%20b.md'],
  ])('uses the same destination for open and promotion: %s', (file, href) => {
    const target = readerTargetFromFile('TP0', file, '.tickets')
    expect(readerTargetHref(target)).toBe(href)
  })

  it('records URL truth without depending on painted source metadata', () => {
    const target = readerTargetFromRoute('MDT', 'MDT-287', null, '/prj/MDT/ticket/MDT-287/notes/plan.md', '?view=epics')
    expect(target).toMatchObject({ projectCode: 'MDT', ticketCode: 'MDT-287', path: 'notes/plan', scroll: 0 })
    expect(readerTargetHref(target!)).toBe('/prj/MDT/ticket/MDT-287/notes/plan.md')
  })

  it('rejects transitional repository route props and qualifies equal paths by project', () => {
    expect(readerTargetFromRoute('MDT', undefined, 'docs/a.md', '/prj/MDT/read', '?doc=docs%2Fb.md')).toBeNull()
    const a = readerTargetFromRoute('MDT', undefined, 'docs/a.md', '/prj/MDT/read', '?doc=docs%2Fa.md')
    const b = readerTargetFromFile('ABC', 'docs/a.md')
    expect(a?.docPath).toBe('docs/a.md')
    expect(readerTargetKey(a)).not.toBe(readerTargetKey(b))
  })
})
