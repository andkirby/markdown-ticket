import { useCallback, useEffect, useRef, useState } from 'react'
import { ROOT_DOCUMENT_PATH } from './subdocumentPath'

/**
 * MDT-248 UAT r12 (TASK-12a) — main pane visit history.
 *
 * BR-1.14: Back/Forward restore the main pane's visited ticket/document
 * location and scroll position independently of the reference pane. These
 * controls represent visit history, not board ordering. The history lives
 * for ONE viewer-open (BR-1.14 lifetime contract): a fresh reader entry has
 * a single location and disabled Back; closing the viewer clears it.
 *
 * Model only — the host is the applier: it renders the committed location
 * (route + selectPath) and restores the entry's scroll once content paints.
 * All main changes still flow through the navigation authority
 * (useTicketDocumentNavigation.selectPath / route navigation); this hook
 * never applies anything itself.
 */

export interface MainPaneLocation {
  projectCode: string
  /** Owning ticket key — null in document mode (repository doc as main). */
  ticketCode: string | null
  /** Ticket mode: ROOT_DOCUMENT_PATH or apiPath form. */
  path: string
  /** Document mode: the owning project's canonical relative doc path. */
  docPath?: string
  scroll: number
}

export interface MainPaneHistoryApi {
  hist: MainPaneLocation[]
  hi: number
  canBack: boolean
  canFwd: boolean
  /** Target of an in-flight restore, if any (host consumes it when ready). */
  applying: () => MainPaneLocation | null
  /** Drop an in-flight restore the user abandoned (browser Back out of it). */
  abandon: () => void
  currentEntry: () => MainPaneLocation | null
  /**
   * Seed-or-commit a displayed location. Returns 'completed' when this
   * commit finished an in-flight restore (host then restores scroll). The
   * current scroll is saved into the outgoing entry before any push.
   */
  commit: (loc: MainPaneLocation, currentScroll: number) => 'completed' | 'absorbed' | 'pushed' | 'seeded'
  /** Save the current scroll into the current entry (call before navigating). */
  saveScroll: (scroll: number) => void
  back: () => MainPaneLocation | null
  forward: () => MainPaneLocation | null
}

export function useMainPaneHistory(active = true): MainPaneHistoryApi {
  const [hist, setHist] = useState<MainPaneLocation[]>([])
  const [hi, setHi] = useState(-1)
  const histRef = useRef<MainPaneLocation[]>([])
  const hiRef = useRef(-1)
  const applyingRef = useRef<MainPaneLocation | null>(null)

  useEffect(() => {
    if (active)
      return
    histRef.current = []
    hiRef.current = -1
    applyingRef.current = null
    setHist([])
    setHi(-1)
  }, [active])

  const commit = useCallback((loc: MainPaneLocation, currentScroll: number): 'completed' | 'absorbed' | 'pushed' | 'seeded' => {
    const applying = applyingRef.current
    if (applying) {
      if (applying.projectCode === loc.projectCode && applying.ticketCode === loc.ticketCode && applying.path === loc.path && applying.docPath === loc.docPath) {
        applyingRef.current = null
        return 'completed'
      }
      // Intermediate location while a restore is in flight (e.g. the route
      // change lands on the ticket root before selectPath applies).
      return 'absorbed'
    }
    const current = histRef.current[hiRef.current]
    if (current) {
      if (current.projectCode === loc.projectCode && current.ticketCode === loc.ticketCode && current.path === loc.path && current.docPath === loc.docPath) {
        return 'absorbed'
      }
      // Save only the outgoing visit. A duplicate render may still contain
      // its predecessor's DOM/offset while the new destination is loading.
      current.scroll = currentScroll
    }
    if (hiRef.current < 0) {
      histRef.current = [loc]
      hiRef.current = 0
      setHist(histRef.current)
      setHi(0)
      return 'seeded'
    }
    histRef.current = [...histRef.current.slice(0, hiRef.current + 1), loc]
    hiRef.current = histRef.current.length - 1
    setHist(histRef.current)
    setHi(hiRef.current)
    return 'pushed'
  }, [])

  const saveScroll = useCallback((scroll: number) => {
    const entry = histRef.current[hiRef.current]
    if (entry) {
      entry.scroll = scroll
    }
  }, [])

  const step = useCallback((delta: -1 | 1): MainPaneLocation | null => {
    const next = hiRef.current + delta
    if (next < 0 || next >= histRef.current.length) {
      return null
    }
    hiRef.current = next
    setHi(next)
    applyingRef.current = histRef.current[next]
    return histRef.current[next]
  }, [])

  const back = useCallback(() => step(-1), [step])
  const forward = useCallback(() => step(1), [step])

  return {
    hist,
    hi,
    canBack: hi > 0,
    canFwd: hi >= 0 && hi < hist.length - 1,
    applying: () => applyingRef.current,
    abandon: () => {
      applyingRef.current = null
    },
    currentEntry: () => histRef.current[hiRef.current] ?? null,
    commit,
    saveScroll,
    back,
    forward,
  }
}

/** Convenience: the location shape for a displayed ticket main document. */
export function mainLocationOf(projectCode: string, ticketCode: string, path: string): MainPaneLocation {
  return { projectCode, ticketCode, path: path || ROOT_DOCUMENT_PATH, scroll: 0 }
}

/** Convenience: the location shape for a promoted repository main document. */
export function docLocationOf(projectCode: string, docPath: string): MainPaneLocation {
  return { projectCode, ticketCode: null, path: ROOT_DOCUMENT_PATH, docPath, scroll: 0 }
}
