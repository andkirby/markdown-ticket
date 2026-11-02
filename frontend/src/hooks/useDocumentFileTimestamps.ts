import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { ensureDocumentIndex, getCachedDocumentIndex, subscribeDocumentIndex } from '../utils/documentExistenceCache'

/**
 * Repository-file metadata shares the existing project index, never a
 * second per-document request. Unknown metadata stays absent.
 */
export function useDocumentFileTimestamps(projectId: string, filePath: string | null | undefined) {
  const subscribe = useCallback((notify: () => void) => filePath ? subscribeDocumentIndex(projectId, notify) : () => {}, [projectId, filePath])
  const snapshot = useCallback(() => filePath ? getCachedDocumentIndex(projectId) : null, [projectId, filePath])
  const index = useSyncExternalStore(subscribe, snapshot, () => null)
  useEffect(() => {
    if (projectId && filePath)
      ensureDocumentIndex(projectId)
  }, [projectId, filePath])
  const dates = filePath ? index?.timestampsFor(filePath) : undefined
  return { createdAt: dates?.dateCreated, updatedAt: dates?.lastModified }
}
