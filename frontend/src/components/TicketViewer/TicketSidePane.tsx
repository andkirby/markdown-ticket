import * as React from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { getMarkdownDensity, MARKDOWN_DENSITY_CHANGE_EVENT } from '@/config/settingsPreferences'
import { useDocumentFileTimestamps } from '../../hooks/useDocumentFileTimestamps'
import { useDocumentDelivery } from '../SmartLink/documentDelivery'
import { ReaderDocumentNavigation } from './ReaderDocumentNavigation'
import { ReaderDocumentOutline } from './ReaderDocumentOutline'
import { readerSelectedDocumentPath } from './readerDocumentShortcuts'
import { ReaderHistoryButton } from './ReaderHistoryButton'
import { ReaderPaneToolbar } from './ReaderPaneToolbar'
import { ReaderReferenceContent } from './ReaderReferenceContent'
import { humanizePaneTitle } from './sidePaneDocs'
import { flattenPickerRows } from './ticketDocumentPickerRows'
import { projectRelativeTicketFile, ticketDocumentLabel, ticketOwnerFromPath } from './ticketReferencePaths'
import { useReaderRecentDocuments } from './useReaderRecentDocuments'
import { useReferenceDocumentResource } from './useReferenceDocumentResource'
import { useReferencePaneViewport } from './useReferencePaneViewport'
import { useReferenceTicketDocuments } from './useReferenceTicketDocuments'

/**
 * @testid ticket-side-pane — the pane (aside) while visible
 * @testid ticket-side-pane-title — document title in the pane header
 * @testid ticket-side-pane-path — mono document path in the pane header (copy via shared copy-path-btn)
 * @testid ticket-side-pane-nav — floating history chip over the pane body
 * @testid ticket-side-pane-back — pane history back (in the floating chip)
 * @testid ticket-side-pane-forward — pane history forward (in the floating chip)
 * @testid ticket-side-pane-menu — right-click history menu on back/forward
 * @testid ticket-side-pane-menu-item — one history entry in that menu
 * @testid ticket-side-pane-close — discard session (×)
 * @testid ticket-side-pane-open-documents — hand-off to Documents view
 * @testid ticket-side-pane-back-to-ticket — overlay return control (narrow only)
 * @testid ticket-side-pane-scroll — pane scroll region
 * @testid ticket-side-pane-pill — reading pill while pane hidden
 * @testid ticket-side-pane-divider — draggable column divider (split only)
 */

interface TicketSidePaneProps {
  projectId: string
  /** Configured tickets path (project-relative) — derives a document's owner */
  ticketsPath?: string
  mainDocumentPath?: string | null
  mainTicketKey?: string
  /** Session history from useSidePane */
  hist: string[]
  hi: number
  visible: boolean
  scrolls: Record<string, number>
  /** Last-known document titles from the session (menu rows, no refetch) */
  titles: Record<string, string>
  /** Injectable for tests; defaults to the documents content endpoint */
  fetchContent?: (filePath: string) => Promise<string>
  onActivate?: () => void
  onBack: () => void
  onForward: () => void
  /** Jump to a history index (right-click menu); the stack is kept intact */
  onJump: (index: number) => void
  onDiscard: () => void
  onOpenInDocuments: (filePath: string) => void
  /** Scroll capture at navigation boundaries (pane scroll offset) */
  onScrollChange: (top: number) => void
  /** Title recording into the session (pill + menu rows without refetch) */
  onTitleKnown?: (path: string, title: string) => void
  /** Per-scroll-event live position recording (ref write, no re-render) */
  onLiveScroll?: (path: string, top: number) => void
  /** Live scroll map — restore reads the latest positions (C2) */
  getScrolls?: () => Record<string, number>
  onConfigureReaderPins?: (returnTarget: HTMLElement | null) => void
}

