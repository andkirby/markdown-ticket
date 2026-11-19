import { describe, expect, it } from '@jest/globals'
import { validateUserConfig } from '../../app-config/validation'
import { strictPatchValidator } from '../patch-schemas'
import { findSelector } from '../selectors'

const selector = 'ui.reader.pinnedDocuments'
const defaults = [{ path: 'requirements.md' }, { path: 'tasks.md' }, { path: 'uat.md' }]

describe('reader pinned document contract', () => {
  it('loads defaults without resetting an explicit empty list', () => {
    expect(Reflect.get(validateUserConfig({}).ui, 'reader')).toEqual({ pinnedDocuments: defaults })
    expect(Reflect.get(validateUserConfig({ ui: { reader: { pinnedDocuments: [] } } }).ui, 'reader')).toEqual({ pinnedDocuments: [] })
  })

  it('registers an owner-editable user setting with a strict whole-list patch', () => {
    expect(findSelector(selector)).toMatchObject({ scope: 'user', exposure: 'editable', ownerSurface: 'settings' })
    expect(strictPatchValidator(selector).parse([{ path: './requirements.md', label: ' Reqs ' }, { path: 'notes/review.md' }]))
      .toEqual([{ path: 'requirements.md', label: 'Reqs' }, { path: 'notes/review.md' }])
    expect(strictPatchValidator(selector).parse([])).toEqual([])
  })

  it.each(['../secret.md', '/root.md', 'https://example.com/a.md', 'main', 'a/../b.md', 'a\\b.md', 'bad\n.md', 'notes//review.md'])('rejects invalid path %s', (path) => {
    expect(strictPatchValidator(selector).safeParse([{ path }]).success).toBe(false)
  })

  it('rejects duplicate canonical paths and unsafe labels instead of defaulting writes', () => {
    const schema = strictPatchValidator(selector)
    expect(schema.safeParse([{ path: 'tasks.md' }, { path: './tasks.md' }]).success).toBe(false)
    expect(schema.safeParse([{ path: 'tasks.md', label: 'Bad\nlabel' }]).success).toBe(false)
    expect(schema.safeParse([{ path: 'tasks.md', unknown: true }]).success).toBe(false)
    expect(schema.parse([{ path: 'not-in-current-ticket.md', label: '' }])).toEqual([{ path: 'not-in-current-ticket.md' }])
  })

  it('recovers invalid persisted reader config without erasing other user settings', () => {
    const user = validateUserConfig({ ui: { projectSelector: { visibleCount: 11 }, ticketKey: { typeIconNearKey: true }, reader: { pinnedDocuments: [{ path: '../bad.md' }] } } })
    expect(user.ui.projectSelector.visibleCount).toBe(11)
    expect(user.ui.ticketKey.typeIconNearKey).toBe(true)
    expect(Reflect.get(user.ui, 'reader')).toEqual({ pinnedDocuments: defaults })
  })

  it('round-trips bounded family selectors through strict writes and persisted reads', () => {
    const pins = [{ path: './architecture*', label: ' Arch ' }, { path: 'notes/architecture*.md' }]
    const expected = [{ path: 'architecture*', label: 'Arch' }, { path: 'notes/architecture*.md' }]
    expect(strictPatchValidator(selector).parse(pins)).toEqual(expected)
    expect(validateUserConfig({ ui: { reader: { pinnedDocuments: pins } } }).ui.reader.pinnedDocuments).toEqual(expected)
  })

  it.each(['*', '*.md', '**', 'architecture**', 'architecture*trace.md', 'architecture*.html', 'a/*/b.md', '../architecture*', 'architecture?.md', 'architecture[ab].md', 'a/{b,c}*.md'])('rejects unsupported family selector %s', (path) => {
    expect(strictPatchValidator(selector).safeParse([{ path }]).success).toBe(false)
  })
})
