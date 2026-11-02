import { useCallback, useRef, useState } from 'react'

/**
 * MDT-248 — the side reading pane's session state machine.
 *
 * UAT r12: live sessions are partitioned BY PROJECT. The hook keeps one
 * session per project id for the viewer lifetime; the ACTIVE project's
 * session is exposed. A project change swaps in that project's own session
 * (empty when it never had one) — no other project's paths, titles or
 * history can load as destination data (BR-1.19/C8). Persistence is
 * project-keyed (config/sidePaneSessions.ts); restore() hydrates the ACTIVE
 * project's session hidden — the pill is the reveal affordance.
 *
 * Within a session: a browser-tab history of project-relative document
 * paths, a per-entry scroll map, last-known titles (for the pill and the
 * history menu without refetching), and a visible flag. States: closed (no
 * session) / open (visible) / hidden (session kept, pill showing). Esc never
 * discards; only `discard()` does, and it discards only the active project.
 */
export interface SidePaneSession {
  hist: string[]
  hi: number
  scrolls: Record<string, number>
  titles: Record<string, string>
  visible: boolean
}

/** Persistable session slice — everything except live visibility. */
export interface SidePaneSessionSnapshot {
  hist: string[]
  hi: number
  scrolls: Record<string, number>
  titles: Record<string, string>
}

const EMPTY_SESSION: SidePaneSession = { hist: [], hi: -1, scrolls: {}, titles: {}, visible: false }

export function useSidePane(activeProjectId: string) {
  const [sessions, setSessions] = useState<Record<string, SidePaneSession>>({})
  // LIVE scroll positions (updated per scroll event, no re-render) — the
  // restore-on-rebuild path reads these so a background refresh can never
  // snap the reader back to a stale position (C2).
  const scrollsLiveRef = useRef<Record<string, number>>({})

  const session = (activeProjectId && sessions[activeProjectId]) || EMPTY_SESSION

  const currentPath = session.hi >= 0 ? session.hist[session.hi] ?? null : null
  const hasSession = session.hi >= 0
  const paneVisible = session.visible && hasSession
  const canBack = session.hi > 0
  const canFwd = session.hi >= 0 && session.hi < session.hist.length - 1

  /** Every mutation targets the ACTIVE project's session only. */
  const updateActive = useCallback((mutate: (s: SidePaneSession) => SidePaneSession) => {
    setSessions((prev) => {
      const current = prev[activeProjectId] ?? EMPTY_SESSION
      const next = mutate(current)
      if (next === current)
        return prev
      return { ...prev, [activeProjectId]: next }
    })
  }, [activeProjectId])

  /**
   * Reveal the pane on `filePath`, pushing onto the history (browser-tab
   *  model: consecutive duplicates are not pushed, a new visit truncates the
   *  forward stack). Called from any state — closed, hidden, or open.
   */
  const openDocument = useCallback((filePath: string) => {
    updateActive((s) => {
      const current = s.hi >= 0 ? s.hist[s.hi] : undefined
      if (current === filePath) {
        return { ...s, visible: true }
      }
      const hist = [...s.hist.slice(0, s.hi + 1), filePath]
      // forward-stack truncation drops entries; their live scrolls go too
      for (const dropped of s.hist.slice(hist.length)) {
        delete scrollsLiveRef.current[dropped]
      }
      return { ...s, hist, hi: hist.length - 1, visible: true }
    })
  }, [updateActive])

  /**
   * Persist the pane's current scroll offset for its current entry. Called
   *  by the pane at navigation boundaries, never per scroll event.
   */
  const captureScroll = useCallback((top: number) => {
    updateActive((s) => {
      const path = s.hi >= 0 ? s.hist[s.hi] : undefined
      if (!path)
        return s
      scrollsLiveRef.current[path] = top
      return { ...s, scrolls: { ...s.scrolls, [path]: top } }
    })
  }, [updateActive])

  /** Per-scroll-event live position — ref write only (no re-render). */
  const recordLiveScroll = useCallback((path: string, top: number) => {
    if (path) {
      scrollsLiveRef.current[path] = top
    }
  }, [])

  /** Live scroll map (restore-on-rebuild reads the live positions). */
  const getScrolls = useCallback(() => scrollsLiveRef.current, [])

  /** Remember a document's parsed title (pill + history menu without refetch). */
  const recordTitle = useCallback((path: string, title: string) => {
    updateActive((s) => {
      if (!path || s.titles[path] === title)
        return s
      return { ...s, titles: { ...s.titles, [path]: title } }
    })
  }, [updateActive])

  const back = useCallback(() => {
    updateActive(s => (s.hi > 0 ? { ...s, hi: s.hi - 1 } : s))
  }, [updateActive])

  const fwd = useCallback(() => {
    updateActive(s => (s.hi < s.hist.length - 1 ? { ...s, hi: s.hi + 1 } : s))
  }, [updateActive])

  /** Jump to a history index (history-menu navigation); the stack is kept intact. */
  const jumpTo = useCallback((index: number) => {
    updateActive((s) => {
      if (index < 0 || index > s.hist.length - 1 || index === s.hi)
        return s
      return { ...s, hi: index }
    })
  }, [updateActive])

  const hide = useCallback(() => {
    updateActive(s => ({ ...s, visible: false }))
  }, [updateActive])

  const reveal = useCallback(() => {
    updateActive(s => ({ ...s, visible: true }))
  }, [updateActive])

  /** Hydrate the ACTIVE project's session from a persisted snapshot, hidden. */
  const restore = useCallback((snapshot: SidePaneSessionSnapshot) => {
    scrollsLiveRef.current = { ...snapshot.scrolls }
    updateActive(() => ({
      hist: snapshot.hist,
      hi: snapshot.hi,
      scrolls: snapshot.scrolls,
      titles: snapshot.titles,
      visible: false,
    }))
  }, [updateActive])

  /** Drop the ACTIVE project's session entirely (other projects untouched). */
  const discard = useCallback(() => {
    scrollsLiveRef.current = {}
    setSessions((prev) => {
      if (!(activeProjectId in prev))
        return prev
      const { [activeProjectId]: _dropped, ...rest } = prev
      return rest
    })
  }, [activeProjectId])

  return {
    state: session,
    currentPath,
    hasSession,
    paneVisible,
    canBack,
    canFwd,
    openDocument,
    captureScroll,
    recordLiveScroll,
    getScrolls,
    recordTitle,
    back,
    fwd,
    jumpTo,
    hide,
    reveal,
    restore,
    discard,
  }
}

export type SidePaneApi = ReturnType<typeof useSidePane>
