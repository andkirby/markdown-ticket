import type {
  DefaultView,
  MarkdownDensity,
} from '../../config/settingsPreferences'
import type { TicketCardBadgeId } from '../../config/ticketCardBadges'
import type { SelectorBrowserPreferences } from '../ProjectSelector/selectorPreferences'
import { useState } from 'react'
import {
  getDefaultView,
  getMarkdownDensity,
  getPinRailEnabled,
  setDefaultViewPreference,
  setMarkdownDensityPreference,
  setPinRailEnabledPreference,
} from '../../config/settingsPreferences'
import {
  getVisibleTicketCardBadges,
  setVisibleTicketCardBadges,
} from '../../config/ticketCardBadges'
import { useTheme } from '../../hooks/useTheme'
import {
  getEventHistoryForceHidden,
  setEventHistoryForceHidden,
} from '../DevTools/useEventHistoryState'
import {
  loadLocalPreferences,
  writeLocalPreferences,
} from '../ProjectSelector/selectorBrowserPreferences'
import { SELECTOR_PREFS_SYNC_EVENT } from '../ProjectSelector/selectorEvents'

export function useBrowserPreferences() {
  const theme = useTheme()
  const [defaultView, setDefaultView] = useState(getDefaultView)
  const [markdownDensity, setMarkdownDensity] = useState(getMarkdownDensity)
  const [pinRail, setPinRail] = useState(getPinRailEnabled)
  const [badges, setBadges] = useState(getVisibleTicketCardBadges)
  const [eventHistory, setEventHistory] = useState(
    () => !getEventHistoryForceHidden(),
  )
  const [accents, setAccents] = useState(loadLocalPreferences)
  const [error, setError] = useState<string | null>(null)
  function accentPreference(change: Partial<SelectorBrowserPreferences>) {
    try {
      const next = { ...loadLocalPreferences(), ...change }
      writeLocalPreferences(next)
      setAccents(next)
      setError(null)
      window.dispatchEvent(new CustomEvent(SELECTOR_PREFS_SYNC_EVENT))
    }
    catch {
      setError('Could not save this browser preference. Try again.')
    }
  }
  return {
    summary: (key: string) =>
      (
        ({
          defaultView,
          theme: theme.themeMode,
          markdownDensity,
          pinRail: pinRail ? 'On' : 'Off',
          eventHistory: eventHistory ? 'On' : 'Off',
          badges: `${badges.length} badges`,
          accentRendering: accents.accentStyle ?? 'Gradient',
        }) as Record<string, string>
      )[key] ?? 'Available',
    ...theme,
    defaultView,
    markdownDensity,
    pinRail,
    badges,
    eventHistory,
    accents,
    error,
    accentPreference,
    changeDefaultView: (value: DefaultView) => {
      setDefaultViewPreference(value)
      setDefaultView(value)
    },
    changeMarkdownDensity: (value: MarkdownDensity) => {
      setMarkdownDensityPreference(value)
      setMarkdownDensity(value)
    },
    changePinRail: (value: boolean) => {
      setPinRailEnabledPreference(value)
      setPinRail(value)
    },
    changeEventHistory: (value: boolean) => {
      setEventHistoryForceHidden(!value)
      setEventHistory(value)
    },
    changeBadge: (id: TicketCardBadgeId, checked: boolean) => {
      if (!checked && badges.length === 1 && badges.includes(id))
        return
      setBadges(
        setVisibleTicketCardBadges(
          checked ? [...badges, id] : badges.filter(value => value !== id),
        ),
      )
    },
  }
}
