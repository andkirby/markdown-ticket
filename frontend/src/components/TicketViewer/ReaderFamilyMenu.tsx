import type { RefObject } from 'react'
import type { ReaderShortcut } from './readerDocumentShortcuts'
import type { PickerRow } from './ticketDocumentPickerRows'
import * as Popover from '@radix-ui/react-popover'
import { ArrowLeftToLine, ArrowRightToLine, Check } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { readerFamilyMenuItems } from './readerFamilyMenuItems'
import { navigateReaderFamilyMenu } from './readerFamilyMenuNavigation'

interface ReaderFamilyMenuProps {
  collection?: ReaderShortcut
  ownerKey: string
  pane: 'main' | 'reference'
  open: boolean
  anchor: RefObject<HTMLElement | null>
  restoreFocusRef: { current: boolean }
  restoreFocus: () => void
  setOpen: (open: boolean) => void
  selectedPath: string | null
  selectedFilePath?: string
  onSelect: (row: PickerRow) => void
  onOpenOpposite?: (row: PickerRow) => void
}

/**
 * @testid reader-family-menu — compact non-modal dropdown, data-pane identifies owner.
 * @testid reader-family-file — ordinary source-pane selection.
 * @testid reader-family-beside — separate opposite-pane delivery.
 * @testid reader-family-search — available only for families larger than eight files.
 */
export function ReaderFamilyMenu({ collection, ownerKey, pane, open, anchor, restoreFocusRef, restoreFocus, setOpen, selectedPath, selectedFilePath, onSelect, onOpenOpposite }: ReaderFamilyMenuProps) {
  const [needle, setNeedle] = useState('')
  const searchRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const items = collection ? readerFamilyMenuItems(collection, ownerKey, selectedPath, selectedFilePath) : []
  const query = needle.trim().toLocaleLowerCase()
  const filtered = items.filter(item => `${item.label} ${item.path} ${collection?.label}`.toLocaleLowerCase().includes(query))
  const Transfer = pane === 'main' ? ArrowRightToLine : ArrowLeftToLine
  const destination = pane === 'main' ? 'right' : 'left'
  useEffect(() => setNeedle(''), [open, collection?.relativePath])
  const select = (row: PickerRow, opposite = false) => {
    setOpen(false)
    if (opposite)
      onOpenOpposite?.(row)
    else onSelect(row)
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen} modal={false}>
      <Popover.Anchor virtualRef={anchor} />
      <Popover.Portal>
        <Popover.Content
          ref={panelRef}
          className="reader-family-menu"
          align="start"
          side="bottom"
          sideOffset={4}
          collisionPadding={8}
          data-testid="reader-family-menu"
          data-pane={pane}
          aria-labelledby={titleId}
          onKeyDown={event => navigateReaderFamilyMenu(event, searchRef.current, () => setNeedle(''))}
          onEscapeKeyDown={(event) => {
            event.stopPropagation()
            if (needle) {
              event.preventDefault()
              setNeedle('')
              searchRef.current?.focus()
            }
          }}
          onOpenAutoFocus={(event) => {
            event.preventDefault()
            const target = searchRef.current ?? panelRef.current?.querySelector<HTMLButtonElement>('[aria-current="page"]') ?? panelRef.current?.querySelector<HTMLButtonElement>('[data-testid="reader-family-file"]')
            target?.focus({ preventScroll: true })
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault()
            restoreFocus()
          }}
          onInteractOutside={(event) => {
            if (anchor.current?.contains(event.target as Node))
              event.preventDefault()
            else restoreFocusRef.current = false
          }}
        >
          <div className="reader-family-menu__title" id={titleId}>
            <span>{collection?.fullLabel}</span>
            <span className="reader-family-menu__count" aria-label={`${items.length} documents`}>{items.length}</span>
          </div>
          {items.length > 8 && <div className="reader-family-menu__search-wrap"><input ref={searchRef} type="search" className="reader-family-menu__search" aria-label="Find a family document" placeholder="Find a document…" value={needle} onChange={event => setNeedle(event.target.value)} data-testid="reader-family-search" /></div>}
          <ul className="reader-family-menu__list" aria-label={`${collection?.fullLabel} documents`}>
            {filtered.map(({ row, path, selected, label, showPath }) => (
              <li key={path} className="reader-family-menu__item" data-selected={selected || undefined}>
                <button type="button" className="reader-family-menu__file" title={`${ownerKey}/${path}`} aria-current={selected ? 'page' : undefined} data-testid="reader-family-file" onClick={() => select(row)}>
                  <span className="reader-family-menu__label">
                    <span>{label}</span>
                    {showPath && <span className="reader-family-menu__path">{path}</span>}
                  </span>
                  {selected && <Check aria-hidden="true" />}
                </button>
                {onOpenOpposite && <button type="button" className="reader-family-menu__beside" title={`Open ${label} in ${destination} pane`} aria-label={`Open ${label} in ${destination} pane`} data-testid="reader-family-beside" onClick={() => select(row, true)}><Transfer aria-hidden="true" /></button>}
              </li>
            ))}
            {filtered.length === 0 && <li className="reader-family-menu__empty">No matching documents</li>}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
