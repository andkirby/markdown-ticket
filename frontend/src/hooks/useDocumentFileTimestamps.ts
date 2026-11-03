import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { ensureDocumentIndex, getCachedDocumentIndex, subscribeDocumentIndex } from '../utils/documentExistenceCache'

/**
 * Repository-file metadata shares the existing project-code index, never a
 * second per-document request. Unknown metadata stays absent.
 */
export function useDocumentFileTimestamps(projectCode: string, filePath: string | null | undefined) {
  const subscribe = useCallback((notify: () => void) => filePath ? subscribeDocumentIndex(projectCode, notify) : () => {}, [projectCode, filePath])
  const snapshot = useCallback(() => filePath ? getCachedDocumentIndex(projectCode) : null, [projectCode, filePath])
  const index = useSyncExternalStore(subscribe, snapshot, () => null)
  useEffect(() => {
    if (projectCode && filePath)
      ensureDocumentIndex(projectCode)
  }, [projectCode, filePath])
  const dates = filePath ? index?.timestampsFor(filePath) : undefined
  return { createdAt: dates?.dateCreated, updatedAt: dates?.lastModified }
}
