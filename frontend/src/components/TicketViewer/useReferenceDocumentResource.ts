import type { PaneDoc } from './sidePaneDocs'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useToast } from '../../hooks/useToast'
import { fetchReferenceDocument, parseDocument } from './sidePaneDocs'

interface ReferenceDocumentOptions {
  projectId: string
  currentPath: string | null
  ticketsPath?: string
  fetchContent?: (path: string) => Promise<string>
  onTitleKnown?: (path: string, title: string) => void
}

/** Sole reference request/cache owner; session history and visibility stay outside. */
export function useReferenceDocumentResource({ projectId, currentPath, ticketsPath, fetchContent, onTitleKnown }: ReferenceDocumentOptions) {
  const [displayed, setDisplayed] = useState<{ projectId: string, doc: PaneDoc } | null>(null)
  const doc = displayed?.doc ?? null
  const [loading, setLoading] = useState(false)
  const [errorPath, setErrorPath] = useState<string | null>(null)
  const notify = useToast()
  const cacheRef = useRef(new Map<string, Map<string, PaneDoc>>())
  const projectCache = useCallback((projectId: string) => {
    let perProject = cacheRef.current.get(projectId)
    if (!perProject) {
      perProject = new Map()
      cacheRef.current.set(projectId, perProject)
    }
    return perProject
  }, [])
  const docRef = useRef<PaneDoc | null>(null)
  const applyDoc = useCallback((next: PaneDoc | null) => {
    docRef.current = next
    setDisplayed(next ? { projectId, doc: next } : null)
  }, [projectId])

  const fetcher = useMemo(
    () => fetchContent ?? ((filePath: string) => fetchReferenceDocument(projectId, filePath, ticketsPath)),
    [fetchContent, projectId, ticketsPath],
  )

  useEffect(() => {
    if (!currentPath)
      return
    const cache = projectCache(projectId)
    const cached = cache.get(currentPath)
    if (cached) {
      applyDoc(cached)
      setLoading(false)
      setErrorPath(null)
      onTitleKnown?.(currentPath, cached.title)
      return
    }
    let cancelled = false
    setLoading(true)
    fetcher(currentPath)
      .then((result) => {
        if (cancelled)
          return
        const parsed = typeof result === 'string' ? parseDocument(currentPath, result) : result
        // A late response may only ever populate its OWN project's cache;
        // it can never render into or pollute another project's context.
        projectCache(projectId).set(currentPath, parsed)
        applyDoc(parsed)
        setErrorPath(null)
        onTitleKnown?.(currentPath, parsed.title)
      })
      .catch(() => {
        // Edge-2: the session survives. With a previous document on screen,
        // a toast reports the failure and the previous document stays; with
        // nothing loaded, the pane shows an inline empty error state.
        if (cancelled)
          return
        setErrorPath(currentPath)
        if (docRef.current)
          notify.error(`Couldn’t load ${currentPath}`, { description: 'The document could not be read. Showing the previous document.' })
      })
      .finally(() => {
        if (!cancelled)
          setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [currentPath, projectId, fetcher, applyDoc, notify, onTitleKnown, projectCache])

  return { requestedPath: currentPath, displayedProjectId: displayed?.projectId, doc, loading, errorPath }
}
