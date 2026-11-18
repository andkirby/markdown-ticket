import type { DocumentSortPreferences } from '../../config/documentSorting'
import type { DocumentFile } from '../../types/document'

function filterDocumentTree(files: DocumentFile[], terms: string[]): DocumentFile[] {
  return files.reduce<DocumentFile[]>((result, file) => {
    const fields = [file.name, file.title ?? '', file.path].map(value => value.toLowerCase())
    const matches = terms.every(term => fields.some(value => value.includes(term)))
    if (file.type !== 'folder') {
      if (matches)
        result.push(file)
      return result
    }
    const children = filterDocumentTree(file.children ?? [], terms)
    if (children.length || matches)
      result.push({ ...file, children })
    return result
  }, [])
}

function compareDocuments(a: DocumentFile, b: DocumentFile, sortBy: DocumentSortPreferences['sortBy']): number {
  if (sortBy === 'created' || sortBy === 'modified') {
    const first = sortBy === 'created' ? a.dateCreated : a.lastModified
    const second = sortBy === 'created' ? b.dateCreated : b.lastModified
    return (first ? new Date(first).getTime() : 0) - (second ? new Date(second).getTime() : 0)
  }
  const first = sortBy === 'title' ? a.title || a.name : a.name
  const second = sortBy === 'title' ? b.title || b.name : b.name
  return first.toLowerCase().localeCompare(second.toLowerCase())
}

function sortDocumentTree(files: DocumentFile[], preferences: DocumentSortPreferences): DocumentFile[] {
  return files
    .map(file => file.type === 'folder' && file.children ? { ...file, children: sortDocumentTree(file.children, preferences) } : file)
    .sort((a, b) => {
      const comparison = compareDocuments(a, b, preferences.sortBy)
      return preferences.sortDirection === 'asc' ? comparison : -comparison
    })
}

export function projectDocumentTree(files: DocumentFile[], query: string, preferences: DocumentSortPreferences): DocumentFile[] {
  const filtered = query.trim() ? filterDocumentTree(files, query.toLowerCase().trim().split(/\s+/)) : files
  return sortDocumentTree(filtered, preferences)
}
