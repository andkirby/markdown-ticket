import type { SelectorState } from './types'
import { isValidAccentHex, normalizeAccentHex } from '../../utils/accentColors'

export function validateSelectorState(raw: Record<string, unknown>): Record<string, SelectorState> {
  const validated: Record<string, SelectorState> = {}

  for (const [projectKey, entry] of Object.entries(raw)) {
    if (typeof entry !== 'object' || entry === null) {
      continue
    }

    const stateEntry = entry as Record<string, unknown>

    let favorite = false
    if (typeof stateEntry.favorite === 'boolean') {
      favorite = stateEntry.favorite
    }

    let lastUsedAt: string | null = null
    if (typeof stateEntry.lastUsedAt === 'string') {
      const date = new Date(stateEntry.lastUsedAt)
      if (!Number.isNaN(date.getTime())) {
        lastUsedAt = stateEntry.lastUsedAt
      }
    }

    let count = 0
    if (typeof stateEntry.count === 'number' && Number.isInteger(stateEntry.count)) {
      count = Math.max(0, stateEntry.count)
    }

    const validatedEntry: SelectorState = {
      favorite,
      lastUsedAt,
      count,
    }

    if (typeof stateEntry.accent === 'string' && isValidAccentHex(stateEntry.accent)) {
      validatedEntry.accent = normalizeAccentHex(stateEntry.accent)
    }

    validated[projectKey] = validatedEntry
  }

  return validated
}

export function createDefaultSelectorStateEntry(): SelectorState {
  return {
    favorite: false,
    lastUsedAt: null,
    count: 0,
  }
}
