import type { SubDocument } from '@mdt/domain-contracts'
import type { CSSProperties } from 'react'
import type { TypedEvent } from '../../services/eventBus'
import type { Ticket } from '../../types'
import type { PickerRow } from './ticketDocumentPickerRows'
import { AlertTriangle } from 'lucide-react'
import * as React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  getMarkdownDensity,
  MARKDOWN_DENSITY_CHANGE_EVENT,
  MARKDOWN_DENSITY_KEY,
} from '../../config/settingsPreferences'
import { useDocumentFileTimestamps } from '../../hooks/useDocumentFileTimestamps'
import { formatTicketPageTitle, PageTitlePriority, usePageTitle } from '../../hooks/usePageTitle'
import { cn } from '../../lib/utils'
import { buildDocumentPath, buildTicketPath, isTraceGraphHash, TRACE_GRAPH_HASH_FRAGMENT } from '../../routes'
import { useEventBus } from '../../services/eventBus'
import { extractDocumentFrontmatter } from '../../utils/documentFrontmatter'
import { filePathToApiPath } from '../../utils/subdocPathValidation'
import { processContentForDisplay } from '../../utils/titleExtraction'
import { DocumentDeliveryContext } from '../SmartLink/documentDelivery'
import { Modal, ModalBody, ModalCloseButton } from '../ui/Modal'
import { PaneErrorBoundary } from './PaneErrorBoundary'
import { ReaderHeader } from './ReaderHeader'
import { ReaderMainContent } from './ReaderMainContent'
import { ReaderMainToolbar } from './ReaderMainToolbar'
import { ReaderNavigatorContext, useReaderNavigatorController } from './readerNavigatorContext'
import { ReaderPaneSwitch } from './ReaderPaneSwitch'
import { deriveTicketContextLabel, findSubdocument, readerTargetFromRoute } from './readerTargets'
import { humanizePaneTitle } from './sidePaneDocs'
import { ROOT_DOCUMENT_PATH } from './subdocumentPath'
import { flattenPickerRows } from './ticketDocumentPickerRows'
import { projectRelativeTicketFile, ticketDocumentLabel, ticketOwnerFromPath } from './ticketReferencePaths'
import { SidePanePill, SplitDivider, TicketSidePane } from './TicketSidePane'
import { TraceGraphShell } from './TraceGraphShell'
import { useMainPaneRestoration, useMainPaneViewport } from './useMainPaneViewport'
import { useMainReaderNavigation, useReaderRouteVisits } from './useMainReaderNavigation'
import { useReaderChrome } from './useReaderChrome'
import { useReaderFrame } from './useReaderFrame'
import { useReaderPaneLayout } from './useReaderPaneLayout'
import { useReaderSourceSession } from './useReaderSourceSession'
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
  projectId?: string
  ticketError?: string | null
  /** Decoded ?doc= parameter while the route is the dedicated reader route. */
  readerDocPath?: string | null
  settingsOpen?: boolean
  onConfigureReaderPins?: (returnTarget: HTMLElement | null) => void
}

