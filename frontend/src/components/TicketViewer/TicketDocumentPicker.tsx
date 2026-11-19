import type { ReaderShortcut } from './readerDocumentShortcuts'
import type { PickerRow } from './ticketDocumentPickerRows'
import { ChevronsDownUp, ChevronsUpDown } from 'lucide-react'
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Modal, ModalCloseButton } from '../ui/Modal'
import { useReaderNavigator } from './readerNavigatorContext'
import { ReaderPinnedShortcuts } from './ReaderShortcutButton'
import { navigateDocumentPicker, trapDocumentPickerTab } from './ticketDocumentPickerNavigation'
import { TicketDocumentPickerRow } from './TicketDocumentPickerRow'
import { MAIN_ROW } from './ticketDocumentPickerRows'
import { useReaderNavigatorLayout } from './useReaderNavigatorLayout'
import { useReaderNavigatorCollection } from './useReaderPinCollection'
import { useTicketDocumentPickerTree } from './useTicketDocumentPickerTree'

export interface TicketDocumentPickerProps {
  label: string
  sourceLabel?: string
  sourceKey?: string
  rows: PickerRow[]
  selectedPath: string | null
  currentTagPath?: string | null
  otherTagPath?: string | null
  onSelect: (row: PickerRow) => void
  onOpenOpposite?: (row: PickerRow) => void
  onOpen?: () => void
  labelTestId?: string
  testIdPrefix: string
  pane?: 'main' | 'reference'
  loading?: boolean
  loadError?: string | null
  onRetry?: () => void
  treeKnown?: boolean
  pinShortcuts?: ReaderShortcut[]
  onConfigure?: (returnTarget: HTMLElement | null) => void
}

/**
 * One source-bound collection dialog; toolbar owns current identity.
 * @testid main-doc-picker-trigger / ref-doc-picker-trigger — All documents.
 * @testid main-doc-picker-panel / ref-doc-picker-panel — dialog content.
 */
