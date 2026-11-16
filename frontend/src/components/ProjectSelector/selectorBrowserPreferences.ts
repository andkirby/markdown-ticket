import type { SelectorBrowserPreferences } from './selectorPreferences'
import type { SelectorPreferences } from './types'
import { resolveBrowserPreferences } from './selectorPreferences'

const STORAGE_KEY = 'mdt-selector-preferences'

export function loadLocalPreferences(): SelectorBrowserPreferences {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored)
      return resolveBrowserPreferences(JSON.parse(stored) as Record<string, unknown>)
  }
  catch { /* Retain the existing tolerant read boundary. */ }
  return {}
}

/** Callers retain their existing write-error handling and payload shape. */
export function writeLocalPreferences(preferences: Partial<SelectorPreferences>) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences))
}
