import type { ReaderShortcut } from './readerDocumentShortcuts'
import { parseReaderPinnedPath } from '@mdt/domain-contracts'
import { filePathToApiPath } from '../../utils/subdocPathValidation'
import { readerTicketRelativePath } from './readerDocumentShortcuts'
import { ticketRelativeDocumentLabel } from './ticketReferencePaths'

/** Presentation only: membership and order stay owned by readerDocumentShortcuts. */
export function readerFamilyMenuItems(collection: ReaderShortcut, ownerKey: string, selectedPath: string | null, selectedFilePath?: string) {
  const selector = parseReaderPinnedPath(collection.relativePath)
  const stem = selector?.kind === 'family' ? selector.stem : ''
  const items = (collection.members ?? []).map((row) => {
    const path = readerTicketRelativePath(row, ownerKey)
    const bare = path.replace(/\.(md|html?)$/i, '')
    const tail = bare.startsWith(`${stem}.`) || bare.startsWith(`${stem}/`) ? bare.slice(stem.length + 1) : ''
    const selected = selectedFilePath && row.filePath
      ? selectedFilePath === row.filePath || selectedFilePath.endsWith(`/${row.filePath}`)
      : (row.filePath ? filePathToApiPath(row.filePath, ownerKey) : row.path) === selectedPath
    return { row, path, selected, label: tail ? ticketRelativeDocumentLabel(tail) : collection.fullLabel }
  })
  return items.map(item => ({ ...item, showPath: item.label.includes(' / ') || items.some(other => other !== item && other.label === item.label) }))
}
