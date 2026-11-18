import type { DocumentSelectionPatch } from './pathSelectionModel'
import { useCallback, useEffect, useRef } from 'react'
import { authFetch } from '../../auth/authFetch'
import { applyConfig } from '../../config/configApiClient'

interface Options {
  projectId: string
  canWrite: boolean
  active?: boolean
  refresh: () => Promise<unknown>
  onSaved: () => void
  onError: (message: string) => void
}

/** Existing configure -> extra fields -> refresh -> close ordering, qualified by source and latest save intent. */
export function useDocumentConfiguration({ projectId, canWrite, active = true, refresh, onSaved, onError }: Options) {
  const lifetimeRef = useRef<object | null>(null)
  useEffect(() => {
    lifetimeRef.current = active ? {} : null
    return () => {
      lifetimeRef.current = null
    }
  }, [active, projectId, canWrite])
  return useCallback(async (patch: DocumentSelectionPatch) => {
    if (!canWrite || !lifetimeRef.current)
      return
    const source = {}
    lifetimeRef.current = source
    const current = () => source === lifetimeRef.current
    try {
      const response = await authFetch('/api/documents/configure', {
        method: 'POST',
        ownerIntent: true,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId, documentPaths: patch.paths }),
      })
      if (!current())
        return
      if (!response.ok)
        throw new Error('Failed to save document configuration')
      for (const [selector, value] of [
        ['project.document.excludeFolders', patch.excludeFolders],
        ['project.document.maxDepth', patch.maxDepth],
      ] as const) {
        if (value === undefined)
          continue
        const result = await applyConfig(selector, value, projectId)
        if (!current())
          return
        if (!result.ok)
          throw new Error(result.error.message)
      }
      await refresh()
      if (current())
        onSaved()
    }
    catch (error) {
      if (!current())
        return
      console.error('Failed to configure documents:', error)
      onError(error instanceof Error ? error.message : 'Failed to configure documents')
    }
  }, [canWrite, onError, onSaved, projectId, refresh])
}
