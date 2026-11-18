import type { Dispatch, SetStateAction } from 'react'
import type { DocumentFavItem } from '../../config/documentFavs'
import type { DocumentFile } from '../../types/document'
import { useCallback, useEffect, useMemo, useRef } from 'react'
import { saveDocumentFavs } from '../../config/documentFavs'
import { applyDocumentFavorites, getFavoriteDocuments, toggleDocumentFavorite } from './documentFavorites'

interface Options {
  projectId: string
  canWrite: boolean
  files: DocumentFile[]
  setFiles: Dispatch<SetStateAction<DocumentFile[]>>
  onError: (message: string) => void
}

/** Serializes existing full-state writes; only the newest live intent reconciles UI. */
export function useDocumentFavorites({ projectId, canWrite, files, setFiles, onError }: Options) {
  const intentRef = useRef<{ projectId: string, items: DocumentFavItem[] } | null>(null)
  const writeRef = useRef<Promise<unknown>>(Promise.resolve())
  useEffect(() => {
    intentRef.current = null
    return () => {
      intentRef.current = null
    }
  }, [projectId, canWrite])
  const favoriteDocuments = useMemo(() => getFavoriteDocuments(files), [files])
  const toggleFavorite = useCallback(async (file: DocumentFile) => {
    if (!canWrite)
      return
    const pending = intentRef.current
    const currentItems = pending?.projectId === projectId
      ? pending.items
      : favoriteDocuments.map(document => ({ path: document.path, type: document.type, favoritedAt: document.favoritedAt! }))
    const items = toggleDocumentFavorite(currentItems, file)
    const intent = { projectId, items }
    intentRef.current = intent
    const previousFiles = files
    setFiles(applyDocumentFavorites(files, items))
    const save = writeRef.current.catch(() => undefined).then(() => saveDocumentFavs({ projectId, favItems: items }))
    writeRef.current = save
    try {
      const saved = await save
      if (intentRef.current !== intent)
        return
      intentRef.current = null
      setFiles(current => applyDocumentFavorites(current, saved.favItems))
    }
    catch (error) {
      if (intentRef.current !== intent)
        return
      intentRef.current = null
      setFiles(previousFiles)
      onError(error instanceof Error ? error.message : 'Failed to save document favs')
    }
  }, [canWrite, favoriteDocuments, files, onError, projectId, setFiles])
  return { favoriteDocuments, toggleFavorite }
}
