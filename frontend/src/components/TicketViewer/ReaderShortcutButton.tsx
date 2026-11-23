import type { ReaderShortcut } from './readerDocumentShortcuts'
import type { PickerRow } from './ticketDocumentPickerRows'
import { ChevronDown } from 'lucide-react'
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
      aria-haspopup={grouped ? 'dialog' : undefined}
      aria-expanded={grouped ? Boolean(expanded) : undefined}
      onClick={event => onActivate(event.currentTarget)}
    >
      {item.label}
    </Tab>
  )
}

/** Pinned entry points in the full collection; family activation keeps one dialog. */
export function ReaderPinnedShortcuts({ items, selectedPath, pane, onGroup, onSelect }: {
  items: ReaderShortcut[]
  selectedPath: string | null
  pane: 'main' | 'reference'
  onGroup: (item: ReaderShortcut, target: HTMLElement) => void
  onSelect: (row: PickerRow) => void
}) {
  return (
    <section className="reader-doc-navigator__pinned" aria-label="Pinned documents">
      <h3>Pinned</h3>
      <TabRow flow="wrap" embedded>
        {items.map(item => (
          <ReaderShortcutButton
            key={item.relativePath}
            item={item}
            pane={pane}
            active={(item.members ?? [item.row]).some(row => row.path === selectedPath || row.alternatePath === selectedPath)}
            onActivate={(target) => {
              if ((item.members?.length ?? 0) > 1)
                onGroup(item, target)
              else
                onSelect(item.row)
            }}
          />
        ))}
      </TabRow>
    </section>
  )
}
