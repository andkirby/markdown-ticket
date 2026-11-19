import type { ReaderPinnedDocument } from '@mdt/domain-contracts'
import type { PickerRow } from './ticketDocumentPickerRows'
import { readerPinLabel, readerPinRows } from './readerPinMatches'
import { MAIN_ROW } from './ticketDocumentPickerRows'
import { ticketRelativeDocumentLabel } from './ticketReferencePaths'

export interface ReaderShortcut {
  row: PickerRow
  label: string
  fullLabel: string
  relativePath: string
  pinned: boolean
  recent?: boolean
  members?: PickerRow[]
  collectionRows?: PickerRow[]
}

export interface ShortcutWidths { expanded: number, compact: number }

/** File identity, not a label or URL alias, matches a user-wide pin to this owner. */
export function readerTicketRelativePath(row: PickerRow, ownerKey: string): string {
  if (!row.filePath)
    return row.path
  const prefix = `${ownerKey}/`
  return row.filePath.startsWith(prefix) ? row.filePath.slice(prefix.length) : row.filePath
}

/** Resolve one committed selection to its canonical owner-relative file. */
export function readerSelectedDocumentPath(rows: PickerRow[], selectedPath: string | null, ownerKey: string): string | null {
  const row = rows.find(row => row.kind === 'file' && (row.path === selectedPath || row.alternatePath === selectedPath))
  return row ? readerTicketRelativePath(row, ownerKey) : null
}

export function readerDocumentShortcuts(rows: PickerRow[], pins: readonly ReaderPinnedDocument[], ownerKey: string, recentPaths: readonly string[] = []): ReaderShortcut[] {
  const files = rows.filter(row => row.kind === 'file')
  const byPath = new Map(files.map(row => [readerTicketRelativePath(row, ownerKey), row]))
  const used = new Set<string>()
  const result: ReaderShortcut[] = [{ row: MAIN_ROW, label: 'Main', fullLabel: 'Main', relativePath: 'main', pinned: false }]
  function append(row: PickerRow, label?: string, pinned = false, recent = false) {
    const path = readerTicketRelativePath(row, ownerKey)
    if (used.has(path))
      return
    used.add(path)
    const fullLabel = ticketRelativeDocumentLabel(path)
    result.push({ row, label: label || fullLabel, fullLabel, relativePath: path, pinned, recent })
  }
  for (const pin of pins) {
    const matching = readerPinRows(rows, pin.path, ownerKey, used)
    const members = matching.filter(row => row.kind === 'file')
    if (!members.length)
      continue
    const collectionRows = matching
    members.forEach(row => used.add(readerTicketRelativePath(row, ownerKey)))
    result.push({ row: members[0], label: pin.label || readerPinLabel(pin.path), fullLabel: readerPinLabel(pin.path), relativePath: pin.path, pinned: true, members, collectionRows })
  }
  recentPaths.filter(path => byPath.has(path) && !used.has(path)).slice(0, 2).forEach(path => append(byPath.get(path)!, undefined, false, true))
  files.forEach(row => append(row))
  return result
}

export function selectedReaderShortcut(shortcuts: ReaderShortcut[], selectedPath: string | null): ReaderShortcut {
  return shortcuts.find(item => (item.members ?? [item.row]).some(row => row.path === selectedPath || row.alternatePath === selectedPath)) ?? shortcuts[0]
}

/** Compress labels, then remove only the configured tail; current is the sole exception. */
export function fitReaderShortcuts(shortcuts: ReaderShortcut[], selectedPath: string | null, available: number, widths: ReadonlyMap<string, ShortcutWidths>, gap: number) {
  const current = selectedReaderShortcut(shortcuts, selectedPath)
  const main = shortcuts[0]
  const pins = shortcuts.filter(item => item.pinned)
  const withCurrent = (items: ReaderShortcut[]) => items.includes(current) ? items : [...items, current]
  const measure = (items: ReaderShortcut[], compact: boolean) => items.reduce((sum, item) => sum + (widths.get(item.row.path)?.[compact ? 'compact' : 'expanded'] ?? 80), 0) + Math.max(0, items.length - 1) * gap
  for (const compact of [false, true]) {
    if (measure(shortcuts, compact) <= available)
      return { visible: shortcuts, compact }
    const pinned = withCurrent([main, ...pins])
    if (measure(pinned, compact) <= available) {
      const visible = [...pinned]
      for (const recent of shortcuts.filter(item => item.recent && !visible.includes(item))) {
        if (measure([...visible, recent], compact) > available)
          break
        visible.push(recent)
      }
      return { visible, compact }
    }
  }
  let prefix = [main]
  if (current !== main && measure(withCurrent(prefix), true) > available)
    prefix = []
  for (const pin of pins) {
    const next = [...prefix, pin]
    if (measure(withCurrent(next), true) > available)
      break
    prefix = next
  }
  return { visible: withCurrent(prefix), compact: true }
}