const TicketViewer: React.FC<TicketViewerProps> = ({ ticket, isOpen, onClose, ticketsPath, ticketError, readerDocPath, projectId, settingsOpen = false, onConfigureReaderPins }) => {
  const { projectCode, ticketKey: routeTicketKey } = useParams<{ projectCode: string, ticketKey: string }>()
  const location = useLocation()
  const navigate = useNavigate()
  const {
    currentTicket,
    ticketLoadError,
    refreshTicket,
    referenceSourceReady,
    docModeActive,
    docContent,
    docLoading,
    sessionProjectId,
    sidePane,
    readerActive,
    mainHistory,
  } = useReaderSourceSession({ ticket, isOpen, projectCode, projectId, routeTicketKey, readerDocPath })
  const committedMain = useMemo(() => readerTargetFromRoute(projectCode, routeTicketKey, readerDocPath, location.pathname, location.search), [projectCode, routeTicketKey, readerDocPath, location.pathname, location.search])
  const mainViewport = useMainPaneViewport(committedMain)
  const { columnRef: ticketColumnRef, readScroll: readMainScroll, getContainer: getMainScrollContainer, capture: captureMainScroll, restore: restoreMainScroll } = mainViewport
  const restoreCurrent = useCallback((top: number) => {
    if (committedMain)
      restoreMainScroll(top, committedMain)
  }, [committedMain, restoreMainScroll])
  const [markdownDensity, setMarkdownDensity] = useState(getMarkdownDensity)
  // MDT-174 hot-fix: Trace Graph open state is URL-synced via the reserved
  // `#trace` hash so the URL is a deep link into the graph view.
  const isTraceGraphOpen = isTraceGraphHash(location.hash)
  const [tabNavigationHeight, setTabNavigationHeight] = useState<number | null>(null)
  // TASK-12b — reader chrome: device-wide details disclosure (BR-1.16) and
  // the fullscreen/Restore frame toggle (BR-1.18, orthogonal, css-only fill).
  const repositoryDates = useDocumentFileTimestamps(projectCode ?? '', docModeActive ? docContent?.path : null)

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
  } = sidePane
  const navigator = useReaderNavigatorController()
  const frame = useReaderFrame(paneVisible, ticketColumnRef, readMainScroll, restoreCurrent)
  const { readerBody, attachReaderBody, fullscreen, toggleFullscreen, modalSplitStyle, measureSplitColumn, measureSplitBody, handleSplitResize, commitSplitPercent, resetSplitPercent } = frame
  const { compact, activePane, activateMain, activateReference } = useReaderPaneLayout(readerBody, isOpen || docModeActive, paneVisible, location.pathname)
  const hideSidePane = useCallback(() => {
    captureMainScroll()
    hideSidePaneSession()
  }, [hideSidePaneSession, captureMainScroll])
  const openDocumentWithTransfer = useCallback((filePath: string) => {
    activateReference()
    openSideDoc(filePath)
  }, [openSideDoc, activateReference])
  const openTicketBeside = useTicketReferenceDelivery(projectCode, ticketsPath, isOpen || docModeActive, sidePaneCurrentPath, openDocumentWithTransfer)
  const handlePaneTitleKnown = useCallback((path: string, title: string) => {
    recordSidePaneTitle(path, title)
  }, [recordSidePaneTitle])

  // Pill/announcement title — derived from the session's titles map, falling
  // back to the humanized basename until the document's H1 is known.
  const sidePaneTitle = sidePaneCurrentPath
    ? sidePaneState.titles[sidePaneCurrentPath] ?? humanizePaneTitle(sidePaneCurrentPath)
    : ''
  const { detailsExpanded, toggleDetails, sidePaneAnnouncement, handlePaneDiscard, announcePromotion } = useReaderChrome({ readerBody, navigator, isOpen, docModeActive, settingsOpen, isTraceGraphOpen, paneVisible, hasSidePaneSession, sidePaneTitle, hideSidePane, discardSidePane })
  const mainNavigation = useMainReaderNavigation({ projectCode, ticketsPath, history: mainHistory, readScroll: readMainScroll, restore: restoreMainScroll, navigate, activateMain })
  const promoteMain = mainNavigation.promote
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

  const openTraceGraph = useCallback(() => {
    navigate(location.pathname + location.search + TRACE_GRAPH_HASH_FRAGMENT, { replace: true })
  }, [location.pathname, location.search, navigate])

  const closeTraceGraph = useCallback(() => {
    navigate(location.pathname + location.search, { replace: true })
  }, [location.pathname, location.search, navigate])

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

  // The source/session coordinator owns the per-viewer-open history model;
  // this host applies locations through the navigation
  // authority (route navigation + selectPath) and restores entry scroll.
  const mainToolbarRef = useRef<HTMLDivElement>(null)

  // Capture-phase snapshots precede handler-driven navigation and DOM clamping.
  const captureReaderScroll = useCallback(() => {
    captureMainScroll()
    const paneScroller = document.querySelector<HTMLElement>('[data-testid="ticket-side-pane-scroll"]')
    if (paneScroller)
      captureSidePaneScroll(paneScroller.scrollTop)
  }, [captureMainScroll, captureSidePaneScroll])
  useReaderRouteVisits(readerActive, committedMain, mainHistory, mainViewport.readCapturedScroll, restoreMainScroll)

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
    promoteMain(sidePaneCurrentPath, promotedScroll, sessionProjectId)
    discardSidePane()
    announcePromotion()
  }, [paneVisible, sidePaneCurrentPath, sessionProjectId, promoteMain, discardSidePane, announcePromotion])

  const handleMainBack = mainNavigation.back
  const handleMainForward = mainNavigation.forward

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

  const openMainDocument = mainNavigation.openDocument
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

  const mainContentError = selectedPath === ROOT_DOCUMENT_PATH ? ticketLoadError : subdocError
  const parsedSubdocContent = useMemo(() => extractDocumentFrontmatter(subdocContent), [subdocContent])

  useMainPaneRestoration(mainViewport, {
    active: readerActive,
    target: committedMain,
    contentReady: docModeActive
      ? Boolean(docContent && docContent.path === readerDocPath && !docLoading)
      : Boolean(currentTicket?.code === routeTicketKey && selectedPath === committedMain?.path && !pendingPath && !subdocLoading),
    paneVisible,
    fullscreen,
  })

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
          refreshTicket()
            .then((fullTicket: Ticket | null) => {
              if (fullTicket) {
                handleSSEUpdate(fullTicket.subdocuments ?? [])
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
          refreshTicket()
            .then((fullTicket: Ticket | null) => {
              if (fullTicket) {
                handleSSEUpdate(fullTicket.subdocuments ?? [])
              }
            })
            .catch((err: Error) => console.error('Failed to refetch ticket after unlink:', err))
        }
        break
      }
    }
  }, [currentTicket, selectedPath, invalidateCache, invalidateAndRefetch, selectPath, projectCode, handleSSEUpdate, refreshTicket]))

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

  if (!currentTicket && !ticketError && !docModeActive && !(hasSidePaneSession && referenceSourceReady))
    return null

  const modalOpen = isOpen || docModeActive

  const ticketContentStyle = {
    '--prose-anchor-offset': liveSubdocs.length === 0 ? '0px' : `${tabNavigationHeight ?? 36}px`,
  } as CSSProperties

  return (
    <ReaderNavigatorContext.Provider value={navigator}>
      <Modal
        isOpen={modalOpen}
        onClose={handleViewerClose}
        size={paneVisible ? 'split' : 'xl'}
        className={cn('ticket-detail-modal', fullscreen && 'modal--viewport')}
        overlayClassName={cn('ticket-detail-overlay', paneVisible && 'ticket-detail-overlay--split', fullscreen && 'modal--viewport')}
        style={modalSplitStyle}
        onClickCapture={captureReaderScroll}
        closeOnEscape={!isTraceGraphOpen && !paneVisible && !navigator.activePane && !settingsOpen}
        closeOnOverlayClick={!isTraceGraphOpen && !navigator.activePane && !settingsOpen}
        data-testid="ticket-detail"
      >

        <ModalCloseButton
          onClose={handleViewerClose}
          aria-label="Close ticket viewer"
          data-testid="close-detail"
          className={cn('modal__close--absolute', paneVisible && 'modal__close--split')}
        />
        <ReaderHeader
          source={docModeActive ? { kind: 'repository', title: docContent?.title ?? humanizePaneTitle(readerDocPath ?? '') } : { kind: 'ticket', ticket: currentTicket }}
          projectCode={projectCode}
          trace={{ available: traceStoreAvailability.hasTraceStore, open: openTraceGraph }}
          fullscreen={fullscreen}
          toggleFullscreen={toggleFullscreen}
          detailsExpanded={detailsExpanded}
          toggleDetails={toggleDetails}
        />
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
                    <ReaderMainToolbar
                      showSourcePath={paneVisible || Boolean(subdocError) || (docModeActive && !docContent)}
                      source={{ kind: docModeActive ? 'repository' : 'ticket', key: `${projectCode}:${docModeActive ? readerDocPath : mainCopyPath}`, path: docModeActive ? readerDocPath ?? '' : mainCopyPath, label: docModeActive ? docContent?.title ?? humanizePaneTitle(readerDocPath ?? '') : mainDocLabel, title: docContent?.title, outlineLabel: docModeActive ? docContent?.title ?? 'Document' : mainDocLabel, outlineEnabled: docModeActive ? Boolean(docContent && !docContent.isHtml && !docLoading) : !isHtmlSubdoc && !subdocLoading && !pendingPath && !mainContentError }}
                      history={{ canBack: mainHistory.canBack, canFwd: mainHistory.canFwd, back: handleMainBack, forward: handleMainForward }}
                      toolbarRef={mainToolbarRef}
                      scrollContainer={getMainScrollContainer}
                      onOpenInDocuments={docModeActive ? openDocModeInDocuments : undefined}
                      onClose={paneVisible ? handleMainPaneClose : undefined}
                      navigation={docModeActive
                        ? null
                        : {
                            ownerKey: currentTicket?.code ?? '',
                            treeKnown: currentTicket?.subdocuments !== undefined && (liveSubdocs.length > 0 || subdocuments.length === 0),
                            sourceKey: `${projectCode}:${currentTicket?.code}`,
                            onConfigure: onConfigureReaderPins,
                            label: mainDocLabel,
                            rows: pickerRows,
                            selectedPath: mainPickerPath,
                            currentTagPath: mainPickerPath,
                            otherTagPath: refBesideRowPath,
                            onSelect: handlePickerSelect,
                            onOpenOpposite: handlePickerOpenBeside,
                            testIdPrefix: 'main-doc',
                          }}
                    />
                    <ReaderMainContent
                      showSourcePath={!paneVisible}
                      projectCode={projectCode}
                      ticketsPath={ticketsPath}
                      markdownDensity={markdownDensity}
                      source={docModeActive
                        ? { kind: 'repository', readerDocPath, docContent, docLoading, repositoryDates }
                        : { kind: 'ticket', currentTicket, isOpen, selectedPath, pendingPath, subdocLoading, subdocError: mainContentError, isHtmlSubdoc: Boolean(isHtmlSubdoc), selectedSubdoc, markdownSourcePath, mainCopyPath, activeTimestamps, parsedSubdocContent }}
                    />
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
            {hasSidePaneSession && referenceSourceReady && (
              <DocumentDeliveryContext.Provider value={referenceDelivery}>
                <PaneErrorBoundary>
                  <TicketSidePane
                    key={projectCode}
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
                    onConfigureReaderPins={onConfigureReaderPins}
                  />
                </PaneErrorBoundary>
              </DocumentDeliveryContext.Provider>
            )}
            {hasSidePaneSession && !paneVisible && referenceSourceReady && (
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
    </ReaderNavigatorContext.Provider>
  )
}

export default TicketViewer
