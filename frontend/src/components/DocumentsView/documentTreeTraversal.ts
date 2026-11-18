import type { DocumentFile } from '../../types/document'

/** Derived traversals only: discovery and selection retain their existing owners. */
export function collectDocumentFiles(files: DocumentFile[]): DocumentFile[] {
  return files.flatMap(file => [file, ...collectDocumentFiles(file.children ?? [])])
}

export function findDocumentByPath(files: DocumentFile[], path: string): DocumentFile | null {
  for (const file of files) {
    if (file.path === path)
      return file
    const found = file.children && findDocumentByPath(file.children, path)
    if (found)
      return found
  }
  return null
}

export function getAllFolderPaths(files: DocumentFile[]): string[] {
  return files.flatMap(file => file.type === 'folder'
    ? [file.path, ...getAllFolderPaths(file.children ?? [])]
    : [])
}

function findFolderLineage(files: DocumentFile[], targetPath: string, ancestors: string[]): string[] | null {
  for (const file of files) {
    if (file.path === targetPath)
      return ancestors
    if (file.type === 'folder' && file.children) {
      const found = findFolderLineage(file.children, targetPath, [...ancestors, file.path])
      if (found)
        return found
    }
  }
  return null
}

export function getAncestorFolderPaths(files: DocumentFile[], targetPath: string): string[] {
  return findFolderLineage(files, targetPath, []) ?? []
}

export function getLocateExpansionPaths(files: DocumentFile[], targetPath: string): string[] {
  const ancestors = getAncestorFolderPaths(files, targetPath)
  return findDocumentByPath(files, targetPath)?.type === 'folder' ? [...ancestors, targetPath] : ancestors
}
