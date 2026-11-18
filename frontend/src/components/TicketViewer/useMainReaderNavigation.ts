import type { MainPaneHistoryApi, MainPaneLocation } from './useMainPaneHistory'
import { useCallback, useEffect } from 'react'
import { readerTargetFromFile, readerTargetHref } from './readerTargets'

type RestoreMainViewport = (top: number, target: MainPaneLocation) => void

/** Observe committed URLs early; content readiness is the viewport's concern. */
export function useReaderRouteVisits(active: boolean, target: MainPaneLocation | null, history: MainPaneHistoryApi, readCapturedScroll: () => number, restore: RestoreMainViewport) {
  useEffect(() => {
    if (!active || !target)
      return
    const outcome = history.commit(target, readCapturedScroll())
    if (outcome === 'completed') {
      restore(history.currentEntry()?.scroll ?? 0, target)
    }
    else if (outcome === 'absorbed') {
      const applying = history.applying()
      if (applying && Boolean(applying.docPath) !== Boolean(target.docPath))
        history.abandon()
    }
  }, [active, target, history, readCapturedScroll, restore])
}

interface MainReaderNavigationOptions {
  projectCode?: string
  ticketsPath?: string
  history: MainPaneHistoryApi
  readScroll: () => number
  restore: RestoreMainViewport
  navigate: (href: string) => void
  activateMain: () => void
}

/** Commands compose existing owners; they never maintain another visit model. */
export function useMainReaderNavigation({ projectCode, ticketsPath, history, readScroll, restore, navigate, activateMain }: MainReaderNavigationOptions) {
  const step = useCallback((direction: 'back' | 'forward') => {
    history.saveScroll(readScroll())
    const target = history[direction]()
    if (!target)
      return
    if (target.docPath)
      restore(target.scroll, target)
    navigate(readerTargetHref(target))
  }, [history, readScroll, restore, navigate])

  const back = useCallback(() => step('back'), [step])
  const forward = useCallback(() => step('forward'), [step])
  const openDocument = useCallback((sourcePath: string) => {
    activateMain()
    if (!projectCode)
      return
    history.saveScroll(readScroll())
    navigate(readerTargetHref(readerTargetFromFile(projectCode, sourcePath, ticketsPath)))
  }, [projectCode, ticketsPath, history, readScroll, navigate, activateMain])

  const promote = useCallback((sourcePath: string, top: number, sourceProject: string) => {
    const target = readerTargetFromFile(sourceProject, sourcePath, ticketsPath)
    restore(top, target)
    navigate(readerTargetHref(target))
  }, [ticketsPath, restore, navigate])

  return { back, forward, openDocument, promote }
}
