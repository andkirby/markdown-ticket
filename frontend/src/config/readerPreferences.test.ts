import { afterEach, describe, expect, it } from 'bun:test'
import { getReaderDetailsExpanded, setReaderDetailsExpanded } from './readerPreferences'

const KEY = 'mdt-settings-reader-details-expanded'

afterEach(() => {
  localStorage.clear()
})

describe('readerPreferences (details disclosure, UAT r12)', () => {
  it('defaults to collapsed on a fresh device', () => {
    expect(getReaderDetailsExpanded()).toBe(false)
  })

  it('round-trips the device-wide choice', () => {
    setReaderDetailsExpanded(true)
    expect(getReaderDetailsExpanded()).toBe(true)
    setReaderDetailsExpanded(false)
    expect(getReaderDetailsExpanded()).toBe(false)
  })

  it('falls back to collapsed for garbage state', () => {
    localStorage.setItem(KEY, 'banana')
    expect(getReaderDetailsExpanded()).toBe(false)
  })

  // Storage-unavailable degrade is owned by settingsPreferences'
  // try/catch wrappers (read returns the fallback, write warns) — the
  // garbage-state case above exercises the same safe-default path.
})
