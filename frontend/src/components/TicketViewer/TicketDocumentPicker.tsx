import type { PickerRow } from './ticketDocumentPickerRows'
import * as Popover from '@radix-ui/react-popover'
import { useCallback, useMemo, useRef, useState } from 'react'
import { navigateDocumentPicker } from './ticketDocumentPickerNavigation'
import { TicketDocumentPickerRow } from './TicketDocumentPickerRow'
import { filterPickerRows, MAIN_ROW } from './ticketDocumentPickerRows'

/**
 * MDT-248 UAT r12 (TASK-12a) — searchable ticket-document tree picker.
 *
 * Replaces the folder-depth tab rows: one picker anchored to the pane's
 * document title. A name selects that document IN THAT PANE; both pickers
 * expose an explicit directional action to open the source in the opposite
 * pane (BR-1.13/BR-1.22). Folder activation expands/collapses — no toolbar rows. Search
 * filters names and relative paths, keeps folder ancestry, and offers a
 * clear action on no match. Escape dismisses the picker first and returns
 * focus to the trigger (C3 layering).
 */

interface TicketDocumentPickerProps {
  /** Current document title shown in the trigger */
  label: string
  /** Optional source key shown smaller next to the label (reference owner) */
  sourceLabel?: string
  rows: PickerRow[]
  selectedPath: string | null
  /** Row path displayed in THIS pane (gets the "Main pane"/"Beside" tag) */
  currentTagPath?: string | null
  /** Row path displayed in the OTHER pane (gets the opposite tag) */
  otherTagPath?: string | null
  onSelect: (row: PickerRow) => void
  /** Open this source in the opposite pane, retaining the current document. */
  onOpenOpposite?: (row: PickerRow) => void
  /** Lazily fired when the panel opens (e.g. fetch the owner's subdocuments) */
  onOpen?: () => void
  /** Test id applied to the trigger's label span (pane title contract) */
  labelTestId?: string
  /** Test id prefix: 'main-doc' | 'ref-doc' */
  testIdPrefix: string
  pane?: 'main' | 'reference'
}
export function TicketDocumentPicker({
  label,
  sourceLabel,
  rows,
  selectedPath,
  currentTagPath,
  otherTagPath,
  onSelect,
  onOpenOpposite,
  onOpen,
  labelTestId,
  testIdPrefix,
  pane = 'main',
}: TicketDocumentPickerProps) {
  const [open, setOpen] = useState(false)
  const [needle, setNeedle] = useState('')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const allRows = useMemo(() => [MAIN_ROW, ...rows], [rows])
  const visibleRows = useMemo(() => filterPickerRows(allRows, needle), [allRows, needle])

  // Auto-expand folders on the path to the current selection.
  const expandedForSelection = useMemo(() => {
    const expanded = new Set<string>()
    const index = allRows.findIndex(row => row.path === selectedPath)
    let depth = allRows[index]?.depth ?? 0
    for (let i = index - 1; i >= 0 && depth > 0; i--) {
      if (allRows[i].kind === 'folder' && allRows[i].depth < depth) {
        expanded.add(allRows[i].path)
        depth = allRows[i].depth
      }
    }
    return expanded
  }, [selectedPath, allRows])

  const [expandedOverrides, setExpandedOverrides] = useState<Map<string, boolean>>(() => new Map())
  const isExpanded = useCallback((row: PickerRow) => {
    return expandedOverrides.get(row.path) ?? expandedForSelection.has(row.path)
  }, [expandedOverrides, expandedForSelection])

  const toggleFolder = useCallback((path: string) => {
    setExpandedOverrides((prev) => {
      const next = new Map(prev)
      const current = next.get(path) ?? expandedForSelection.has(path)
      next.set(path, !current)
      return next
    })
  }, [expandedForSelection])

  // Collapsed folders hide their whole subtree (BR-1.13 expand/collapse).
  const displayRows = useMemo(() => {
    if (needle.trim())
      return visibleRows
    const out: PickerRow[] = []
    let collapseBelowDepth: number | null = null
    for (const row of visibleRows) {
      if (collapseBelowDepth !== null) {
        if (row.depth > collapseBelowDepth) {
          continue
        }
        collapseBelowDepth = null
      }
      out.push(row)
      if (row.kind === 'folder' && !isExpanded(row)) {
        collapseBelowDepth = row.depth
      }
    }
    return out
  }, [visibleRows, isExpanded, needle])

  const close = useCallback(() => {
    setOpen(false)
    setNeedle('')
    triggerRef.current?.focus()
  }, [])

  const tag = (row: PickerRow): 'current' | 'other' | null => {
    if (row.path === (currentTagPath ?? selectedPath)) {
      return 'current'
    }
    if (otherTagPath && (row.path === otherTagPath || (row.path === MAIN_ROW.path && otherTagPath === MAIN_ROW.path))) {
      return 'other'
    }
    return null
  }

  return (
    <Popover.Root
      open={open}
      onOpenChange={(next) => {
        if (next)
          onOpen?.()
        else setNeedle('')
        setOpen(next)
      }}
    >
      <div className="ticket-doc-picker" data-testid={`${testIdPrefix}-picker`}>
        <Popover.Trigger asChild>
          <button
            type="button"
            ref={triggerRef}
            className="ticket-doc-picker__trigger"
            data-testid={`${testIdPrefix}-picker-trigger`}
            aria-haspopup="tree"
            aria-expanded={open}
            title="Switch document"
          >
            <span className="ticket-doc-picker__label" data-testid={labelTestId}>{label}</span>
            {sourceLabel && <span className="ticket-doc-picker__source">{sourceLabel}</span>}
            <svg className="ticket-doc-picker__chevron" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d={open ? 'M18 15l-6-6-6 6' : 'M6 9l6 6 6-6'} />
            </svg>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            ref={panelRef}
            className="ticket-doc-picker__panel"
            data-testid={`${testIdPrefix}-picker-panel`}
            align="start"
            sideOffset={4}
            collisionPadding={8}
            onKeyDown={event => navigateDocumentPicker(event, { panel: panelRef.current, open, needle, close })}
            onEscapeKeyDown={(event) => {
              event.stopPropagation()
              close()
            }}
            onOpenAutoFocus={(event) => {
              event.preventDefault()
              searchRef.current?.focus()
            }}
          >
            <div className="ticket-doc-picker__search-wrap">
              <input
                ref={searchRef}
                type="text"
                className="ticket-doc-picker__search"
                data-testid={`${testIdPrefix}-picker-search`}
                placeholder="Find a document…"
                aria-label="Find a ticket document"
                value={needle}
                onChange={event => setNeedle(event.target.value)}
              />
            </div>
            {visibleRows.length === 0
              ? (
                  <div className="ticket-doc-picker__empty" data-testid={`${testIdPrefix}-picker-empty`}>
                    <span>No matching documents</span>
                    <button type="button" className="ticket-doc-picker__clear" onClick={() => setNeedle('')}>Clear search</button>
                  </div>
                )
              : (
                  <ul className="ticket-doc-picker__list" role="tree" aria-label="Ticket documents">
                    {displayRows.map(row => (
                      <TicketDocumentPickerRow
                        key={row.path}
                        row={row}
                        selected={row.path === selectedPath}
                        expanded={Boolean(needle.trim()) || isExpanded(row)}
                        tag={tag(row)}
                        pane={pane}
                        testIdPrefix={testIdPrefix}
                        onToggle={() => toggleFolder(row.path)}
                        onSelect={() => {
                          onSelect(row)
                          close()
                        }}
                        onOpenOpposite={onOpenOpposite
                          ? () => {
                              onOpenOpposite(row)
                              close()
                            }
                          : undefined}
                      />
                    ))}
                  </ul>
                )}
          </Popover.Content>
        </Popover.Portal>
      </div>
    </Popover.Root>
  )
}

export default TicketDocumentPicker