export function TicketDocumentPicker({ sourceLabel, sourceKey, rows, selectedPath, currentTagPath, otherTagPath, onSelect, onOpenOpposite, onOpen, testIdPrefix, pane = 'main', loading = false, loadError, onRetry, treeKnown = true, pinShortcuts = [], onConfigure }: TicketDocumentPickerProps) {
  const { open, setOpen } = useReaderNavigator(pane)
  const [needle, setNeedle] = useState('')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const qualifiedSource = sourceKey ?? sourceLabel
  const previousSourceRef = useRef(qualifiedSource)
  const openRef = useRef(open)
  const restoreFocusRef = useRef(false)
  openRef.current = open
  const close = useCallback(() => {
    restoreFocusRef.current = true
    setOpen(false)
    setNeedle('')
  }, [setOpen])
  const { collection, setCollectionKey } = useReaderNavigatorCollection(pinShortcuts, open, close)
  const titleId = useId()
  const layout = useReaderNavigatorLayout(open, triggerRef)
  const allRows = useMemo(() => collection?.collectionRows ?? [MAIN_ROW, ...rows], [rows, collection])
  const aliasedRows = useMemo(() => {
    const aliases = new Map(pinShortcuts.flatMap(item => (item.members ?? [item.row]).map(row => [row.path, item.label] as const)))
    return allRows.map(row => ({ ...row, searchAlias: aliases.get(row.path) }))
  }, [allRows, pinShortcuts])
  const { visibleRows, displayRows, isExpanded, toggleFolder, setAllExpanded, revealSelection, reset } = useTicketDocumentPickerTree(aliasedRows, selectedPath, needle)
  const bulkDisabled = Boolean(needle.trim()) || loading || !treeKnown
  useEffect(() => {
    if (open || !restoreFocusRef.current)
      return
    restoreFocusRef.current = false
    const frame = requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }))
    return () => cancelAnimationFrame(frame)
  }, [open])
  useEffect(() => {
    if (previousSourceRef.current !== qualifiedSource) {
      previousSourceRef.current = qualifiedSource
      if (open)
        setOpen(false)
      setNeedle('')
      setCollectionKey(null)
      reset()
    }
  }, [qualifiedSource, open, setOpen, setCollectionKey, reset])
  useEffect(() => () => {
    if (openRef.current)
      setOpen(false)
  }, [setOpen])
  useLayoutEffect(() => {
    if (open)
      searchRef.current?.focus()
  }, [open])
  // Only this list moves: scrollIntoView could also move the background reader.
  useLayoutEffect(() => {
    if (!open)
      return
    const scroll = scrollRef.current
    const selected = scroll?.querySelector<HTMLElement>('[data-selected="true"]')
    if (!scroll || !selected)
      return
    const listBox = scroll.getBoundingClientRect()
    const rowBox = selected.getBoundingClientRect()
    if (rowBox.top < listBox.top)
      scroll.scrollTop -= listBox.top - rowBox.top
    else if (rowBox.bottom > listBox.bottom)
      scroll.scrollTop += rowBox.bottom - listBox.bottom
  }, [open, displayRows])

  function tag(row: PickerRow): 'current' | 'other' | null {
    if (row.path === (currentTagPath ?? selectedPath))
      return 'current'
    return otherTagPath === row.path ? 'other' : null
  }

  function select(row: PickerRow) {
    onSelect(row)
    close()
  }

  function compare(row: PickerRow) {
    onOpenOpposite?.(row)
    close()
  }

  function configure() {
    setOpen(false)
    onConfigure?.(triggerRef.current)
  }

  function clearSearch() {
    setNeedle('')
    revealSelection()
  }

  return (
    <div className="ticket-doc-picker" data-testid={`${testIdPrefix}-picker`}>
      <button
        type="button"
        ref={triggerRef}
        className="ticket-doc-picker__trigger"
        data-testid={`${testIdPrefix}-picker-trigger`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`All documents for ${sourceLabel ?? 'this ticket'} in ${pane === 'main' ? 'left' : 'right'} pane`}
        onClick={() => {
          onOpen?.()
          setCollectionKey(null)
          setNeedle('')
          revealSelection()
          setOpen(true)
        }}
      >
        All documents
        {treeKnown && <span className="ticket-doc-picker__count" aria-hidden="true">{rows.filter(row => row.kind === 'file').length + 1}</span>}
      </button>
      <Modal isOpen={open} onClose={close} closeOnEscape={false} size="lg" className="reader-doc-navigator" overlayClassName="reader-doc-navigator-overlay" style={layout.style} data-sheet={layout.sheet || undefined} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div
          ref={panelRef}
          className="reader-doc-navigator__content"
          data-testid={`${testIdPrefix}-picker-panel`}
          onKeyDown={(event) => {
            if (trapDocumentPickerTab(event, panelRef.current))
              return
            navigateDocumentPicker(event, { panel: panelRef.current, open, needle, close })
          }}
        >
          <header className="reader-doc-navigator__header">
            <h2 id={titleId}>
              {collection ? `${collection.fullLabel} documents` : 'Documents'}
              {' '}
              ·
              {' '}
              <span className="ticket-key">{sourceLabel ?? 'Ticket'}</span>
              {' · '}
              {pane === 'main' ? 'Left pane' : 'Right pane'}
            </h2>
            <ModalCloseButton onClose={close} aria-label="Close documents" data-testid={`${testIdPrefix}-picker-close`} />
          </header>
          <div className="ticket-doc-picker__search-wrap">
            <input ref={searchRef} type="text" className="ticket-doc-picker__search" data-testid={`${testIdPrefix}-picker-search`} placeholder="Find a document…" aria-label="Find a ticket document" value={needle} onChange={event => setNeedle(event.target.value)} />
            <button type="button" className="reader-pane-toolbar__button" title="Expand all folders" aria-label="Expand all folders" disabled={bulkDisabled} onClick={() => setAllExpanded(true)}><ChevronsUpDown aria-hidden="true" /></button>
            <button type="button" className="reader-pane-toolbar__button" title="Collapse all folders" aria-label="Collapse all folders" disabled={bulkDisabled} onClick={() => setAllExpanded(false)}><ChevronsDownUp aria-hidden="true" /></button>
          </div>
          <div className="reader-doc-navigator__scroll" ref={scrollRef}>
            {loading && <p className="reader-doc-navigator__status" role="status">Loading documents…</p>}
            {loadError && (
              <div className="reader-doc-navigator__status" role="alert">
                {loadError}
                {onRetry && <button type="button" className="ticket-doc-picker__clear" onClick={onRetry}>Retry</button>}
              </div>
            )}
            {treeKnown && (
              <>
                {!collection && !needle.trim() && pinShortcuts.length > 0 && (
                  <ReaderPinnedShortcuts
                    items={pinShortcuts}
                    selectedPath={selectedPath}
                    pane={pane}
                    onSelect={select}
                    onGroup={(item) => {
                      setNeedle('')
                      reset()
                      setCollectionKey(item.relativePath)
                    }}
                  />
                )}
                {visibleRows.length === 0 && (
                  <div className="ticket-doc-picker__empty" data-testid={`${testIdPrefix}-picker-empty`}>
                    <span>No matching documents</span>
                    <button type="button" className="ticket-doc-picker__clear" onClick={clearSearch}>Clear search</button>
                  </div>
                )}
                <ul className="ticket-doc-picker__list" role="tree" aria-label="Ticket documents">
                  {displayRows.map(row => (
                    <TicketDocumentPickerRow
                      key={row.path}
                      row={row}
                      ownerKey={sourceLabel}
                      selected={row.path === selectedPath}
                      expanded={Boolean(needle.trim()) || isExpanded(row)}
                      tag={tag(row)}
                      pane={pane}
                      testIdPrefix={testIdPrefix}
                      onToggle={() => toggleFolder(row.disclosurePath ?? row.path)}
                      onSelect={() => select(row)}
                      onOpenOpposite={onOpenOpposite ? () => compare(row) : undefined}
                    />
                  ))}
                </ul>
              </>
            )}
          </div>
          <footer className="reader-doc-navigator__footer">
            <span>{treeKnown ? `${allRows.filter(row => row.kind === 'file').length} documents` : 'Ticket documents'}</span>
            {collection && (
              <button
                type="button"
                className="ticket-doc-picker__clear"
                onClick={() => {
                  setNeedle('')
                  reset()
                  setCollectionKey(null)
                }}
              >
                All documents
              </button>
            )}
            {onConfigure && <button type="button" className="ticket-doc-picker__clear" data-testid={`${testIdPrefix}-configure-pins`} onClick={configure}>Configure pinned tabs</button>}
          </footer>
        </div>
      </Modal>
    </div>
  )
}

export default TicketDocumentPicker
