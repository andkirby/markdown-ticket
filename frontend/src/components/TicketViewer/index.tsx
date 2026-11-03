import type { SubDocument } from '@mdt/shared/models/SubDocument'
import type { CSSProperties } from 'react'
import type { TypedEvent } from '../../services/eventBus'
import type { Ticket } from '../../types'
import type { PaneDoc } from './sidePaneDocs'
import type { PickerRow } from './ticketDocumentPickerRows'
import { AlertTriangle, Maximize2, Minimize2, Network } from 'lucide-react'
import * as React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import { DocumentFrontmatter } from '@/components/shared/DocumentFrontmatter'
import { DocumentMetadata } from '@/components/shared/DocumentMetadata'
import { getReaderDetailsExpanded, setReaderDetailsExpanded } from '../../config/readerPreferences'
import {
  getMarkdownDensity,
  getMarkdownDensityClass,
  MARKDOWN_DENSITY_CHANGE_EVENT,
  MARKDOWN_DENSITY_KEY,
} from '../../config/settingsPreferences'
import { clearStoredSplitPercent, getStoredSplitPercent, storeSplitPercent } from '../../config/sidePaneLayout'
import {
  clearProjectReferenceSession,
  loadProjectReferenceSession,
  saveProjectReferenceSession,
} from '../../config/sidePaneSessions'
import { useDocumentFileTimestamps } from '../../hooks/useDocumentFileTimestamps'
import { formatTicketPageTitle, PageTitlePriority, usePageTitle } from '../../hooks/usePageTitle'
import { cn } from '../../lib/utils'
import { buildDocumentPath, buildReaderPath, buildTicketPath, buildTicketSubDocPath, isTraceGraphHash, TRACE_GRAPH_HASH_FRAGMENT } from '../../routes'
import { dataLayer } from '../../services/dataLayer'
import { useEventBus } from '../../services/eventBus'
import { extractDocumentFrontmatter } from '../../utils/documentFrontmatter'
import { apiPathToUrlPath, extractSubDocPath, filePathToApiPath, urlPathToApiPath } from '../../utils/subdocPathValidation'
import { isEpicTicket } from '../../utils/ticketLevels'
import { processContentForDisplay } from '../../utils/titleExtraction'
import HtmlSandboxViewer from '../DocumentsView/HtmlSandboxViewer'
import MarkdownContent from '../MarkdownContent'
import { DocumentDeliveryContext } from '../SmartLink/documentDelivery'
import { Modal, ModalBody, ModalCloseButton } from '../ui/Modal'
import { CompactTicketHeader } from './CompactTicketHeader'
import { EpicBoardAction } from './EpicBoardAction'
import { PaneErrorBoundary } from './PaneErrorBoundary'
import { ReaderDocumentOutline } from './ReaderDocumentOutline'
import { ReaderPaneSwitch } from './ReaderPaneSwitch'
import { ReaderPaneToolbar } from './ReaderPaneToolbar'
import { defaultFetchContent, humanizePaneTitle, parseDocument } from './sidePaneDocs'
import { SPLIT_COLUMN_MIN_WIDTH, SPLIT_DIVIDER_WIDTH } from './splitLayout'
import { ROOT_DOCUMENT_PATH, splitPathSegments } from './subdocumentPath'
import TicketDocumentPicker from './TicketDocumentPicker'
import { flattenPickerRows } from './ticketDocumentPickerRows'
import { projectRelativeTicketFile, ticketDocumentLabel, ticketOwnerFromPath } from './ticketReferencePaths'
import { SidePanePill, SplitDivider, TicketSidePane } from './TicketSidePane'
import { TraceGraphShell } from './TraceGraphShell'
import { docLocationOf, mainLocationOf, useMainPaneHistory } from './useMainPaneHistory'
import { useReaderPaneLayout } from './useReaderPaneLayout'
import { useSidePane } from './useSidePane'
import { useTicketDocumentContent } from './useTicketDocumentContent'
import { useTicketDocumentNavigation } from './useTicketDocumentNavigation'
import { useTicketDocumentRealtime } from './useTicketDocumentRealtime'
import { useTicketReferenceDelivery } from './useTicketReferenceDelivery'
import { useTraceStoreAvailability } from './useTraceStoreAvailability'

interface TicketViewerProps {
  ticket: Ticket | null
  isOpen: boolean
  onClose: () => void
  ticketsPath?: string
  ticketError?: string | null
  /** Decoded ?doc= parameter while the route is the dedicated reader route. */
  readerDocPath?: string | null
}

function humanizeTitleSegment(value: string): string {
  return value
    .replace(/\.[^.]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, character => character.toUpperCase())
}

function findSubdocument(subdocuments: SubDocument[], selectedPath: string, ticketCode: string, targetFile?: string): SubDocument | null {
  const file = targetFile ?? flattenPickerRows(subdocuments).find(row => row.path === selectedPath || row.alternatePath === selectedPath)?.filePath
  for (const subdocument of subdocuments) {
    if (subdocument.kind === 'file' && subdocument.filePath && (subdocument.filePath === file || filePathToApiPath(subdocument.filePath, ticketCode) === selectedPath)) {
      return subdocument
    }

    if (subdocument.children.length > 0) {
      const child = findSubdocument(subdocument.children, selectedPath, ticketCode, file)
      if (child) {
        return child
      }
    }
  }

  return null
}

function deriveTicketContextLabel(
  subdocuments: SubDocument[],
  selectedPath: string,
  ticketCode: string,
  isTraceGraphOpen: boolean,
): string | null {
  if (isTraceGraphOpen) {
    return 'Trace Graph'
  }

  if (!selectedPath || selectedPath === ROOT_DOCUMENT_PATH) {
    return null
  }

  const fallbackLabel = splitPathSegments(selectedPath).map(humanizeTitleSegment).filter(Boolean).join(' ')
  const subdocument = findSubdocument(subdocuments, selectedPath, ticketCode)
  return (subdocument && humanizeTitleSegment(subdocument.name)) ?? (fallbackLabel || null)
}

