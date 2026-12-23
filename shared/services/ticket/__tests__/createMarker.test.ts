/**
 * Create marker rules shared by CLI positional tokens, `ticket create --type` and the native
 * create tool (MDT-300 AC-14).
 */
import { isCreateMarkerShape, lookupCreateEnumToken, resolveCreateMarker } from '../createMarker'

describe('resolveCreateMarker', () => {
  it.each([
    ['Bug', { type: 'Bug Fix' }],
    ['bug/high', { type: 'Bug Fix', priority: 'High' }],
    ['p1/Feature Enhancement', { type: 'Feature Enhancement', priority: 'Critical' }],
    ['Technical Debt/medium', { type: 'Technical Debt', priority: 'Medium' }],
    ['low', { priority: 'Low' }],
    [' Research ', { type: 'Research' }],
  ])('resolves %p', (marker, expected) => {
    expect(resolveCreateMarker(marker)).toEqual({ ok: true, marker: expected })
  })

  it.each([
    ['Foo Bar', 'foo bar'],
    ['Typo Debt/medium', 'typo debt'],
    ['bug/urgent', 'urgent'],
    ['', ''],
    ['bug/', ''],
    ['constructor', 'constructor'],
  ])('rejects unknown %p naming part %p and the valid sets', (marker, part) => {
    const result = resolveCreateMarker(marker)
    expect(result.ok).toBe(false)
    if (!result.ok) {
      expect(result.rejection).toMatchObject({ reason: 'unknown', token: marker, part })
      expect(result.rejection.message).toContain('Valid types: Architecture, Feature Enhancement, Bug Fix, Technical Debt, Documentation, Research (aliases: bug, feature, debt, tech-debt, techdebt, docs)')
      expect(result.rejection.message).toContain('Valid priorities: Low, Medium, High, Critical (aliases: p1, p2, p3, p4)')
    }
  })

  it('rejects two different types or priorities in one marker', () => {
    expect(resolveCreateMarker('bug/feature')).toMatchObject({ ok: false, rejection: { reason: 'conflict' } })
    expect(resolveCreateMarker('high/low')).toMatchObject({ ok: false, rejection: { reason: 'conflict' } })
    expect(resolveCreateMarker('bug/Bug Fix')).toEqual({ ok: true, marker: { type: 'Bug Fix' } })
  })
})

describe('marker shape and token lookup', () => {
  it('treats a slash token as a marker only when spaced parts are canonical values', () => {
    expect(isCreateMarkerShape('Technical Debt/medium')).toBe(true)
    expect(isCreateMarkerShape('chore/low')).toBe(true)
    expect(isCreateMarkerShape('Typo Debt/medium')).toBe(false)
    expect(isCreateMarkerShape('24/7 service')).toBe(false)
    expect(isCreateMarkerShape('bug')).toBe(false)
  })

  it('ignores inherited object properties', () => {
    expect(lookupCreateEnumToken('__proto__')).toBeUndefined()
    expect(lookupCreateEnumToken('toString')).toBeUndefined()
    expect(lookupCreateEnumToken('P2')).toEqual({ kind: 'priority', value: 'High' })
  })
})
