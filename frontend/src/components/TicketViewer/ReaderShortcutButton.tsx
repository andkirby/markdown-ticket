import type { ReaderShortcut } from './readerDocumentShortcuts'
import type { PickerRow } from './ticketDocumentPickerRows'
import { ChevronDown, Pin } from 'lucide-react'
import { Tab, TabRow } from '../ui/Tab'

export function ReaderShortcutButton({ item, active, expanded, pane, labelTestId, labelLimit, onActivate }: {
  item: ReaderShortcut
  active: boolean
  expanded?: boolean
  pane: 'main' | 'reference'
  labelTestId?: string
  labelLimit?: 'regular' | 'short'
  onActivate: (target: HTMLButtonElement) => void
}) {
  const grouped = (item.members?.length ?? 0) > 1
  return (
    <Tab
      labelLimit={labelLimit}
      labelTestId={active ? labelTestId : undefined}
      suffix={grouped && <ChevronDown />}
      data-shortcut-path={item.row.path}
      aria-current={active ? 'page' : undefined}
      title={`${item.fullLabel} · ${item.relativePath}`}
      aria-label={grouped ? `${item.fullLabel} documents in ${pane === 'main' ? 'left' : 'right'} pane · ${item.label}` : `Open ${item.fullLabel} (${item.relativePath}) in ${pane === 'main' ? 'left' : 'right'} pane`}
      aria-haspopup={grouped && expanded !== undefined ? 'dialog' : undefined}
      aria-expanded={grouped ? expanded : undefined}
      onClick={event => onActivate(event.currentTarget)}
    >
      {item.label}
    </Tab>
  )
}

/** Recover saved shortcuts that did not fit in the invoking toolbar. */
export function ReaderOverflowPins({ items, pane, onGroup, onSelect }: {
  items: ReaderShortcut[]
  pane: 'main' | 'reference'
  onGroup: (item: ReaderShortcut) => void
  onSelect: (row: PickerRow) => void
}) {
  return (
    <section className="reader-doc-navigator__pinned" aria-label="Pinned documents">
      <Pin className="reader-doc-navigator__pin-icon" aria-hidden="true" />
      <TabRow flow="wrap" embedded>
        {items.map(item => (
          <ReaderShortcutButton
            key={item.relativePath}
            item={item}
            pane={pane}
            active={false}
            onActivate={() => {
              if ((item.members?.length ?? 0) > 1)
                onGroup(item)
              else
                onSelect(item.row)
            }}
          />
        ))}
      </TabRow>
    </section>
  )
}
