import type { DocumentFavItem } from '../../config/documentFavs'
import type { DocumentFile } from '../../types/document'
import { collectDocumentFiles } from './documentTreeTraversal'

export function getFavoriteDocuments(files: DocumentFile[]): DocumentFile[] {
  return collectDocumentFiles(files)
    .filter(file => file.favorite && file.favoritedAt)
    .sort((a, b) => new Date(b.favoritedAt!).getTime() - new Date(a.favoritedAt!).getTime())
}

export function applyDocumentFavorites(files: DocumentFile[], items: DocumentFavItem[]): DocumentFile[] {
  const favorites = new Map(items.map(item => [item.path, item]))
  const apply = (nodes: DocumentFile[]): DocumentFile[] => nodes.map(file => ({
    ...file,
    favorite: favorites.has(file.path),
    favoritedAt: favorites.get(file.path)?.favoritedAt,
    ...(file.children ? { children: apply(file.children) } : {}),
  }))
  return apply(files)
}

export function toggleDocumentFavorite(items: DocumentFavItem[], file: DocumentFile): DocumentFavItem[] {
  return items.some(item => item.path === file.path)
    ? items.filter(item => item.path !== file.path)
    : [{ path: file.path, type: file.type, favoritedAt: new Date().toISOString() }, ...items]
}
