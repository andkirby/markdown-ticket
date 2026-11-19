import type { PickerRow } from './ticketDocumentPickerRows'
import { ArrowLeftToLine, ArrowRightToLine, ChevronDown, ChevronRight } from 'lucide-react'
import { readerTicketRelativePath } from './readerDocumentShortcuts'
import { ticketRelativeDocumentLabel } from './ticketReferencePaths'

interface PickerRowProps {
  row: PickerRow
  ownerKey?: string | undefined
  selected: boolean
  expanded: boolean
  tag: 'current' | 'other' | null
  pane: 'main' | 'reference'
  testIdPrefix: string
  onToggle: () => void
  onSelect: () => void
  onOpenOpposite?: () => void
}

/** One source-aware tree row; selection and navigation stay with the picker owner. */
export function TicketDocumentPickerRow({ row, ownerKey, selected, expanded, tag, pane, testIdPrefix, onToggle, onSelect, onOpenOpposite }: PickerRowProps) {
  const TransferIcon = pane === 'main' ? ArrowRightToLine : ArrowLeftToLine
  const destination = pane === 'main' ? 'right' : 'left'
  const relativePath = readerTicketRelativePath(row, ownerKey ?? row.filePath?.split('/')[0] ?? '')
  const name = row.path === 'main' ? 'Main' : ticketRelativeDocumentLabel(row.kind === 'folder' ? row.name : relativePath)
  const Chevron = expanded ? ChevronDown : ChevronRight
  const disclosure = (
    <button type="button" className="ticket-doc-picker__folder ticket-doc-picker__disclosure" aria-label={`${expanded ? 'Collapse' : 'Expand'} ${name}`} aria-expanded={expanded} onClick={onToggle}>
      <Chevron className="ticket-doc-picker__chevron" aria-hidden="true" />
    </button>
  )
  return (
    <li
      className="ticket-doc-picker__item"
      style={{ paddingInlineStart: `calc(${row.depth} * var(--gap-md))` }}
      data-testid={`${testIdPrefix}-picker-row`}
      data-doc-name={row.name}
      data-doc-path={row.path}
      data-selected={selected ? 'true' : undefined}
      role="none"
    >
      {row.kind === 'folder'
        ? (
            <button
              type="button"
              className="ticket-doc-picker__folder"
              role="treeitem"
              aria-level={row.depth + 1}
              aria-expanded={expanded}
              onClick={onToggle}
            >
              <svg className="ticket-doc-picker__chevron" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d={expanded ? 'M6 9l6 6 6-6' : 'M9 6l6 6-6 6'} />
              </svg>
              <span className="ticket-doc-picker__name">{name}</span>
              <span className="ticket-doc-picker__count">{row.fileCount}</span>
            </button>
          )
        : (
            <>
              {row.disclosurePath && disclosure}
              <button
                type="button"
                className="ticket-doc-picker__file"
                role="treeitem"
                aria-level={row.depth + 1}
                title={row.filePath ?? row.path}
                aria-selected={selected}
                aria-expanded={row.disclosurePath ? expanded : undefined}
                data-selected={selected ? '' : undefined}
                onClick={onSelect}
              >
                <span className="ticket-doc-picker__file-label">
                  <span className="ticket-doc-picker__name">{name}</span>
                  {row.filePath && relativePath.includes('/') && <span className="ticket-doc-picker__path">{relativePath}</span>}
                </span>
                {selected && <span className="ticket-doc-picker__check" aria-hidden="true">✓</span>}
                {tag === 'current' && <span className="ticket-doc-picker__tag">{pane === 'main' ? 'Main pane' : 'Beside'}</span>}
                {tag === 'other' && <span className="ticket-doc-picker__tag">{pane === 'main' ? 'Beside' : 'Main pane'}</span>}
                {row.disclosurePath && <span className="ticket-doc-picker__count">{row.fileCount}</span>}
              </button>
              {onOpenOpposite && (
                <button
                  type="button"
                  className="ticket-doc-picker__beside"
                  data-testid={`${testIdPrefix}-picker-beside`}
                  data-doc-name={row.name}
                  title={`Open ${name} in ${destination} pane`}
                  aria-label={`Open ${row.filePath ?? row.name} in ${destination} pane`}
                  onClick={onOpenOpposite}
                >
                  <TransferIcon aria-hidden="true" />
                </button>
              )}
            </>
          )}
    </li>
  )
}
