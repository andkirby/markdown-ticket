import { afterEach, describe, expect, it } from 'bun:test'
import { loadLocalPreferences, writeLocalPreferences } from './selectorBrowserPreferences'
import { DEFAULT_PREFERENCES, resolveSelectorPreferences } from './selectorPreferences'
import { validateSelectorState } from './selectorState'

afterEach(() => localStorage.clear())

describe('selector preference policy', () => {
  it.each([0, -2, 1.5, '12', null])('defaults an invalid visible count %s without losing other backend fields', (visibleCount) => {
    const prefs = resolveSelectorPreferences({ visibleCount, compactInactive: false }, {})
    expect(prefs.visibleCount).toBe(7)
    expect(prefs.compactInactive).toBe(false)
  })

  it.each([
    [{ accentGradients: true }, 'gradient'],
    [{ accentGradients: false }, 'flat'],
    [{ accentStyle: 'plate', accentGradients: true }, 'plate'],
    [{ accentStyle: 'invalid' }, 'plate'],
  ] as const)('migrates legacy accent settings %j', (raw, expected) => {
    expect(resolveSelectorPreferences(raw, {}).accentStyle).toBe(expected)
  })

  it('applies browser appearance overrides after backend validation', () => {
    expect(resolveSelectorPreferences(
      { visibleCount: 12, compactInactive: false, accentEnabled: true, autocolor: false },
      { accentEnabled: false, autocolor: true, accentStyle: 'flat' },
    )).toEqual({ visibleCount: 12, compactInactive: false, accentEnabled: false, autocolor: true, accentStyle: 'flat' })
    expect(resolveSelectorPreferences({}, {})).toEqual(DEFAULT_PREFERENCES)
  })

  it('retains only recognized, valid project state and normalizes accents', () => {
    expect(validateSelectorState({
      invalid: null,
      primitive: 'bad',
      MDT: { favorite: true, lastUsedAt: '2026-01-01', count: 4, accent: '#aBcDeF', unknown: 'discard' },
    })).toEqual({ MDT: { favorite: true, lastUsedAt: '2026-01-01', count: 4, accent: '#abcdef' } })
  })

  it('defaults malformed fields within object entries while preserving valid peers', () => {
    expect(validateSelectorState({
      MDT: { favorite: 'yes', lastUsedAt: 'invalid', count: -4, accent: 'red' },
      WEB: { favorite: false, lastUsedAt: null, count: 1.5 },
    })).toEqual({
      MDT: { favorite: false, lastUsedAt: null, count: 0 },
      WEB: { favorite: false, lastUsedAt: null, count: 0 },
    })
  })
})

describe('browser selector preference boundary', () => {
  it.each(['null', '[]', '{broken', '"text"'])('tolerates unusable stored JSON %s', (stored) => {
    localStorage.setItem('mdt-selector-preferences', stored)
    expect(loadLocalPreferences()).toEqual({})
  })

  it('never turns stored backend preference fields into browser overrides', () => {
    localStorage.setItem('mdt-selector-preferences', JSON.stringify({
      visibleCount: 99,
      compactInactive: false,
      accentEnabled: false,
      autocolor: true,
      accentGradients: false,
    }))
    expect(loadLocalPreferences()).toEqual({ accentEnabled: false, autocolor: true, accentStyle: 'flat' })
    expect(resolveSelectorPreferences({ visibleCount: 12 }, loadLocalPreferences()).visibleCount).toBe(12)
  })

  it('retains each caller’s exact persisted payload shape and existing key', () => {
    writeLocalPreferences(DEFAULT_PREFERENCES)
    expect(JSON.parse(localStorage.getItem('mdt-selector-preferences')!)).toEqual(DEFAULT_PREFERENCES)
    writeLocalPreferences({ accentEnabled: false })
    expect(JSON.parse(localStorage.getItem('mdt-selector-preferences')!)).toEqual({ accentEnabled: false })
  })
})
