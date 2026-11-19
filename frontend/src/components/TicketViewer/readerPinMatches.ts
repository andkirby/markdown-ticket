import type { PickerRow } from './ticketDocumentPickerRows'
import { parseReaderPinnedPath, readerPinnedPathMatches } from '@mdt/domain-contracts'
import { ticketRelativeDocumentLabel } from './ticketReferencePaths'

export function readerPinLabel(path: string): string {
  const selector = parseReaderPinnedPath(path)
  return ticketRelativeDocumentLabel(selector?.kind === 'family' ? selector.stem : path)
}

/** Retain actual ancestors/order; selectors never become document targets. */
export function readerPinRows(rows: PickerRow[], path: string, ownerKey: string, claimed: ReadonlySet<string> = new Set()): PickerRow[] {
  const selector = parseReaderPinnedPath(path)
  if (!selector)
    return []
  const prefix = `${ownerKey}/`
  const keep = new Set<number>()
  rows.forEach((row, index) => {
    const file = row.filePath?.startsWith(prefix) ? row.filePath.slice(prefix.length) : row.filePath
    if (row.kind !== 'file' || !file || claimed.has(file) || !readerPinnedPathMatches(selector, file))
      return
    keep.add(index)
    let depth = row.depth
    for (let i = index - 1; i >= 0 && depth > 0; i--) {
      if (rows[i].kind === 'folder' && rows[i].depth < depth) {
        keep.add(i)
        depth = rows[i].depth
      }
    }
  })
  return rows.filter((_, index) => keep.has(index))
}
