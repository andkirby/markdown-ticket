import type { SelectorPreferences } from './types'

export const DEFAULT_PREFERENCES: SelectorPreferences = {
  visibleCount: 7,
  compactInactive: true,
  accentEnabled: true,
  autocolor: false,
  accentStyle: 'plate',
}

export type SelectorBrowserPreferences = Partial<Pick<SelectorPreferences, 'accentEnabled' | 'autocolor' | 'accentStyle'>>

/** One backend/default/browser precedence rule for initial load and refresh. */
export function resolveSelectorPreferences(raw: Record<string, unknown>, localOverrides: SelectorBrowserPreferences): SelectorPreferences {
  return { ...validatePreferences(raw), ...localOverrides }
}

export function resolveBrowserPreferences(raw: Record<string, unknown>): SelectorBrowserPreferences {
  const result: SelectorBrowserPreferences = {}
  if (typeof raw.accentEnabled === 'boolean')
    result.accentEnabled = raw.accentEnabled
  const migratedStyle = migrateAccentStyle(raw)
  if (migratedStyle)
    result.accentStyle = migratedStyle
  if (typeof raw.autocolor === 'boolean')
    result.autocolor = raw.autocolor
  return result
}

function migrateAccentStyle(raw: Record<string, unknown>): SelectorPreferences['accentStyle'] | undefined {
  if (typeof raw.accentStyle === 'string' && ['gradient', 'flat', 'plate'].includes(raw.accentStyle)) {
    return raw.accentStyle as 'gradient' | 'flat' | 'plate'
  }
  if (typeof raw.accentGradients === 'boolean') {
    return raw.accentGradients ? 'gradient' : 'flat'
  }
  return undefined
}

function validatePreferences(raw: Record<string, unknown>): SelectorPreferences {
  let visibleCount = DEFAULT_PREFERENCES.visibleCount
  const rawVisibleCount = raw.visibleCount
  if (typeof rawVisibleCount === 'number' && Number.isInteger(rawVisibleCount) && rawVisibleCount > 0) {
    visibleCount = rawVisibleCount
  }

  let compactInactive = DEFAULT_PREFERENCES.compactInactive
  if (typeof raw.compactInactive === 'boolean') {
    compactInactive = raw.compactInactive
  }

  let accentEnabled = DEFAULT_PREFERENCES.accentEnabled
  if (typeof raw.accentEnabled === 'boolean') {
    accentEnabled = raw.accentEnabled
  }

  const accentStyle = migrateAccentStyle(raw) ?? DEFAULT_PREFERENCES.accentStyle

  let autocolor = DEFAULT_PREFERENCES.autocolor
  if (typeof raw.autocolor === 'boolean') {
    autocolor = raw.autocolor
  }

  return {
    visibleCount,
    compactInactive,
    accentEnabled,
    accentStyle,
    autocolor,
  }
}
