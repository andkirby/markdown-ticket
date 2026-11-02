import type { SubDocument } from '@mdt/shared/models/SubDocument'
import type { PaneDoc } from './sidePaneDocs'
import parse from 'html-react-parser'
import Prism from 'prismjs'
import * as React from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { DocumentMetadata } from '@/components/shared/DocumentMetadata'
import { getMarkdownDensity, getMarkdownDensityClass, MARKDOWN_DENSITY_CHANGE_EVENT } from '@/config/settingsPreferences'
import { useToast } from '@/hooks/useToast'
import { dataLayer } from '@/services/dataLayer'
import { useDocumentFileTimestamps } from '../../hooks/useDocumentFileTimestamps'
import HtmlSandboxViewer from '../DocumentsView/HtmlSandboxViewer'
import MarkdownContent from '../MarkdownContent'
import { useDocumentDelivery } from '../SmartLink/documentDelivery'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '../ui/context-menu'
import { ReaderDocumentOutline } from './ReaderDocumentOutline'
import { ReaderPaneToolbar } from './ReaderPaneToolbar'
import { fetchReferenceDocument, humanizePaneTitle, parseDocument } from './sidePaneDocs'
import { clampTicketColumnWidth } from './splitLayout'
import TicketDocumentPicker from './TicketDocumentPicker'
import { flattenPickerRows } from './ticketDocumentPickerRows'
import { projectRelativeTicketFile, ticketDocumentLabel, ticketOwnerFromPath } from './ticketReferencePaths'
import { useReferenceFragmentNavigation } from './useReferenceFragmentNavigation'
import 'prismjs/components/prism-yaml'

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
}

interface HistoryNavButtonProps {
  direction: 'back' | 'forward'
  hist: string[]
  hi: number
  titles: Record<string, string>
  disabled: boolean
  onClick: () => void
  /** Menu jump with the caller's scroll capture; the stack is kept intact */
  onJumpEntry: (index: number) => void
}

/**
 * One history control in the floating chip. Right-click opens the stack menu
 * for that direction (back = past entries nearest first, forward = future
 * entries in order); rows follow the documents nav-tree format — title over
 * mono file path. Left-click stays a single step.
 */