const TicketViewer: React.FC<TicketViewerProps> = ({ ticket, isOpen, onClose, ticketsPath, ticketError, readerDocPath }) => {
  const { projectCode, ticketKey: routeTicketKey } = useParams<{ projectCode: string, ticketKey: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const [currentTicket, setCurrentTicket] = useState<Ticket | null>(ticket)
  const [markdownDensity, setMarkdownDensity] = useState(getMarkdownDensity)
  // MDT-174 hot-fix: Trace Graph open state is URL-synced via the reserved
  // `#trace` hash so the URL is a deep link into the graph view.
  const isTraceGraphOpen = isTraceGraphHash(location.hash)
  const [tabNavigationHeight, setTabNavigationHeight] = useState<number | null>(null)
  // TASK-12b — reader chrome: device-wide details disclosure (BR-1.16) and
  // the fullscreen/Restore frame toggle (BR-1.18, orthogonal, css-only fill).
  const [detailsExpanded, setDetailsExpanded] = useState(() => getReaderDetailsExpanded())
  const [fullscreen, setFullscreen] = useState(false)
  // TASK-13 — document mode: a repository document promoted to main (or a
  // direct /read?doc= entry) renders as the main document on the dedicated
  // route; the viewer owns its content, header identity and close semantics.
  const docModeActive = Boolean(readerDocPath)
  const [docContent, setDocContent] = useState<PaneDoc | null>(null)
  const [docLoading, setDocLoading] = useState(false)
  const repositoryDates = useDocumentFileTimestamps(projectCode ?? '', docModeActive ? docContent?.path : null)

  const toggleDetails = useCallback(() => {
    setDetailsExpanded((prev) => {
      const next = !prev
      setReaderDetailsExpanded(next)
      return next
    })
  }, [])

  // MDT-248 — side reading pane session (state machine: useSidePane;
  // contract: docs/design/surfaces/ticket-side-doc.interactions.md).
  // UAT r12: sessions are project-partitioned — the hook keeps one live
  // session per project and the route's project selects the active one, so a
  // cross-project ticket hop swaps in the destination project's own history
  // (BR-1.7/BR-1.19). Persistence is project-keyed with a 50-entry cap
  // (config/sidePaneSessions.ts); legacy per-ticket snapshots are never read.
  const sessionProjectId = projectCode ?? ''
  const sidePane = useSidePane(sessionProjectId)
  const {
    state: sidePaneState,
    paneVisible,
    hasSession: hasSidePaneSession,
    currentPath: sidePaneCurrentPath,
    openDocument: openSideDoc,
    back: backSidePane,
    fwd: fwdSidePane,
    jumpTo: jumpSidePane,
    hide: hideSidePaneSession,
    reveal: revealSidePane,
    discard: discardSidePane,
    captureScroll: captureSidePaneScroll,
    recordLiveScroll: recordSidePaneLiveScroll,
    getScrolls: getSidePaneScrolls,
    recordTitle: recordSidePaneTitle,
    restore: restoreSidePane,
  } = sidePane
  const splitBodyRef = useRef<HTMLDivElement | null>(null)
  const [readerBody, setReaderBody] = useState<HTMLDivElement | null>(null)
  const attachReaderBody = useCallback((body: HTMLDivElement | null) => {
    splitBodyRef.current = body
    setReaderBody(body)
  }, [])
  const lastMainScrollRef = useRef(0)
  const { compact, activePane, activateMain, activateReference } = useReaderPaneLayout(readerBody, isOpen || docModeActive, paneVisible, location.pathname)
  const hideSidePane = useCallback(() => {
    const scroller = document.querySelector<HTMLElement>('.ticket-viewer-content > [data-testid="subdoc-content"]')
    if (scroller)
      lastMainScrollRef.current = scroller.scrollTop
    hideSidePaneSession()
  }, [hideSidePaneSession])
  const openDocumentWithTransfer = useCallback((filePath: string) => {
    activateReference()
    openSideDoc(filePath)
  }, [openSideDoc, activateReference])
  const openTicketBeside = useTicketReferenceDelivery(projectCode, ticketsPath, isOpen || docModeActive, sidePaneCurrentPath, openDocumentWithTransfer)
  const [sidePaneAnnouncement, setSidePaneAnnouncement] = useState('')
  const sidePaneTitleRef = useRef('')
  const ticketColumnRef = useRef<HTMLDivElement>(null)
  const paneWasVisibleRef = useRef(false)
  // UAT r2/r3 — user-resizable wall between the columns; null = CSS default.
  // Stored as a PERCENT of the split body width and persisted to localStorage
  // (config/sidePaneLayout.ts): drag end / arrow nudge commits, double-click
  // reset clears, first pane reveal per modal restores. A percent basis
  // resolves live, so restore has no measurement race with the modal width
  // transition and the wall keeps its relative position across viewports.
  const [splitTicketPercent, setSplitTicketPercent] = useState<number | null>(null)
  const splitPercentRef = useRef<number | null>(null)
  const measureSplitColumn = useCallback(
    () => ticketColumnRef.current?.getBoundingClientRect().width ?? 0,
    [],
  )
  const measureSplitBody = useCallback(() => splitBodyRef.current?.clientWidth ?? 0, [])
  const applySplitPercent = useCallback((percent: number | null) => {
    splitPercentRef.current = percent
    setSplitTicketPercent(percent)
  }, [])
  const handleSplitResize = useCallback((widthPx: number) => {
    const bodyWidth = splitBodyRef.current?.clientWidth ?? 0
    if (bodyWidth > 0)
      applySplitPercent(Math.round((widthPx / bodyWidth) * 100000) / 1000)
  }, [applySplitPercent])
  const commitSplitPercent = useCallback(() => {
    const percent = splitPercentRef.current
    if (percent != null)
      storeSplitPercent(percent)
  }, [])
  const resetSplitPercent = useCallback(() => {
    applySplitPercent(null)
    clearStoredSplitPercent()
  }, [applySplitPercent])
  const modalSplitStyle = useMemo(() => ({
    '--reader-column-min': `${SPLIT_COLUMN_MIN_WIDTH}px`,
    '--reader-divider-width': `${SPLIT_DIVIDER_WIDTH}px`,
    ...(splitTicketPercent != null ? { '--ticket-col-width': `${splitTicketPercent}%` } : {}),
  } as CSSProperties), [splitTicketPercent])

  // Restore the persisted wall position the first time the pane shows in a
  // modal lifetime (guard: only when no explicit width is set yet).
  useEffect(() => {
    if (!paneVisible || splitTicketPercent != null)
      return
    const stored = getStoredSplitPercent()
    if (stored != null)
      applySplitPercent(stored)
  }, [paneVisible, splitTicketPercent, applySplitPercent])

  const handlePaneTitleKnown = useCallback((path: string, title: string) => {
    recordSidePaneTitle(path, title)
  }, [recordSidePaneTitle])

  // Pill/announcement title — derived from the session's titles map, falling
  // back to the humanized basename until the document's H1 is known.
  const sidePaneTitle = sidePaneCurrentPath
    ? sidePaneState.titles[sidePaneCurrentPath] ?? humanizePaneTitle(sidePaneCurrentPath)
    : ''
  useEffect(() => {
    sidePaneTitleRef.current = sidePaneTitle
  }, [sidePaneTitle])

  // UAT r12 — project-keyed reference session lifecycle. Restore: when the
  // viewer opens (or moves) to a project whose live session is empty, hydrate
  // that project's persisted session hidden (the pill is the affordance).
  // Save: every state change persists under the session's own project with a
  // 50-entry cap; discard clears only that project's record.
  useEffect(() => {
    if (!isOpen || !sessionProjectId || hasSidePaneSession)
      return
    const record = loadProjectReferenceSession(sessionProjectId)
    if (record)
      restoreSidePane(record)
  }, [isOpen, sessionProjectId, hasSidePaneSession, restoreSidePane])

  useEffect(() => {
    if (!hasSidePaneSession || !sessionProjectId)
      return
    saveProjectReferenceSession(sessionProjectId, {
      hist: sidePaneState.hist,
      hi: sidePaneState.hi,
      scrolls: sidePaneState.scrolls,
      titles: sidePaneState.titles,
      updatedAt: Date.now(),
    })
  }, [hasSidePaneSession, sessionProjectId, sidePaneState])

  const handlePaneDiscard = useCallback(() => {
    clearProjectReferenceSession(sessionProjectId)
    discardSidePane()
    setSidePaneAnnouncement('Reading session closed')
  }, [discardSidePane, sessionProjectId])

  // BR-1.20 — closing the viewer in document mode replaces the read URL with
  // the source's Documents-view URL (no Back bounce into the closed reader).
  const handleViewerClose = useCallback(() => {
    if (docModeActive && readerDocPath && projectCode) {
      navigate(buildDocumentPath(projectCode, readerDocPath), { replace: true })
      return
    }
    onClose()
  }, [docModeActive, readerDocPath, projectCode, navigate, onClose])

  const openPaneDocInDocuments = useCallback((filePath: string) => {
    if (!projectCode)
      return
    navigate(buildDocumentPath(projectCode, filePath))
  }, [navigate, projectCode])

  const openDocModeInDocuments = useCallback(() => {
    if (!projectCode || !readerDocPath)
      return
    navigate(buildDocumentPath(projectCode, readerDocPath))
  }, [navigate, projectCode, readerDocPath])

  // Esc while the pane is visible hides it (session kept). The Modal's own
  // Escape handler is gated off via closeOnEscape in the same state, so one
  // press walks out exactly one layer: trace shell → pane → modal (C3). An
  // open history menu consumes its own Escape first (stopped at the menu
  // content, so this handler never sees that press).
  useEffect(() => {
    if (!paneVisible)
      return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape')
        hideSidePane()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [paneVisible, hideSidePane])

  // UAT r7 — closing the modal tucks the pane (same semantics as Esc): the
  // session and its per-ticket snapshot survive, and the ticket always
  // reopens with the pill, never an auto-expanded pane.
  useEffect(() => {
    if (!isOpen && !docModeActive && paneVisible)
      hideSidePane()
  }, [isOpen, docModeActive, paneVisible, hideSidePane])

  // C5 announcements + focus routing for the hide transition
  useEffect(() => {
    const was = paneWasVisibleRef.current
    paneWasVisibleRef.current = paneVisible
    if (paneVisible === was)
      return
    setSidePaneAnnouncement(paneVisible
      ? `Opening ${sidePaneTitleRef.current || 'document'} beside ticket`
      : `${sidePaneTitleRef.current || 'Document'} tucked — show it from the reading pill`)
    if (!paneVisible && hasSidePaneSession) {
      requestAnimationFrame(() => {
        document
          .querySelector<HTMLButtonElement>('[data-testid="ticket-side-pane-pill"]')
          ?.focus()
      })
    }
  }, [paneVisible, hasSidePaneSession])

  const openTraceGraph = useCallback(() => {
    navigate(location.pathname + location.search + TRACE_GRAPH_HASH_FRAGMENT, { replace: true })
  }, [location.pathname, location.search, navigate])

  const closeTraceGraph = useCallback(() => {
    navigate(location.pathname + location.search, { replace: true })
  }, [location.pathname, location.search, navigate])

  // MDT-094: Update internal state when prop changes.
  // When a ticket is selected, fetch full ticket content if not already present.
  useEffect(() => {
    setCurrentTicket((prev) => {
      if (!ticket) {
        return null
      }

      if (prev && prev.code === ticket.code) {
        return {
          ...prev,
          ...ticket,
          // Preserve richer viewer-local data when list metadata refreshes.
          content: ticket.content || prev.content,
          subdocuments: ticket.subdocuments || prev.subdocuments,
        }
      }

      return ticket
    })

    // If ticket is opened but has no content, fetch the full ticket
    if (ticket && isOpen && !ticket.content && projectCode) {
      dataLayer.fetchTicket(projectCode, ticket.code)
        .then((fullTicket: Ticket | null) => {
          if (fullTicket) {
            setCurrentTicket(fullTicket)
          }
        })
        .catch((err: Error) => console.error('Failed to fetch ticket content:', err))
    }
  }, [ticket, isOpen, projectCode])

  useEffect(() => {
    const syncMarkdownDensity = () => setMarkdownDensity(getMarkdownDensity())
    const handleStorage = (event: StorageEvent) => {
      if (event.key === MARKDOWN_DENSITY_KEY)
        syncMarkdownDensity()
    }

    window.addEventListener(MARKDOWN_DENSITY_CHANGE_EVENT, syncMarkdownDensity)
    window.addEventListener('storage', handleStorage)

    return () => {
      window.removeEventListener(MARKDOWN_DENSITY_CHANGE_EVENT, syncMarkdownDensity)
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  // Document-mode main content (same endpoint + parser as the reference pane
  // — no second fetch path).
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

  // Listen for real-time updates to this specific ticket
  useEventBus('ticket:updated', useCallback((event: TypedEvent<'ticket:updated'>) => {
    const updatedTicket = event.payload.ticket
    const updatedTicketCode = typeof updatedTicket === 'object' && updatedTicket && 'code' in updatedTicket
      ? String(updatedTicket.code)
      : event.payload.ticketCode

    setCurrentTicket((prev: Ticket | null) => {
      const openTicket = prev ?? ticket

      if (!openTicket || openTicket.code !== updatedTicketCode) {
        return prev
      }

      // Always refetch the full ticket when the open ticket file changes.
      // SSE metadata parsing can legitimately fail or be partial for filesystem events.
      dataLayer.fetchTicket(event.payload.projectId, updatedTicketCode)
        .then((fullTicket: Ticket | null) => {
          if (fullTicket) {
            setCurrentTicket((current: Ticket | null) => {
              if (!current || current.code !== fullTicket.code) {
                return current
              }

              return { ...current, ...fullTicket }
            })
          }
        })
        .catch((err: Error) => console.error('Failed to fetch updated ticket:', err))

      if (!updatedTicket || typeof updatedTicket !== 'object' || !('code' in updatedTicket)) {
        return openTicket
      }

      const lastModified = updatedTicket.lastModified instanceof Date
        ? updatedTicket.lastModified
        : typeof updatedTicket.lastModified === 'string'
          ? new Date(updatedTicket.lastModified)
          : openTicket.lastModified
      return { ...openTicket, ...updatedTicket, lastModified }
    })
  }, [ticket]))

  // MDT-064: Process content to hide H1 headers and extract title
  const processedContent = useMemo(() => {
    if (!currentTicket?.content)
      return ''

    // Process content to remove additional H1 headers (keep only first, then skip it)
    return processContentForDisplay(currentTicket.content)
  }, [currentTicket?.content])

  const subdocuments = useMemo(
    () => (currentTicket as (Ticket & { subdocuments?: SubDocument[] }) | null)?.subdocuments ?? [],
    [currentTicket],
  )

  const { selectedPath, selectPath, pendingPath, confirmPathSwitch } = useTicketDocumentNavigation({
    subdocuments,
    ticketCode: currentTicket?.code ?? '',
    projectCode: projectCode ?? '',
  })

  const { subdocuments: liveSubdocs, handleSSEUpdate } = useTicketDocumentRealtime({
    initialSubdocuments: subdocuments,
    ownerKey: `${projectCode ?? ''}:${currentTicket?.code ?? ''}`,
    selectedPath,
    onActiveRemoved: () => selectPath('main'),
  })

  // TASK-12a — main pane visit history (BR-1.14, per viewer-open). The hook
  // is the model; this host applies locations through the navigation
  // authority (route navigation + selectPath) and restores entry scroll.
  const readerActive = Boolean(isOpen || docModeActive || routeTicketKey)
  const mainHistory = useMainPaneHistory(readerActive)
  const mainToolbarRef = useRef<HTMLDivElement>(null)

  // One stable scroll region in framed, fullscreen, split and compact modes.
  const getMainScrollContainer = useCallback(() => ticketColumnRef.current?.querySelector<HTMLElement>('[data-testid="subdoc-content"]') ?? null, [])
  const readMainScroll = useCallback(() => getMainScrollContainer()?.scrollTop ?? 0, [getMainScrollContainer])

  // Snapshot the main pane's reading position on every click inside the
  // reader, BEFORE navigation mutates the DOM (a ticket swap resets the
  // scroller, and a scroll-event listener would race that clamp and record
  // 0). Capture-phase: runs ahead of handler-driven navigation.
  const captureReaderScroll = useCallback(() => {
    lastMainScrollRef.current = readMainScroll()
    const paneScroller = document.querySelector<HTMLElement>('[data-testid="ticket-side-pane-scroll"]')
    if (paneScroller)
      captureSidePaneScroll(paneScroller.scrollTop)
  }, [readMainScroll, captureSidePaneScroll])

  // Restored offsets are applied when the target's content has finished
  // loading (see the apply effect below useTicketDocumentContent) — applying
  // earlier lets a mid-swap prose collapse clamp the position.
  const pendingMainRestoreRef = useRef<number | null>(null)
  const mainRestoreGenerationRef = useRef(0)
  const [mainRestoreVersion, setMainRestoreVersion] = useState(0)
  const scheduleMainScrollRestore = useCallback((top: number) => {
    pendingMainRestoreRef.current = top
    lastMainScrollRef.current = top
    mainRestoreGenerationRef.current += 1
    setMainRestoreVersion(mainRestoreGenerationRef.current)
  }, [])
  const toggleFullscreen = useCallback(() => {
    const top = readMainScroll()
    lastMainScrollRef.current = top
    scheduleMainScrollRestore(top)
    setFullscreen(prev => !prev)
  }, [readMainScroll, scheduleMainScrollRestore])

  // Commit every displayed main location (seed/push/absorb). Completing a
  // restore also restores that entry's reading position. Route, ticket and
  // selected document must agree before a commit: transitional renders are
  // not visits. A cross-MODE
  // 'absorbed' (browser Back out of a promoted document, or into one) means
  // the in-flight restore was abandoned by the user — drop it so history
  // keeps working.
  useEffect(() => {
    if (!projectCode || !readerActive) {
      return
    }
    const readerRoute = buildReaderPath(projectCode, '').split('?')[0]
    if (docModeActive) {
      if (!readerDocPath || location.pathname !== readerRoute || new URLSearchParams(location.search).get('doc') !== readerDocPath) {
        return
      }
      const outcome = mainHistory.commit(docLocationOf(projectCode, readerDocPath), lastMainScrollRef.current)
      if (outcome === 'completed') {
        scheduleMainScrollRestore(mainHistory.currentEntry()?.scroll ?? 0)
      }
      else if (outcome === 'absorbed') {
        const applying = mainHistory.applying()
        if (applying && !applying.docPath) {
          mainHistory.abandon()
        }
      }
      return
    }
    if (!routeTicketKey || location.pathname === readerRoute) {
      return
    }
    // Route commits before ticket content can paint. Never derive a visit
    // from the previous ticket/selection still displayed during that load.
    const routeSubdocument = extractSubDocPath(location.pathname, routeTicketKey)
    const routePath = routeSubdocument ? urlPathToApiPath(routeSubdocument) : ROOT_DOCUMENT_PATH
    const outcome = mainHistory.commit(mainLocationOf(projectCode, routeTicketKey, routePath), lastMainScrollRef.current)
    if (outcome === 'completed') {
      scheduleMainScrollRestore(mainHistory.currentEntry()?.scroll ?? 0)
    }
    else if (outcome === 'absorbed') {
      const applying = mainHistory.applying()
      if (applying && applying.docPath) {
        mainHistory.abandon()
      }
    }
  }, [currentTicket, currentTicket?.code, selectedPath, projectCode, routeTicketKey, location.pathname, location.search, docModeActive, readerDocPath, mainHistory, readerActive, scheduleMainScrollRestore])

  // Apply an in-flight history restore once its ticket's subdocuments exist.
  // Document-mode targets are applied by the route itself (no subdoc wait).
  useEffect(() => {
    const applying = mainHistory.applying()
    if (!applying || applying.docPath) {
      return
    }
    if (!currentTicket || currentTicket.code !== applying.ticketCode) {
      return
    }
    // Wait for the target's tree; a partial mid-scan tree must not be read
    // as "target removed" (an abandon here would kill valid restores).
    if (applying.path !== ROOT_DOCUMENT_PATH && !findSubdocument(liveSubdocs, applying.path, currentTicket.code)) {
      return
    }
    if (selectedPath !== applying.path) {
      selectPath(applying.path)
    }
  }, [mainHistory, currentTicket, liveSubdocs, selectedPath, selectPath])

  // TASK-13 (BR-1.17) — Close left pane: the reference becomes the single
  // main document. Ticket documents adopt their owner's URL/identity; repo
  // documents move to the dedicated reader route (push — browser Back
  // returns to the prior ticket URL). The reference slot is consumed (no
  // duplicate hidden reference/pill); the promoted location is appended to
  // the main visit history with the pane's reading position.
  const handleMainPaneClose = useCallback(() => {
    if (!paneVisible || !sidePaneCurrentPath || !sessionProjectId) {
      return
    }
    const promotedScroll = document.querySelector<HTMLElement>('[data-testid="ticket-side-pane-scroll"]')?.scrollTop ?? 0
    const ticketOwner = ticketsPath && ticketOwnerFromPath(sidePaneCurrentPath, ticketsPath)
    if (ticketsPath && ticketOwner) {
      const rest = sidePaneCurrentPath.slice(ticketsPath.length + 1)
      const slash = rest.indexOf('/')
      scheduleMainScrollRestore(promotedScroll)
      if (slash > 0) {
        const owner = rest.slice(0, slash)
        const apiPath = filePathToApiPath(rest, owner)
        navigate(`${buildTicketPath(sessionProjectId, owner)}/${apiPathToUrlPath(apiPath)}`)
      }
      else {
        navigate(buildTicketPath(sessionProjectId, ticketOwner))
      }
    }
    else {
      scheduleMainScrollRestore(promotedScroll)
      navigate(buildReaderPath(sessionProjectId, sidePaneCurrentPath))
    }
    clearProjectReferenceSession(sessionProjectId)
    discardSidePane()
    setSidePaneAnnouncement('Document promoted to main')
  }, [paneVisible, sidePaneCurrentPath, sessionProjectId, ticketsPath, navigate, scheduleMainScrollRestore, discardSidePane])

  const handleMainBack = useCallback(() => {
    mainHistory.saveScroll(readMainScroll())
    const target = mainHistory.back()
    if (!target) {
      return
    }
    if (target.docPath) {
      scheduleMainScrollRestore(target.scroll)
      navigate(buildReaderPath(target.projectCode, target.docPath))
      return
    }
    // Route first even when the target ticket is still painted: a newer
    // destination may be loading, so currentTicket alone is not URL truth.
    navigate(target.path === ROOT_DOCUMENT_PATH
      ? buildTicketPath(target.projectCode, target.ticketCode as string)
      : buildTicketSubDocPath(target.projectCode, target.ticketCode as string, apiPathToUrlPath(target.path)))
    // Path application happens in the consume effect above.
  }, [mainHistory, readMainScroll, navigate, scheduleMainScrollRestore])

  const handleMainForward = useCallback(() => {
    mainHistory.saveScroll(readMainScroll())
    const target = mainHistory.forward()
    if (!target) {
      return
    }
    if (target.docPath) {
      scheduleMainScrollRestore(target.scroll)
      navigate(buildReaderPath(target.projectCode, target.docPath))
      return
    }
    // Route first even when the target ticket is still painted: a newer
    // destination may be loading, so currentTicket alone is not URL truth.
    navigate(target.path === ROOT_DOCUMENT_PATH
      ? buildTicketPath(target.projectCode, target.ticketCode as string)
      : buildTicketSubDocPath(target.projectCode, target.ticketCode as string, apiPathToUrlPath(target.path)))
  }, [mainHistory, readMainScroll, navigate, scheduleMainScrollRestore])

  // Picker rows: Main + the subdocument tree, flattened once per tree change.
  const pickerRows = useMemo(() => flattenPickerRows(liveSubdocs), [liveSubdocs])

  // The reference document's row in THIS ticket's picker, for the Beside tag.
  const refBesideRowPath = useMemo(() => {
    if (!sidePaneCurrentPath || !ticketsPath) {
      return null
    }
    if (currentTicket?.filePath && projectRelativeTicketFile(currentTicket.filePath, ticketsPath) === sidePaneCurrentPath)
      return ROOT_DOCUMENT_PATH
    return pickerRows.find(row => row.filePath && `${ticketsPath}/${row.filePath}` === sidePaneCurrentPath)?.path ?? null
  }, [sidePaneCurrentPath, ticketsPath, pickerRows, currentTicket])

  const handlePickerSelect = useCallback((row: PickerRow) => {
    mainHistory.saveScroll(readMainScroll())
    // filePath is the navigation source of truth (MDT-138): a namespace's
    // root-file child ('<ns>.main') resolves to its real file — e.g.
    // 'bdd.main' → apiPath 'bdd' → URL /bdd.md, never /bdd.main.md.
    if (row.filePath && currentTicket) {
      selectPath(filePathToApiPath(row.filePath, currentTicket.code))
      return
    }
    selectPath(row.path === ROOT_DOCUMENT_PATH || !row.filePath ? ROOT_DOCUMENT_PATH : row.path)
  }, [mainHistory, readMainScroll, selectPath, currentTicket])

  const handlePickerOpenBeside = useCallback((row: PickerRow) => {
    if (!ticketsPath || !currentTicket) {
      return
    }
    // Resolve Main through the same authoritative ticket entry seam as links.
    // List/search ticket objects can temporarily lack filePath; never open a
    // bare ticketsPath or invent a root filename while metadata is loading.
    if (row.path === ROOT_DOCUMENT_PATH && projectCode) {
      void openTicketBeside(buildTicketPath(projectCode, currentTicket.code))
      return
    }
    const target = row.filePath && projectRelativeTicketFile(row.filePath, ticketsPath)
    if (target) {
      openDocumentWithTransfer(target)
    }
  }, [ticketsPath, currentTicket, projectCode, openTicketBeside, openDocumentWithTransfer])

  useEffect(() => {
    if (liveSubdocs.length === 0) {
      setTabNavigationHeight(null)
    }
  }, [liveSubdocs.length])

  const openMainDocument = useCallback((sourcePath: string) => {
    activateMain()
    if (!projectCode)
      return
    mainHistory.saveScroll(readMainScroll())
    const owner = ticketsPath && ticketOwnerFromPath(sourcePath, ticketsPath)
    if (owner && ticketsPath) {
      const relative = sourcePath.slice(ticketsPath.length + 1)
      const path = relative.startsWith(`${owner}/`) ? filePathToApiPath(relative, owner) : ROOT_DOCUMENT_PATH
      const target = path === ROOT_DOCUMENT_PATH ? buildTicketPath(projectCode, owner) : buildTicketSubDocPath(projectCode, owner, apiPathToUrlPath(path))
      navigate(target)
    }
    else {
      navigate(buildReaderPath(projectCode, sourcePath))
    }
  }, [projectCode, ticketsPath, mainHistory, readMainScroll, navigate, activateMain])
  const sidePaneDelivery = useMemo(
    () => ({ openDocument: openDocumentWithTransfer, openTicket: openTicketBeside, openMainDocument, projectCode, pane: 'main' as const }),
    [openDocumentWithTransfer, openTicketBeside, openMainDocument, projectCode],
  )
  const openTicketInMain = useTicketReferenceDelivery(projectCode, ticketsPath, isOpen || docModeActive, sidePaneCurrentPath, openMainDocument, location.pathname)
  const referenceDelivery = useMemo(
    () => ({ ...sidePaneDelivery, pane: 'reference' as const, openTicket: openTicketInMain, followTicket: openTicketBeside }),
    [sidePaneDelivery, openTicketInMain, openTicketBeside],
  )

  const traceStoreAvailability = useTraceStoreAvailability({
    projectCode: projectCode ?? '',
    ticketCode: currentTicket?.code ?? '',
    isEnabled: isOpen && !!currentTicket,
  })

  // MDT-174: Trace Graph open state is URL-synced via the reserved `#trace`
  // hash. The hash is the single source of truth — we do NOT auto-close it
  // here. Closing the ticket modal (App.tsx handleTicketClose) and switching
  // tickets (handleTicketClick) both navigate to hash-less URLs, which drops
  // `#trace` naturally. Auto-closing in this component raced the modal's
  // initial isOpen=false state on deep-link load and stripped the hash.

  // MDT-221 UAT r2: the selected subdocument itself (not just its label) —
  // docKind drives the viewer switch and the raw-preview path for HTML.
  const selectedSubdoc = useMemo(() => {
    if (!currentTicket || selectedPath === ROOT_DOCUMENT_PATH) {
      return null
    }
    return findSubdocument(liveSubdocs, selectedPath, currentTicket.code)
  }, [currentTicket, liveSubdocs, selectedPath])

  const isHtmlSubdoc = selectedSubdoc?.docKind === 'html'
  // Legacy slash URLs may select a virtual dot-namespace file. The picker
  // marks/expands its canonical row using that resolved source file.
  const mainPickerPath = pickerRows.find(row => row.filePath && row.filePath === selectedSubdoc?.filePath)?.path ?? selectedPath

  const { content: subdocContent, loading: subdocLoading, error: subdocError, activeTimestamps, invalidateCache, invalidateAndRefetch } = useTicketDocumentContent({
    projectId: projectCode ?? '',
    ticketCode: currentTicket?.code ?? '',
    selectedPath,
    mainContent: processedContent,
    pendingPath,
    // HTML renders through the token-minted sandboxed iframe; there is no
    // markdown text to fetch (BR-1.15).
    skipFetch: isHtmlSubdoc,
    onContentLoaded: confirmPathSwitch,
  })

  const parsedSubdocContent = useMemo(() => extractDocumentFrontmatter(subdocContent), [subdocContent])

  // Apply a pending main-history scroll restore once content is ready.
  useEffect(() => {
    if (!readerActive) {
      pendingMainRestoreRef.current = null
      mainRestoreGenerationRef.current += 1
      return
    }
    // Keep the pending offset while a previous source is still painted or
    // the target ticket document is loading; otherwise a tall predecessor
    // can hold the offset briefly and then lose it when content swaps.
    if (!docModeActive) {
      const routeSubdocument = routeTicketKey && extractSubDocPath(location.pathname, routeTicketKey)
      const routePath = routeSubdocument ? urlPathToApiPath(routeSubdocument) : ROOT_DOCUMENT_PATH
      if (currentTicket?.code !== routeTicketKey || selectedPath !== routePath || pendingPath || subdocLoading)
        return
    }
    const generation = mainRestoreGenerationRef.current
    const top = pendingMainRestoreRef.current
    if (top == null) {
      return
    }
    // Apply-and-hold: content loads async, background refreshes clamp, and
    // promotion can load a different document into the same scroller — the
    // loop re-asserts the offset on the live container until it holds.
    let attempts = 0
    let heldFrames = 0
    let frame = 0
    const apply = () => {
      if (generation !== mainRestoreGenerationRef.current)
        return
      const el = ticketColumnRef.current?.querySelector<HTMLElement>('[data-testid="subdoc-content"]')
      if (!el) {
        frame = requestAnimationFrame(apply)
        return
      }
      // Generous budget: a cross-ticket promotion loads the target ticket
      // and its content before the offset can hold; frames, not wall-clock.
      if (el.scrollHeight <= top + 10 && attempts < 300) {
        attempts += 1
        frame = requestAnimationFrame(apply)
        return
      }
      if (el.scrollTop !== top) {
        el.scrollTop = top
        heldFrames = 0
      }
      else {
        heldFrames += 1
      }
      if (heldFrames < 5) {
        frame = requestAnimationFrame(apply)
      }
      else {
        pendingMainRestoreRef.current = null
      }
    }
    frame = requestAnimationFrame(apply)
    return () => cancelAnimationFrame(frame)
  }, [pendingPath, subdocLoading, paneVisible, fullscreen, mainRestoreVersion, readerActive, docModeActive, routeTicketKey, currentTicket?.code, selectedPath, location.pathname])

  // MDT-142: Handle subdocument change events
  useEventBus('ticket:subdocument:changed', useCallback((event: TypedEvent<'ticket:subdocument:changed'>) => {
    const { ticketCode, eventType, subdocument } = event.payload
    if (import.meta.env.DEV)
      console.warn('[TicketViewer] SSE subdocument event', { ticketCode, eventType, subdocument, currentTicketCode: currentTicket?.code, selectedPath })

    // Ignore if not for this ticket
    if (!currentTicket || currentTicket.code !== ticketCode) {
      if (import.meta.env.DEV)
        console.warn('[TicketViewer] Ignoring - ticket mismatch')
      return
    }

    const subdocumentPath = filePathToApiPath(subdocument.filePath, currentTicket.code)
    if (import.meta.env.DEV)
      console.warn('[TicketViewer] Converted path', { subdocumentPath, selectedPath })

    switch (eventType) {
      case 'change': {
        // MDT-142 Case 1 & 2: Invalidate cache and refetch if viewing
        if (import.meta.env.DEV)
          console.warn('[TicketViewer] change event - calling invalidateAndRefetch')
        invalidateAndRefetch(subdocumentPath)
        break
      }
      case 'add': {
        // Case 3: Refetch ticket to refresh tabs list
        if (projectCode) {
          dataLayer.fetchTicket(projectCode, ticketCode)
            .then((fullTicket: Ticket | null) => {
              if (fullTicket) {
                handleSSEUpdate(fullTicket.subdocuments ?? [])
                setCurrentTicket(prev => prev?.code === fullTicket.code ? { ...prev, ...fullTicket } : prev)
              }
            })
            .catch((err: Error) => console.error('Failed to refetch ticket after add:', err))
        }
        break
      }
      case 'unlink': {
        // Invalidate cache for the removed subdocument
        invalidateCache(subdocumentPath)

        if (selectedPath === subdocumentPath) {
          // Case 5: Viewing the deleted subdocument - switch to main
          selectPath('main')
        }
        // Case 4 & 5: Refetch ticket to refresh tabs list
        if (projectCode) {
          dataLayer.fetchTicket(projectCode, ticketCode)
            .then((fullTicket: Ticket | null) => {
              if (fullTicket) {
                handleSSEUpdate(fullTicket.subdocuments ?? [])
                setCurrentTicket(prev => prev?.code === fullTicket.code ? { ...prev, ...fullTicket } : prev)
              }
            })
            .catch((err: Error) => console.error('Failed to refetch ticket after unlink:', err))
        }
        break
      }
    }
  }, [currentTicket, selectedPath, invalidateCache, invalidateAndRefetch, selectPath, projectCode, handleSSEUpdate]))

  const ticketContextLabel = useMemo(() => {
    if (!currentTicket) {
      return null
    }

    return deriveTicketContextLabel(liveSubdocs, selectedPath, currentTicket.code, isTraceGraphOpen)
  }, [currentTicket, isTraceGraphOpen, liveSubdocs, selectedPath])

  // Main pane toolbar (TASK-12a): trigger label + source-correct copy path.
  const mainCopyPath = useMemo(() => {
    if (!currentTicket) {
      return ''
    }
    if (selectedPath === ROOT_DOCUMENT_PATH) {
      // The ticket's actual file (slug included) — never inferred from the
      // key. Server filePaths may be absolute; scope them to the project by
      // anchoring on the configured tickets path.
      const filePath = currentTicket.filePath ?? ''
      if (ticketsPath && filePath.includes(ticketsPath)) {
        return filePath.slice(filePath.lastIndexOf(ticketsPath))
      }
      return ticketsPath ? `${ticketsPath}/${currentTicket.code}.md` : filePath
    }
    return selectedSubdoc?.filePath && ticketsPath ? `${ticketsPath}/${selectedSubdoc.filePath}` : ''
  }, [currentTicket, selectedPath, selectedSubdoc, ticketsPath])

  const mainDocLabel = ticketsPath && mainCopyPath ? ticketDocumentLabel(mainCopyPath, ticketsPath) : 'Main'

  const markdownSourcePath = useMemo(() => {
    if (!currentTicket) {
      return undefined
    }

    if (selectedPath === ROOT_DOCUMENT_PATH) {
      return `${currentTicket.code}.md`
    }

    return selectedSubdoc?.filePath ?? undefined
  }, [currentTicket, selectedSubdoc, selectedPath])

  const ticketPageTitle = currentTicket
    ? formatTicketPageTitle(currentTicket.code, currentTicket.title, ticketContextLabel)
    : null

  usePageTitle(isOpen ? ticketPageTitle : null, PageTitlePriority.TICKET)

  if (!currentTicket && !ticketError && !docModeActive)
    return null

  const modalOpen = isOpen || docModeActive

  const traceGraphAction = traceStoreAvailability.hasTraceStore
    ? (
        <button
          type="button"
          className="ticket-viewer-action ticket-viewer-action--icon"
          aria-label="Trace Graph"
          title="Trace Graph"
          onClick={openTraceGraph}
        >
          <Network aria-hidden="true" />
        </button>
      )
    : null

  // MDT-246: the epic's own way out to its board lane — epic tickets carry no
  // phase badge, so the CTA is their jump entry point. Renders before Trace
  // Graph (nearest the badges; ticket-viewer.spec.md § layout).
  const epicBoardAction = currentTicket && isEpicTicket(currentTicket) && projectCode
    ? (
        <EpicBoardAction projectCode={projectCode} ticketCode={currentTicket.code} />
      )
    : null
  const headerActions = (epicBoardAction || traceGraphAction)
    ? (
        <>
          {epicBoardAction}
          {traceGraphAction}
        </>
      )
    : null
  const viewerAction = (
    <button
      type="button"
      className="ticket-viewer-action ticket-viewer-action--icon"
      data-testid="reader-fullscreen-toggle"
      aria-label={fullscreen ? 'Restore' : 'Fullscreen'}
      title={fullscreen ? 'Restore' : 'Fullscreen'}
      onClick={toggleFullscreen}
    >
      {fullscreen ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
    </button>
  )

  const ticketContentStyle = {
    '--prose-anchor-offset': liveSubdocs.length === 0 ? '0px' : `${tabNavigationHeight ?? 36}px`,
  } as CSSProperties

  return (
    <>
      <Modal
        isOpen={modalOpen}
        onClose={handleViewerClose}
        size={paneVisible ? 'split' : 'xl'}
        className={cn('ticket-detail-modal', fullscreen && 'modal--viewport')}
        overlayClassName={cn('ticket-detail-overlay', paneVisible && 'ticket-detail-overlay--split', fullscreen && 'modal--viewport')}
        style={modalSplitStyle}
        onClickCapture={captureReaderScroll}
        closeOnEscape={!isTraceGraphOpen && !paneVisible}
        closeOnOverlayClick={!isTraceGraphOpen}
        data-testid="ticket-detail"
      >

        <ModalCloseButton
          onClose={handleViewerClose}
          aria-label="Close ticket viewer"
          data-testid="close-detail"
          className={cn('modal__close--absolute', paneVisible && 'modal__close--split')}
        />
        {docModeActive
          ? (
              <header className="reader-header reader-header--doc" data-testid="reader-doc-header">
                <div className="modal__section compact-ticket-header__title-section">
                  <h1 className="modal__headline compact-ticket-header__headline" data-testid="reader-doc-title">
                    {docContent?.title ?? humanizePaneTitle(readerDocPath ?? '')}
                  </h1>
                  <div className="compact-ticket-header__controls">{viewerAction}</div>
                </div>
              </header>
            )
          : (
              currentTicket && (
                <CompactTicketHeader
                  ticket={currentTicket}
                  action={headerActions}
                  viewerAction={viewerAction}
                  detailsExpanded={detailsExpanded}
                  onDetailsToggle={toggleDetails}
                  className="reader-header"
                />
              )
            )}
        {paneVisible && compact && (
          <ReaderPaneSwitch
            activePane={activePane}
            mainLabel={docModeActive ? docContent?.title ?? 'Document' : mainDocLabel}
            referenceLabel={sidePaneCurrentPath && ticketsPath && ticketOwnerFromPath(sidePaneCurrentPath, ticketsPath)
              ? `${ticketOwnerFromPath(sidePaneCurrentPath, ticketsPath) !== currentTicket?.code ? `${ticketOwnerFromPath(sidePaneCurrentPath, ticketsPath)} / ` : ''}${ticketDocumentLabel(sidePaneCurrentPath, ticketsPath)}`
              : sidePaneTitle || 'Document'}
            onMain={activateMain}
            onReference={activateReference}
            onPromote={handleMainPaneClose}
          />
        )}
        <ModalBody
          ref={attachReaderBody}
          data-compact={compact ? 'true' : 'false'}
          data-active-pane={activePane}
          className={cn('ticket-viewer-body', paneVisible && 'ticket-viewer-body--split')}
        >
          <DocumentDeliveryContext.Provider value={sidePaneDelivery}>
            {ticketError && !ticket
              ? (
                  <div data-testid="ticket-not-found" className="ticket-not-found">
                    <AlertTriangle className="ticket-not-found__icon text-muted-foreground" />
                    <h1 className="modal__headline ticket-not-found__headline">Ticket Not Found</h1>
                    <p className="text-muted-foreground ticket-not-found__text">{ticketError}</p>
                  </div>
                )
              : (
                  <div
                    className="ticket-viewer-content"
                    ref={ticketColumnRef}
                    onPointerDownCapture={activateMain}
                    onFocusCapture={activateMain}
                    style={ticketContentStyle}
                  >
                    <ReaderPaneToolbar
                      pane="main"
                      contentsControl={(
                        <ReaderDocumentOutline
                          key={`${projectCode}:${docModeActive ? readerDocPath : mainCopyPath}`}
                          pane="main"
                          documentLabel={docModeActive ? docContent?.title ?? 'Document' : mainDocLabel}
                          sourceKey={`${projectCode}:${docModeActive ? readerDocPath : mainCopyPath}`}
                          scrollContainer={getMainScrollContainer}
                          enabled={docModeActive ? Boolean(docContent && !docContent.isHtml && !docLoading) : !isHtmlSubdoc && !subdocLoading && !pendingPath && !subdocError}
                        />
                      )}
                      toolbarRef={mainToolbarRef}
                      testId="main-pane-toolbar"
                      sourcePath={docModeActive ? readerDocPath ?? '' : mainCopyPath}
                      pathTestId={docModeActive ? 'reader-doc-path' : 'main-pane-path'}
                      onOpenInDocuments={docModeActive ? openDocModeInDocuments : undefined}
                      handoffTestId="reader-doc-handoff"
                      onClose={paneVisible ? handleMainPaneClose : undefined}
                      closeLabel="Close left pane; keep right document"
                      closeTestId="main-pane-close"
                      navigation={(
                        <>
                          <button type="button" className="reader-pane-toolbar__button" data-testid="main-pane-back" aria-label="Back" title="Back" disabled={!mainHistory.canBack} onClick={handleMainBack}>
                            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" /></svg>
                          </button>
                          <button type="button" className="reader-pane-toolbar__button" data-testid="main-pane-forward" aria-label="Forward" title="Forward" disabled={!mainHistory.canFwd} onClick={handleMainForward}>
                            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M9 6l6 6-6 6" /></svg>
                          </button>
                        </>
                      )}
                      documentControl={docModeActive
                        ? <span className="reader-pane-toolbar__label" title={docContent?.title}>{docContent?.title ?? humanizePaneTitle(readerDocPath ?? '')}</span>
                        : (
                            <TicketDocumentPicker
                              label={mainDocLabel}
                              rows={pickerRows}
                              selectedPath={mainPickerPath}
                              currentTagPath={mainPickerPath}
                              otherTagPath={refBesideRowPath}
                              onSelect={handlePickerSelect}
                              onOpenOpposite={handlePickerOpenBeside}
                              testIdPrefix="main-doc"
                            />
                          )}
                    />
                    {docModeActive && projectCode
                      ? (
                          <div data-testid="subdoc-content" className="subdoc-content reader-doc-main">
                            {docLoading && (
                              <div data-testid="subdoc-loading" className="subdoc-loading">
                                <span className="subdoc-loading__message text-muted-foreground">Loading…</span>
                              </div>
                            )}
                            {!docLoading && !docContent && (
                              <div className="subdoc-error" role="alert">
                                Couldn't load
                                {' '}
                                {readerDocPath}
                              </div>
                            )}
                            {docContent && !docContent.isHtml && (
                              <div className="ticket-viewer__section modal__section--content">
                                <DocumentMetadata projectId={projectCode ?? ''} sourcePath={docContent.path} {...repositoryDates} />
                                <DocumentFrontmatter key={`${projectCode}:${docContent.path}`} source={docContent.frontmatter} />
                                <MarkdownContent
                                  markdown={docContent.body}
                                  currentProject={projectCode}
                                  sourcePath={readerDocPath ?? undefined}
                                  className={`prose prose--document dark:prose-invert ${getMarkdownDensityClass(markdownDensity)}`}
                                />
                              </div>
                            )}
                            {docContent && docContent.isHtml && (
                              <div className="ticket-html-preview" data-testid="ticket-html-preview">
                                <DocumentMetadata projectId={projectCode} sourcePath={docContent.path} {...repositoryDates} />
                                <HtmlSandboxViewer projectId={projectCode} filePath={readerDocPath ?? ''} />
                              </div>
                            )}
                          </div>
                        )
                      : (
                          <div data-testid="subdoc-content" className="subdoc-content">
                            {subdocError && (
                              <div data-testid="subdoc-error" className="subdoc-error" role="alert">
                                {subdocError}
                              </div>
                            )}
                            {!subdocError && isOpen && projectCode && (
                              <>
                                {(pendingPath || subdocLoading) && (
                                  <div data-testid="subdoc-loading" className="subdoc-loading">
                                    <span className="subdoc-loading__message text-muted-foreground">
                                      Loading…
                                    </span>
                                  </div>
                                )}
                                <div data-testid="ticket-content" className={pendingPath || subdocLoading ? 'ticket-content--pending' : ''}>
                                  {isHtmlSubdoc && selectedSubdoc?.filePath
                                    ? (
                                  // MDT-221 UAT r2: sandboxed HTML preview — the
                                  // identical component, mint flow, and raw route as
                                  // Documents View; iframe sandbox invariants (OBL-13)
                                  // apply unchanged.
                                        <div className="ticket-html-preview" data-testid="ticket-html-preview">
                                          <HtmlSandboxViewer
                                            projectId={projectCode}
                                            filePath={`${ticketsPath}/${selectedSubdoc.filePath}`}
                                          />
                                        </div>
                                      )
                                    : (
                                        <div className="ticket-viewer__section modal__section--content">
                                          <DocumentMetadata
                                            projectId={projectCode ?? ''}
                                            sourcePath={markdownSourcePath ?? ''}
                                            createdAt={selectedPath === ROOT_DOCUMENT_PATH ? currentTicket!.dateCreated : activeTimestamps?.dateCreated}
                                            updatedAt={selectedPath === ROOT_DOCUMENT_PATH ? currentTicket!.lastModified : activeTimestamps?.lastModified}
                                          />
                                          <DocumentFrontmatter key={`${projectCode}:${mainCopyPath}`} source={parsedSubdocContent.frontmatter} />
                                          <MarkdownContent
                                            markdown={parsedSubdocContent.body}
                                            currentProject={projectCode}
                                            sourcePath={markdownSourcePath}
                                            ticketsPath={ticketsPath}
                                            headerLevelStart={3}
                                            className={`prose prose--ticket ${getMarkdownDensityClass(markdownDensity)} dark:prose-invert`}
                                          />
                                        </div>
                                      )}
                                </div>
                              </>
                            )}
                          </div>
                        )}
                  </div>
                )}
            {paneVisible && (
              <SplitDivider
                measureColumn={measureSplitColumn}
                measureBody={measureSplitBody}
                onResize={handleSplitResize}
                onCommit={commitSplitPercent}
                onReset={resetSplitPercent}
              />
            )}
            {hasSidePaneSession && (currentTicket || docModeActive) && (
              <DocumentDeliveryContext.Provider value={referenceDelivery}>
                <PaneErrorBoundary>
                  <TicketSidePane
                    projectId={projectCode ?? ''}
                    onActivate={activateReference}
                    ticketsPath={ticketsPath}
                    mainDocumentPath={docModeActive ? readerDocPath : mainCopyPath}
                    mainTicketKey={docModeActive ? undefined : currentTicket?.code}
                    hist={sidePaneState.hist}
                    hi={sidePaneState.hi}
                    visible={paneVisible}
                    scrolls={sidePaneState.scrolls}
                    titles={sidePaneState.titles}
                    onBack={backSidePane}
                    onForward={fwdSidePane}
                    onJump={jumpSidePane}
                    onDiscard={handlePaneDiscard}
                    onOpenInDocuments={openPaneDocInDocuments}
                    onScrollChange={captureSidePaneScroll}
                    onTitleKnown={handlePaneTitleKnown}
                    onLiveScroll={recordSidePaneLiveScroll}
                    getScrolls={getSidePaneScrolls}
                  />
                </PaneErrorBoundary>
              </DocumentDeliveryContext.Provider>
            )}
            {hasSidePaneSession && !paneVisible && (currentTicket || docModeActive) && (
              <SidePanePill title={sidePaneTitle || 'Document'} onReveal={revealSidePane} />
            )}
            <div className="ticket-side-pane__announcer" aria-live="polite">
              {sidePaneAnnouncement}
            </div>
          </DocumentDeliveryContext.Provider>
        </ModalBody>
      </Modal>

      {currentTicket && (
        <TraceGraphShell
          isOpen={isTraceGraphOpen}
          projectCode={projectCode ?? ''}
          ticketCode={currentTicket.code}
          onClose={closeTraceGraph}
        />
      )}
    </>
  )
}

export default TicketViewer