export const TicketSidePane: React.FC<TicketSidePaneProps> = ({
  projectId,
  ticketsPath,
  mainDocumentPath,
  mainTicketKey,
  hist,
  hi,
  visible,
  scrolls,
  titles,
  fetchContent,
  onActivate,
  onBack,
  onForward,
  onJump,
  onDiscard,
  onOpenInDocuments,
  onScrollChange,
  onTitleKnown,
  onLiveScroll,
  getScrolls,
  onConfigureReaderPins,
}) => {
  const [markdownDensity, setMarkdownDensity] = useState(getMarkdownDensity)
  // Reference picker (TASK-12a): scoped to the CURRENT document's owning
  // ticket — never the main ticket. Repository documents have no owner and
  // get no picker chevron (their world is reached via hand-off).
  // Picker selection rides the SAME delivery seam as document links (one
  // open-document authority; pushes reference history exactly like a click).
  const delivery = useDocumentDelivery()
  const onOpenDoc = delivery?.openDocument
  const currentPath = hist[hi] ?? null
  const { doc, loading, errorPath, displayedProjectId } = useReferenceDocumentResource({ projectId, currentPath, ticketsPath, fetchContent, onTitleKnown })
  const { scrollRef, headerRef, getOutlineScroll, handleFragmentClick, handleLiveScroll } = useReferencePaneViewport({ projectId, currentPath, displayedProjectId, displayedPath: doc?.path, visible, scrolls, getScrolls, onLiveScroll })
  const visibleIsTicket = Boolean(doc?.path && ticketsPath && ticketOwnerFromPath(doc.path, ticketsPath))
  const repositoryDates = useDocumentFileTimestamps(projectId, doc && !visibleIsTicket ? doc.path : null)

  const refOwner = useMemo(() => {
    const ticketCode = ticketsPath && currentPath ? ticketOwnerFromPath(currentPath, ticketsPath) : null
    return ticketCode ? { ticketCode } : null
  }, [ticketsPath, currentPath])

  const ownerTree = useReferenceTicketDocuments(projectId, refOwner?.ticketCode ?? null, visible)
  const ownerTicket = ownerTree.ticket

  const refRows = useMemo(() => flattenPickerRows(ownerTicket?.code === refOwner?.ticketCode ? ownerTicket?.subdocuments ?? [] : []), [ownerTicket, refOwner?.ticketCode])
  const refSelectedPath = useMemo(() => {
    if (!ticketsPath) {
      return null
    }
    if (ownerTicket?.filePath && projectRelativeTicketFile(ownerTicket.filePath, ticketsPath) === currentPath) {
      return 'main'
    }
    return refRows.find(row => row.filePath && `${ticketsPath}/${row.filePath}` === currentPath)?.path ?? null
  }, [ticketsPath, ownerTicket, currentPath, refRows])

  const recentPaths = useReaderRecentDocuments(
    `${projectId}:${refOwner?.ticketCode ?? ''}`,
    readerSelectedDocumentPath(refRows, refSelectedPath, refOwner?.ticketCode ?? ''),
  )

  const handleRefPick = useCallback((row: { path: string, filePath?: string }) => {
    if (!ticketsPath || !refOwner) {
      return
    }
    const target = row.path === 'main' && ownerTicket?.filePath
      ? projectRelativeTicketFile(ownerTicket.filePath, ticketsPath)
      : row.filePath
        ? `${ticketsPath}/${row.filePath}`
        : null
    if (target && onOpenDoc) {
      onOpenDoc(target)
    }
  }, [ticketsPath, refOwner, ownerTicket, onOpenDoc])

  useEffect(() => {
    const sync = () => setMarkdownDensity(getMarkdownDensity())
    window.addEventListener(MARKDOWN_DENSITY_CHANGE_EVENT, sync)
    return () => window.removeEventListener(MARKDOWN_DENSITY_CHANGE_EVENT, sync)
  }, [])

  if (!visible || !currentPath)
    return null

  const withCapture = (fn: () => void) => () => {
    if (scrollRef.current)
      onScrollChange(scrollRef.current.scrollTop)
    fn()
  }

  const jumpWithCapture = (index: number) => {
    if (scrollRef.current)
      onScrollChange(scrollRef.current.scrollTop)
    onJump(index)
  }

  const title = refOwner && ticketsPath ? ticketDocumentLabel(currentPath, ticketsPath) : doc?.title ?? humanizePaneTitle(currentPath)

  return (
    <aside
      className="ticket-side-pane"
      role="complementary"
      aria-label={`Document preview — ${title}`}
      data-testid="ticket-side-pane"
      onPointerDownCapture={onActivate}
      onFocusCapture={onActivate}
    >
      <ReaderPaneToolbar
        pane="reference"
        contentsControl={(
          <ReaderDocumentOutline
            key={`${projectId}:${doc?.path}`}
            pane="reference"
            documentLabel={title}
            sourceKey={`${projectId}:${doc?.path}`}
            scrollContainer={getOutlineScroll}
            enabled={Boolean(doc && !doc.isHtml)}
          />
        )}
        toolbarRef={headerRef}
        testId="ticket-side-pane-header"
        sourcePath={currentPath}
        pathTestId="ticket-side-pane-path"
        ownerKey={refOwner?.ticketCode !== mainTicketKey ? refOwner?.ticketCode : undefined}
        ownerTitle={doc?.title}
        onOpenInDocuments={!refOwner ? () => onOpenInDocuments(currentPath) : undefined}
        handoffTestId="ticket-side-pane-open-documents"
        onClose={withCapture(onDiscard)}
        closeTestId="ticket-side-pane-close"
        closeLabel="Close right pane"
        navigation={(
          <>
            <div className="ticket-side-pane__nav" role="group" aria-label="Reading history" data-testid="ticket-side-pane-nav">
              <ReaderHistoryButton direction="back" hist={hist} hi={hi} titles={titles} disabled={hi <= 0} onClick={withCapture(onBack)} onJumpEntry={jumpWithCapture} />
              <ReaderHistoryButton direction="forward" hist={hist} hi={hi} titles={titles} disabled={hi >= hist.length - 1} onClick={withCapture(onForward)} onJumpEntry={jumpWithCapture} />
            </div>
          </>
        )}
        documentControl={refOwner
          ? (
              <ReaderDocumentNavigation
                recentPaths={recentPaths}
                ownerKey={refOwner.ticketCode}
                sourceKey={`${projectId}:${refOwner.ticketCode}`}
                treeKnown={Boolean(ownerTicket)}
                loading={ownerTree.loading}
                loadError={ownerTree.error}
                onRetry={() => ownerTree.refresh(true)}
                onConfigure={onConfigureReaderPins}
                label={title}
                labelTestId="ticket-side-pane-title"
                rows={refRows}
                selectedPath={refSelectedPath}
                selectedFilePath={currentPath}
                currentTagPath={refSelectedPath}
                otherTagPath={ticketsPath && mainDocumentPath
                  ? ownerTicket?.filePath && projectRelativeTicketFile(ownerTicket.filePath, ticketsPath) === mainDocumentPath
                    ? 'main'
                    : refRows.find(row => row.filePath && projectRelativeTicketFile(row.filePath, ticketsPath) === mainDocumentPath)?.path
                  : null}
                pane="reference"
                onSelect={handleRefPick}
                onOpenOpposite={(row) => {
                  if (!ticketsPath)
                    return
                  const file = row.path === 'main' ? ownerTicket?.filePath : row.filePath
                  const target = file && projectRelativeTicketFile(file, ticketsPath)
                  if (target)
                    delivery?.openMainDocument?.(target)
                }}
                onOpen={() => ownerTree.refresh(true)}
                testIdPrefix="ref-doc"
              />
            )
          : <span className="reader-pane-toolbar__label" data-testid="ticket-side-pane-title" title={title}>{title}</span>}
      />
      <div className="ticket-side-pane__body">
        <div
          className="ticket-side-pane__scroll"
          ref={scrollRef}
          data-testid="ticket-side-pane-scroll"
          onScroll={handleLiveScroll}
          onClick={handleFragmentClick}
        >
          <ReaderReferenceContent projectId={projectId} currentPath={currentPath} doc={doc} loading={loading} errorPath={errorPath} markdownDensity={markdownDensity} repositoryDates={repositoryDates} />
        </div>
      </div>
    </aside>
  )
}

export { SidePanePill, SplitDivider } from './ReaderSplitControls'

export default TicketSidePane