const HistoryNavButton: React.FC<HistoryNavButtonProps> = ({
  direction,
  hist,
  hi,
  titles,
  disabled,
  onClick,
  onJumpEntry,
}) => {
  const past = direction === 'back'
  const indices = past
    ? Array.from({ length: hi }, (_, k) => hi - 1 - k)
    : Array.from({ length: hist.length - 1 - hi }, (_, k) => hi + 1 + k)
  const testid = past ? 'ticket-side-pane-back' : 'ticket-side-pane-forward'
  const button = (
    <button
      type="button"
      className="reader-pane-toolbar__button"
      data-testid={testid}
      aria-label={past ? 'Back' : 'Forward'}
      title={indices.length > 0 ? `${past ? 'Back' : 'Forward'} — right-click for history` : past ? 'Back' : 'Forward'}
      disabled={disabled}
      onClick={onClick}
    >
      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d={past ? 'M15 18l-6-6 6-6' : 'M9 6l6 6-6 6'} />
      </svg>
    </button>
  )
  if (indices.length === 0)
    return button
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        {button}
      </ContextMenuTrigger>
      <ContextMenuContent
        data-testid="ticket-side-pane-menu"
        // The menu's Escape closes the menu ONLY: stop the key from reaching
        // the document-level Esc chain (which would tuck the pane too).
        onEscapeKeyDown={event => event.stopPropagation()}
      >
        {indices.map(index => (
          <ContextMenuItem
            key={hist[index]}
            className="ticket-side-pane__menu-item"
            data-testid="ticket-side-pane-menu-item"
            onSelect={() => onJumpEntry(index)}
          >
            <span className="ticket-side-pane__menu-title">{titles[hist[index]] ?? humanizePaneTitle(hist[index])}</span>
            <span className="ticket-side-pane__menu-path">{hist[index]}</span>
          </ContextMenuItem>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  )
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
}) => {
  const [doc, setDoc] = useState<PaneDoc | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorPath, setErrorPath] = useState<string | null>(null)
  const [markdownDensity, setMarkdownDensity] = useState(getMarkdownDensity)
  // Reference picker (TASK-12a): scoped to the CURRENT document's owning
  // ticket — never the main ticket. Repository documents have no owner and
  // get no picker chevron (their world is reached via hand-off).
  const [ownerTicket, setOwnerTicket] = useState<{ code: string, filePath?: string, subdocuments?: SubDocument[] } | null>(null)
  // Picker selection rides the SAME delivery seam as document links (one
  // open-document authority; pushes reference history exactly like a click).
  const delivery = useDocumentDelivery()
  const onOpenDoc = delivery?.openDocument
  // C8 (UAT r12): cached content is keyed by owning project first — the same
  // relative path in two projects is two documents, never shared content.
  const cacheRef = useRef(new Map<string, Map<string, PaneDoc>>())
  const projectCache = useCallback((projectId: string) => {
    let perProject = cacheRef.current.get(projectId)
    if (!perProject) {
      perProject = new Map()
      cacheRef.current.set(projectId, perProject)
    }
    return perProject
  }, [])
  const docRef = useRef<PaneDoc | null>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const getOutlineScroll = useCallback(() => scrollRef.current, [])
  const handleFragmentClick = useReferenceFragmentNavigation(`${projectId}:${doc?.path}`, visible)
  const notify = useToast()
  const currentPath = hist[hi] ?? null
  const visibleIsTicket = Boolean(doc?.path && ticketsPath && ticketOwnerFromPath(doc.path, ticketsPath))
  const repositoryDates = useDocumentFileTimestamps(projectId, doc && !visibleIsTicket ? doc.path : null)

  const applyDoc = useCallback((next: PaneDoc | null) => {
    docRef.current = next
    setDoc(next)
  }, [])

  const refOwner = useMemo(() => {
    const ticketCode = ticketsPath && currentPath ? ticketOwnerFromPath(currentPath, ticketsPath) : null
    return ticketCode ? { ticketCode } : null
  }, [ticketsPath, currentPath])

  const ownerRequestRef = useRef(0)
  useEffect(() => {
    ownerRequestRef.current += 1
    setOwnerTicket(null)
    return () => {
      ownerRequestRef.current += 1
    }
  }, [projectId, refOwner?.ticketCode])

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

  const handleRefPickerOpen = useCallback(() => {
    if (!refOwner || ownerTicket?.code === refOwner.ticketCode) {
      return
    }
    const version = ++ownerRequestRef.current
    dataLayer.fetchTicket(projectId, refOwner.ticketCode)
      .then((ticket) => {
        if (version !== ownerRequestRef.current)
          return
        setOwnerTicket(ticket ? { code: ticket.code, filePath: ticket.filePath, subdocuments: ticket.subdocuments } : null)
      })
      .catch(() => {
        if (version === ownerRequestRef.current)
          setOwnerTicket(null)
      })
  }, [refOwner, ownerTicket, projectId])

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

  const fetcher = useMemo(
    () => fetchContent ?? ((filePath: string) => fetchReferenceDocument(projectId, filePath, ticketsPath)),
    [fetchContent, projectId, ticketsPath],
  )

  useEffect(() => {
    const sync = () => setMarkdownDensity(getMarkdownDensity())
    window.addEventListener(MARKDOWN_DENSITY_CHANGE_EVENT, sync)
    return () => window.removeEventListener(MARKDOWN_DENSITY_CHANGE_EVENT, sync)
  }, [])

  useEffect(() => {
    if (!currentPath)
      return
    const cache = projectCache(projectId)
    const cached = cache.get(currentPath)
    if (cached) {
      applyDoc(cached)
      setErrorPath(null)
      onTitleKnown?.(currentPath, cached.title)
      return
    }
    let cancelled = false
    setLoading(true)
    fetcher(currentPath)
      .then((result) => {
        if (cancelled)
          return
        const parsed = typeof result === 'string' ? parseDocument(currentPath, result) : result
        // A late response may only ever populate its OWN project's cache;
        // it can never render into or pollute another project's context.
        projectCache(projectId).set(currentPath, parsed)
        applyDoc(parsed)
        setErrorPath(null)
        onTitleKnown?.(currentPath, parsed.title)
      })
      .catch(() => {
        // Edge-2: the session survives. With a previous document on screen,
        // a toast reports the failure and the previous document stays; with
        // nothing loaded, the pane shows an inline empty error state.
        if (cancelled)
          return
        setErrorPath(currentPath)
        if (docRef.current)
          notify.error(`Couldn’t load ${currentPath}`, { description: 'The document could not be read. Showing the previous document.' })
      })
      .finally(() => {
        if (!cancelled)
          setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [currentPath, projectId, fetcher, applyDoc, notify, onTitleKnown, projectCache])

  // Restore the per-entry scroll offset once the entry's content has painted.
  // Reads the LIVE scroll map — a background refresh re-render must never
  // snap the reader back to a stale position (C2).
  useEffect(() => {
    if (!visible || !currentPath)
      return
    const raf = requestAnimationFrame(() => {
      const el = scrollRef.current
      if (el)
        el.scrollTop = getScrolls?.()[currentPath] ?? scrolls[currentPath] ?? 0
    })
    return () => cancelAnimationFrame(raf)
  }, [visible, currentPath, doc, scrolls, getScrolls])

  // Live position tracking: per-event ref writes (no re-render), so the
  // restore above and the persistence always see the latest position.
  const handleLiveScroll = useCallback(() => {
    const el = scrollRef.current
    if (el && currentPath) {
      onLiveScroll?.(currentPath, el.scrollTop)
    }
  }, [currentPath, onLiveScroll])

  // Focus lands in the pane when it opens (interactions.md keyboard contract)
  useEffect(() => {
    if (visible)
      headerRef.current?.focus()
  }, [visible])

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
              <HistoryNavButton direction="back" hist={hist} hi={hi} titles={titles} disabled={hi <= 0} onClick={withCapture(onBack)} onJumpEntry={jumpWithCapture} />
              <HistoryNavButton direction="forward" hist={hist} hi={hi} titles={titles} disabled={hi >= hist.length - 1} onClick={withCapture(onForward)} onJumpEntry={jumpWithCapture} />
            </div>
          </>
        )}
        documentControl={refOwner
          ? (
              <TicketDocumentPicker
                label={title}
                labelTestId="ticket-side-pane-title"
                rows={refRows}
                selectedPath={refSelectedPath}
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
                onOpen={handleRefPickerOpen}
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
          {loading && !doc && <div className="ticket-side-pane__loading">Loading…</div>}
          {errorPath && !doc && (
            <div className="ticket-side-pane__empty" role="alert">
              <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              </svg>
              <div className="ticket-side-pane__empty-title">Couldn’t load this document</div>
              <div className="ticket-side-pane__empty-path" data-testid="ticket-side-pane-error-path">{errorPath}</div>
            </div>
          )}
          {doc && <DocumentMetadata projectId={projectId} sourcePath={doc.path} createdAt={doc.dateCreated ?? repositoryDates.createdAt} updatedAt={doc.lastModified ?? repositoryDates.updatedAt} />}
          {doc && !doc.isHtml && (
            <>
              {doc.frontmatter && (
                <details className="document-frontmatter">
                  <summary className="document-frontmatter__summary">Frontmatter</summary>
                  <pre className="document-frontmatter__code language-yaml">
                    <code className="language-yaml">
                      {parse(Prism.highlight(doc.frontmatter, Prism.languages.yaml, 'yaml'))}
                    </code>
                  </pre>
                </details>
              )}
              <MarkdownContent
                markdown={doc.body}
                currentProject={projectId}
                sourcePath={currentPath}
                className={`prose prose--document dark:prose-invert ${getMarkdownDensityClass(markdownDensity)}`}
              />
            </>
          )}
          {doc && doc.isHtml && (
            <div className="ticket-side-pane__html">
              <HtmlSandboxViewer projectId={projectId} filePath={currentPath} />
            </div>
          )}
        </div>
      </div>
    </aside>
  )
}

interface SidePanePillProps {
  title: string
  onReveal: () => void
}

export const SidePanePill: React.FC<SidePanePillProps> = ({ title, onReveal }) => (
  <button
    type="button"
    className="ticket-side-pane__pill"
    data-testid="ticket-side-pane-pill"
    aria-label={`Show ${title} side pane`}
    onClick={onReveal}
  >
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M14 2v6h6" />
    </svg>
    <span className="ticket-side-pane__pill-label">Reading</span>
    <span className="ticket-side-pane__pill-title">{title}</span>
    <span className="ticket-side-pane__pill-show">Show&nbsp;›</span>
  </button>
)

interface SplitDividerProps {
  /** Measured ticket-column width, read at drag/keyboard start */
  measureColumn: () => number
  /** Split body (row) width, for clamping */
  measureBody: () => number
  onResize: (widthPx: number) => void
  /** Persistence commit point: drag end and each arrow nudge */
  onCommit: () => void
  onReset: () => void
}

/**
 * The draggable wall between the ticket column and the pane. Pointer drag,
 * ArrowLeft/ArrowRight (±32px), double-click resets to the CSS default.
 * The host persists the wall position at commit points (config/sidePaneLayout).
 */
export const SplitDivider: React.FC<SplitDividerProps> = ({ measureColumn, measureBody, onResize, onCommit, onReset }) => {
  const dragRef = useRef<{ pointerId: number, startX: number, startWidth: number } | null>(null)

  const beginDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0)
      return
    const startWidth = measureColumn()
    if (!startWidth)
      return
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startWidth }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.classList.add('is-dragging')
    document.body.classList.add('ticket-side-pane--resizing')
  }

  const moveDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId)
      return
    onResize(clampTicketColumnWidth(drag.startWidth + event.clientX - drag.startX, measureBody()))
  }

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current)
      return
    dragRef.current = null
    event.currentTarget.classList.remove('is-dragging')
    document.body.classList.remove('ticket-side-pane--resizing')
    onCommit()
  }

  const nudge = (delta: number) => () => {
    onResize(clampTicketColumnWidth(measureColumn() + delta, measureBody()))
    onCommit()
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize ticket and document columns"
      tabIndex={0}
      className="ticket-side-pane__divider"
      data-testid="ticket-side-pane-divider"
      title="Drag to resize · double-click to reset"
      onPointerDown={beginDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={onReset}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          nudge(-32)()
        }
        else if (event.key === 'ArrowRight') {
          event.preventDefault()
          nudge(32)()
        }
      }}
    />
  )
}

export default TicketSidePane
