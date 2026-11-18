import type { useReaderNavigatorController } from './readerNavigatorContext'
import { useCallback, useEffect, useRef, useState } from 'react'
import { getReaderDetailsExpanded, setReaderDetailsExpanded } from '../../config/readerPreferences'

interface ReaderChromeOptions {
  readerBody: HTMLDivElement | null
  navigator: ReturnType<typeof useReaderNavigatorController>
  isOpen: boolean
  docModeActive: boolean
  settingsOpen: boolean
  isTraceGraphOpen: boolean
  paneVisible: boolean
  hasSidePaneSession: boolean
  sidePaneTitle: string
  hideSidePane: () => void
  discardSidePane: () => void
}

/** Existing dismissal/focus priority; no route, history or Settings state. */
export function useReaderChrome({ readerBody, navigator, isOpen, docModeActive, settingsOpen, isTraceGraphOpen, paneVisible, hasSidePaneSession, sidePaneTitle, hideSidePane, discardSidePane }: ReaderChromeOptions) {
  const [detailsExpanded, setDetailsExpanded] = useState(() => getReaderDetailsExpanded())
  const [sidePaneAnnouncement, setSidePaneAnnouncement] = useState('')
  const sidePaneTitleRef = useRef('')
  const paneWasVisibleRef = useRef(false)
  const toggleDetails = useCallback(() => {
    setDetailsExpanded((previous) => {
      const next = !previous
      setReaderDetailsExpanded(next)
      return next
    })
  }, [])
  useEffect(() => {
    sidePaneTitleRef.current = sidePaneTitle
  }, [sidePaneTitle])
  const handlePaneDiscard = useCallback(() => {
    discardSidePane()
    setSidePaneAnnouncement('Reading session closed')
  }, [discardSidePane])
  const announcePromotion = useCallback(() => setSidePaneAnnouncement('Document promoted to main'), [])
  const setActiveNavigator = navigator.setActivePane
  useEffect(() => {
    const reader = readerBody?.closest<HTMLElement>('.ticket-detail-modal')
    if (!reader)
      return
    reader.inert = Boolean(navigator.activePane) || settingsOpen
    return () => {
      reader.inert = false
    }
  }, [readerBody, navigator.activePane, settingsOpen])
  useEffect(() => {
    if ((!isOpen && !docModeActive) || settingsOpen || isTraceGraphOpen)
      setActiveNavigator(null)
  }, [isOpen, docModeActive, settingsOpen, isTraceGraphOpen, setActiveNavigator])
  useEffect(() => {
    if (!paneVisible || navigator.activePane || settingsOpen || isTraceGraphOpen)
      return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape')
        hideSidePane()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [paneVisible, hideSidePane, navigator.activePane, settingsOpen, isTraceGraphOpen])

  useEffect(() => {
    if (!isOpen && !docModeActive && paneVisible)
      hideSidePane()
  }, [isOpen, docModeActive, paneVisible, hideSidePane])

  useEffect(() => {
    const was = paneWasVisibleRef.current
    paneWasVisibleRef.current = paneVisible
    if (paneVisible === was)
      return
    setSidePaneAnnouncement(paneVisible
      ? `Opening ${sidePaneTitleRef.current || 'document'} beside ticket`
      : `${sidePaneTitleRef.current || 'Document'} tucked — show it from the reading pill`)
    if (!paneVisible && hasSidePaneSession) {
      const frame = requestAnimationFrame(() => {
        document
          .querySelector<HTMLButtonElement>('[data-testid="ticket-side-pane-pill"]')
          ?.focus()
      })
      return () => cancelAnimationFrame(frame)
    }
  }, [paneVisible, hasSidePaneSession])

  return { detailsExpanded, toggleDetails, sidePaneAnnouncement, handlePaneDiscard, announcePromotion }
}
