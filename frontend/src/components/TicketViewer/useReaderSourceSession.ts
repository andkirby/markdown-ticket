import type { Ticket } from '../../types'
import type { PaneDoc } from './sidePaneDocs'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  clearProjectReferenceSession,
  loadProjectReferenceSession,
  saveProjectReferenceSession,
} from '../../config/sidePaneSessions'
import { normalizeTicketKey } from '../../utils/routing'
import { defaultFetchContent, parseDocument } from './sidePaneDocs'
import { useMainPaneHistory } from './useMainPaneHistory'
import { useSidePane } from './useSidePane'
import { useTicketRealtime } from './useTicketRealtime'

interface ReaderSourceSessionOptions {
  ticket: Ticket | null
  isOpen: boolean
  projectCode?: string
  projectId?: string
  routeTicketKey?: string
  readerDocPath?: string | null
}

/** Source acquisition and session lifetimes; the host applies navigation and scroll. */
export function useReaderSourceSession({ ticket, isOpen, projectCode, projectId, routeTicketKey, readerDocPath }: ReaderSourceSessionOptions) {
  const sourceTicket = routeTicketKey && ticket?.code !== normalizeTicketKey(routeTicketKey) ? null : ticket
  const { currentTicket, ticketLoadError, refreshTicket } = useTicketRealtime(sourceTicket, isOpen, projectCode, projectId)

  // A same-project main transition keeps the independent reference mounted.
  // A project transition waits for its own qualified main source.
  const referenceProjectRef = useRef(projectCode)
  if (currentTicket || readerDocPath)
    referenceProjectRef.current = projectCode
  const referenceSourceReady = Boolean(currentTicket || readerDocPath || (projectCode && referenceProjectRef.current === projectCode))

  const docModeActive = Boolean(readerDocPath)
  const [docContent, setDocContent] = useState<PaneDoc | null>(null)
  const [docLoading, setDocLoading] = useState(false)
  const sessionProjectId = projectCode ?? ''
  const sidePane = useSidePane(sessionProjectId)
  const { state, hasSession, restore, discard } = sidePane

  // Hydration stays tied to ticket-viewer opening. Fresh repository reader
  // entries do not attach a stored reference merely because doc mode is active.
  useEffect(() => {
    if (!isOpen || !sessionProjectId || hasSession)
      return
    const record = loadProjectReferenceSession(sessionProjectId)
    if (record)
      restore(record)
  }, [isOpen, sessionProjectId, hasSession, restore])

  useEffect(() => {
    if (!hasSession || !sessionProjectId)
      return
    saveProjectReferenceSession(sessionProjectId, {
      hist: state.hist,
      hi: state.hi,
      scrolls: state.scrolls,
      titles: state.titles,
      updatedAt: Date.now(),
    })
  }, [hasSession, sessionProjectId, state])

  const discardReference = useCallback(() => {
    clearProjectReferenceSession(sessionProjectId)
    discard()
  }, [discard, sessionProjectId])

  // Reuse the reference adapter/parser; each load is cancelled on source change.
  useEffect(() => {
    if (!docModeActive || !readerDocPath || !projectCode) {
      setDocContent(null)
      setDocLoading(false)
      return
    }
    let cancelled = false
    setDocLoading(true)
    defaultFetchContent(projectCode, readerDocPath)
      .then((markdown) => {
        if (cancelled)
          return
        setDocContent(parseDocument(readerDocPath, markdown))
        setDocLoading(false)
      })
      .catch(() => {
        if (cancelled)
          return
        setDocContent(null)
        setDocLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [docModeActive, readerDocPath, projectCode])

  const readerActive = Boolean(isOpen || docModeActive || routeTicketKey)
  const mainHistory = useMainPaneHistory(readerActive)

  return {
    currentTicket,
    ticketLoadError,
    refreshTicket,
    referenceSourceReady,
    docModeActive,
    docContent,
    docLoading,
    sessionProjectId,
    sidePane: { ...sidePane, discard: discardReference },
    readerActive,
    mainHistory,
  }
}
