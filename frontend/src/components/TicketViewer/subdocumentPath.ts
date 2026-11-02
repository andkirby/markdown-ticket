import type { SubDocument } from '@mdt/shared/models/SubDocument'

export const ROOT_DOCUMENT_PATH = 'main'

/**
 * Split a path into segments, respecting physical (/) vs virtual (.) notation.
 * Physical paths like 'bdd/another.trace' → ['bdd', 'another.trace'] (dot preserved)
 * Virtual paths like 'bdd.trace' → ['bdd', 'trace'] (dot is separator)
 */
export function splitPathSegments(path: string): string[] {
  if (path === ROOT_DOCUMENT_PATH) {
    return [ROOT_DOCUMENT_PATH]
  }

  if (path.includes('/')) {
    return path.split('/')
  }

  return path.split('.')
}

/**
 * Derive folder stack from a selected path and subdocument tree.
 * Files: parent folder segments. e.g. 'poc/spike' → ['poc']
 * Folders: all segments including the folder itself. e.g. 'poc' → ['poc']
 * Handles both slash-separated (physical folders) and dot-notation (virtual folders) paths.
 */
export function deriveFolderStack(path: string, subdocuments: SubDocument[]): string[] {
  const segments = splitPathSegments(path)

  const isFolderPath = (docs: SubDocument[], remainingSegments: string[]): boolean => {
    if (remainingSegments.length === 0) {
      return false
    }

    const [currentSegment, ...nextSegments] = remainingSegments
    const matchingDocument = docs.find(document => document.name === currentSegment)

    if (!matchingDocument) {
      return false
    }

    if (nextSegments.length === 0) {
      return matchingDocument.kind === 'folder'
    }

    return isFolderPath(matchingDocument.children, nextSegments)
  }

  return isFolderPath(subdocuments, segments)
    ? segments
    : segments.slice(0, -1)
}
