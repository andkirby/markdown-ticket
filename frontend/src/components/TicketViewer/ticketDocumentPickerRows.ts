import type { SubDocument } from '@mdt/domain-contracts'
import { ROOT_DOCUMENT_PATH } from './subdocumentPath'

/**
 * Row model + tree/search helpers for the ticket-document picker (TASK-12a).
 * Pure functions — separate from the component for fast refresh.
 */

export interface PickerRow {
  /** Selection path in apiPath form ('main', 'architecture', 'notes/plan') */
  path: string
  name: string
  kind: 'folder' | 'file'
  depth: number
  /** TicketsPath-relative file path (files only) — the authoritative target */
  filePath?: string
  /** Legacy slash/dot URL spelling accepted by the navigation owner. */
  alternatePath?: string
  searchAlias?: string | undefined
  primaryFilePath?: string | undefined
  disclosurePath?: string | undefined
  fileCount?: number
}

/** Flatten a SubDocument tree into picker rows (virtual → dot, physical → slash). */
export function flattenPickerRows(docs: SubDocument[], prefix = '', isVirtualPrefix = false, depth = 0): PickerRow[] {
  const rows: PickerRow[] = []
  for (const doc of docs) {
    const separator = isVirtualPrefix ? '.' : '/'
    const path = prefix ? `${prefix}${separator}${doc.name}` : doc.name
    if (doc.kind === 'folder') {
      rows.push({ path, name: doc.name, kind: 'folder', depth, primaryFilePath: doc.isVirtual ? doc.filePath : undefined })
      if (doc.children.length > 0) {
        rows.push(...flattenPickerRows(doc.children, path, doc.isVirtual === true, depth + 1))
      }
    }
    else {
      const alternatePath = prefix ? `${prefix}${separator === '.' ? '/' : '.'}${doc.name}` : undefined
      rows.push({ path, alternatePath, name: doc.name, kind: 'file', depth, filePath: doc.filePath })
    }
  }
  return rows
}

export function rowMatches(row: PickerRow, needle: string): boolean {
  return row.name.toLowerCase().includes(needle) || row.path.toLowerCase().includes(needle)
    || Boolean(row.filePath?.toLowerCase().includes(needle))
    || Boolean(row.searchAlias?.toLowerCase().includes(needle))
}

/** Filter rows by needle, keeping ancestors of every surviving row. */
export function filterPickerRows(rows: PickerRow[], rawNeedle: string): PickerRow[] {
  const needle = rawNeedle.trim().toLowerCase()
  if (!needle) {
    return rows
  }
  const survived = new Set<number>()
  rows.forEach((row, index) => {
    if (row.kind === 'file' && rowMatches(row, needle)) {
      survived.add(index)
      // keep folder ancestry
      let ancestorDepth = row.depth
      for (let j = index - 1; j >= 0 && ancestorDepth > 0; j--) {
        if ((rows[j].kind === 'folder' || rows[j].disclosurePath) && rows[j].depth < ancestorDepth) {
          survived.add(j)
          ancestorDepth = rows[j].depth
        }
      }
    }
  })
  return rows.filter((_, index) => survived.has(index))
}

export const MAIN_ROW: PickerRow = { path: ROOT_DOCUMENT_PATH, name: 'Main', kind: 'file', depth: 0 }
