import type { DocumentFile } from '../../types/document'
import { useEffect, useState } from 'react'
import { authFetch } from '../../auth/authFetch'
import { readPathSelection } from './pathSelectionModel'

/** Two independent acquisitions, one project-qualified draft lifetime; no persistence. */
export function usePathSelection(projectId: string) {
  const [items, setItems] = useState<DocumentFile[]>([])
  const [draft, setDraft] = useState(() => readPathSelection({}))
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  useEffect(() => {
    let active = true
    setItems([])
    setDraft(readPathSelection({}))
    setLoading(true)
    setLoadError(null)
    const loadTree = async () => {
      try {
        const response = await authFetch(`/api/filesystem?projectId=${encodeURIComponent(projectId)}`, { ownerIntent: true })
        if (!response.ok)
          throw new Error(`Failed to load selectable paths (${response.status})`)
        const data: unknown = await response.json()
        if (!Array.isArray(data))
          throw new TypeError('Selectable paths response was not a tree')
        if (active)
          setItems(data as DocumentFile[])
      }
      catch (error) {
        if (active) {
          console.error('Failed to load file system:', error)
          setItems([])
          setLoadError(error instanceof Error ? error.message : 'Failed to load selectable paths')
        }
      }
    }
    const loadConfig = async () => {
      try {
        const response = await authFetch(`/api/projects/${encodeURIComponent(projectId)}/config`)
        if (!response.ok)
          return
        const data = await response.json()
        if (active)
          setDraft(readPathSelection(data))
      }
      catch {
        if (active)
          console.warn('No existing document configuration found')
      }
    }
    // A usable draft needs both sources; late config must not replace user edits.
    void Promise.all([loadTree(), loadConfig()]).then(() => {
      if (active)
        setLoading(false)
    })
    return () => {
      active = false
    }
  }, [projectId])
  return { items, loading, loadError, draft, setDraft }
}
