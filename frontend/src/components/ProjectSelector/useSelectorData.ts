/**
 * Selector state and I/O lifetime (MDT-129, MDT-285).
 * Policy, browser storage and event contracts are consumed from colocated owners.
 */
import type { SelectorData, SelectorPreferences, SelectorState } from './types'
import { useCallback, useEffect, useRef, useState } from 'react'
import { authFetch } from '../../auth/authFetch'
import { isValidAccentHex, normalizeAccentHex } from '../../utils/accentColors'
import { loadLocalPreferences, writeLocalPreferences } from './selectorBrowserPreferences'
import { broadcastSelectorState, SELECTOR_PREFS_SYNC_EVENT, SELECTOR_STATE_SYNC_EVENT } from './selectorEvents'
import { DEFAULT_PREFERENCES, resolveSelectorPreferences } from './selectorPreferences'
import { createDefaultSelectorStateEntry, validateSelectorState } from './selectorState'

interface UseSelectorDataOptions {
  loadOwnerState?: boolean
}

interface SelectorConfigData {
  preferences?: Record<string, unknown>
  selectorState?: Record<string, unknown>
}

async function fetchSelectorConfig(): Promise<SelectorConfigData> {
  const response = await authFetch('/api/config/selector')
  if (!response.ok)
    throw new Error(`HTTP ${response.status}: ${response.statusText}`)
  return response.json()
}

/** One writable snapshot per existing hook instance; no additional store/cache. */
export function useSelectorData(options: UseSelectorDataOptions = {}): SelectorData {
  const { loadOwnerState = true } = options
  const [preferences, setPreferences] = useState<SelectorPreferences>(DEFAULT_PREFERENCES)
  const [selectorState, setSelectorState] = useState<Record<string, SelectorState>>({})
  const [error, setError] = useState<string | undefined>()
  const [loaded, setLoaded] = useState(false)
  const persistenceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!loadOwnerState) {
      setPreferences(DEFAULT_PREFERENCES)
      setSelectorState({})
      setError(undefined)
      setLoaded(true)
      return
    }

    let active = true
    const handleSelectorStateSync = (event: Event) => {
      const { detail } = event as CustomEvent<Record<string, SelectorState>>
      if (detail)
        setSelectorState(detail)
    }

    const handlePrefsSync = async () => {
      try {
        const data = await fetchSelectorConfig()
        if (!active)
          return
        setPreferences(resolveSelectorPreferences(data.preferences || {}, loadLocalPreferences()))
        return
      }
      catch { /* Refresh retains the last good backend values on transport failure. */ }
      if (active)
        setPreferences(previous => ({ ...previous, ...loadLocalPreferences() }))
    }

    const loadData = async () => {
      try {
        const data = await fetchSelectorConfig()
        if (!active)
          return
        const validatedState = validateSelectorState(data.selectorState || {})
        const merged = resolveSelectorPreferences(data.preferences || {}, loadLocalPreferences())
        setPreferences(merged)
        setSelectorState(validatedState)
        setLoaded(true)
        setError(undefined)
      }
      catch (err) {
        if (!active)
          return
        console.error('Failed to load selector data:', err)
        setError(err instanceof Error ? err.message : 'Unknown error')
        setPreferences(DEFAULT_PREFERENCES)
        setSelectorState({})
        setLoaded(true)
      }
    }

    // Register listeners before initial acquisition, retaining the existing order.
    if (typeof window !== 'undefined') {
      window.addEventListener(SELECTOR_STATE_SYNC_EVENT, handleSelectorStateSync)
      window.addEventListener(SELECTOR_PREFS_SYNC_EVENT, handlePrefsSync)
    }
    void loadData()
    return () => {
      active = false
      if (persistenceTimerRef.current !== null)
        clearTimeout(persistenceTimerRef.current)
      if (typeof window !== 'undefined') {
        window.removeEventListener(SELECTOR_STATE_SYNC_EVENT, handleSelectorStateSync)
        window.removeEventListener(SELECTOR_PREFS_SYNC_EVENT, handlePrefsSync)
      }
    }
  }, [loadOwnerState])

  const persistState = useCallback((state: Record<string, SelectorState>) => {
    if (!loadOwnerState)
      return
    if (persistenceTimerRef.current !== null)
      clearTimeout(persistenceTimerRef.current)
    persistenceTimerRef.current = setTimeout(async () => {
      try {
        await authFetch('/api/config/selector', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(state),
        })
      }
      catch (err) {
        console.error('Failed to persist selector state:', err)
      }
    }, 300)
  }, [loadOwnerState])

  const updateProjectState = useCallback((projectKey: string, update: (entry: SelectorState) => SelectorState) => {
    setSelectorState((previous) => {
      const next = { ...previous, [projectKey]: update(previous[projectKey] || createDefaultSelectorStateEntry()) }
      persistState(next)
      broadcastSelectorState(next)
      return next
    })
  }, [persistState])

  const trackProjectUsage = useCallback((projectKey: string) => {
    updateProjectState(projectKey, entry => ({
      ...entry,
      lastUsedAt: new Date().toISOString(),
      count: entry.count + 1,
    }))
  }, [updateProjectState])

  const toggleFavorite = useCallback((projectKey: string) => {
    updateProjectState(projectKey, entry => ({ ...entry, favorite: !entry.favorite }))
  }, [updateProjectState])

  const setAccent = useCallback((projectKey: string, accent: string) => {
    if (!loadOwnerState || !isValidAccentHex(accent))
      return
    updateProjectState(projectKey, entry => ({ ...entry, accent: normalizeAccentHex(accent) }))
  }, [loadOwnerState, updateProjectState])

  const clearAccent = useCallback((projectKey: string) => {
    if (!loadOwnerState)
      return
    updateProjectState(projectKey, (entry) => {
      const { accent: _, ...withoutAccent } = entry
      return withoutAccent
    })
  }, [loadOwnerState, updateProjectState])

  const persistPreferences = useCallback((prefs: SelectorPreferences) => {
    try {
      writeLocalPreferences(prefs)
    }
    catch {
      console.warn('Failed to persist selector preferences')
    }
  }, [])

  const setAccentEnabled = useCallback((enabled: boolean) => {
    setPreferences((previous) => {
      const next = { ...previous, accentEnabled: enabled }
      persistPreferences(next)
      return next
    })
  }, [persistPreferences])

  const setAccentStyle = useCallback((style: SelectorPreferences['accentStyle']) => {
    setPreferences((previous) => {
      const next = { ...previous, accentStyle: style }
      persistPreferences(next)
      return next
    })
  }, [persistPreferences])

  const setAutocolor = useCallback((enabled: boolean) => {
    setPreferences((previous) => {
      const next = { ...previous, autocolor: enabled }
      persistPreferences(next)
      return next
    })
  }, [persistPreferences])

  return {
    preferences,
    selectorState,
    trackProjectUsage,
    toggleFavorite,
    setAccent,
    clearAccent,
    setAccentEnabled,
    setAccentStyle,
    setAutocolor,
    error,
    loaded,
  }
}
