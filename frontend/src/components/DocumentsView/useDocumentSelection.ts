import type { DocumentFile } from '../../types/document'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router-dom'
import { useEventBus } from '../../services/eventBus'
import { resolveFilenameTabFallback } from './documentFilenameTabModel'
import { sanitizeDocumentSelectionPath } from './documentSelectionPath'

interface DocumentSelectionOptions {
  projectId: string
  loadDocuments: () => Promise<DocumentFile[]>
  onFileActivated: (filePath: string) => void
  onPathError: (message: string) => void
}

/** One selected physical path and its route/realtime transitions; discovery stays external. */
export function useDocumentSelection({ projectId, loadDocuments, onFileActivated, onPathError }: DocumentSelectionOptions) {
  const [searchParams] = useSearchParams()
  const pathParams = useParams<{ '*': string }>()
  const pathFromRoute = pathParams['*']
  const [selectedFile, setSelectedFile] = useState<string | null>(null)
  const [documentRefreshToken, setDocumentRefreshToken] = useState(0)
  const [selectedFileDeleted, setSelectedFileDeleted] = useState(false)
  const [viewerUpdateState, setViewerUpdateState] = useState<'idle' | 'updated' | 'syncing'>('idle')
  const selectedFileTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const errorTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const updateStateTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const selectedFileRef = useRef<string | null>(null)

  // Identity tokens reject departed intent, including A → B → A and unmount.
  const routeFileSource = pathFromRoute || searchParams.get('file')
  const selectionLifetimeRef = useRef({ projectId, routeFileSource, selectedFile, active: true })
  if (selectionLifetimeRef.current.projectId !== projectId
    || selectionLifetimeRef.current.routeFileSource !== routeFileSource
    || selectionLifetimeRef.current.selectedFile !== selectedFile) {
    selectionLifetimeRef.current = { projectId, routeFileSource, selectedFile, active: true }
  }

  useEffect(() => {
    selectionLifetimeRef.current = { ...selectionLifetimeRef.current, active: true }
    return () => {
      selectionLifetimeRef.current.active = false
    }
  }, [])

  useEffect(() => {
    return () => {
      selectedFileTimeoutRef.current && clearTimeout(selectedFileTimeoutRef.current)
      errorTimeoutRef.current && clearTimeout(errorTimeoutRef.current)
      updateStateTimeoutRef.current && clearTimeout(updateStateTimeoutRef.current)
    }
  }, [])

  useEffect(() => {
    selectedFileRef.current = selectedFile
    setSelectedFileDeleted(false)
    setViewerUpdateState('idle')
  }, [selectedFile])

  // Path routes take precedence; query links and zero-delay initialization remain supported.
  useEffect(() => {
    const fileSource = pathFromRoute || searchParams.get('file')
    if (fileSource) {
      const sanitized = sanitizeDocumentSelectionPath(fileSource)
      if (sanitized) {
        selectedFileTimeoutRef.current = setTimeout(() => {
          setSelectedFile(sanitized)
        }, 0)
      }
      else {
        selectedFileTimeoutRef.current = setTimeout(() => {
          setSelectedFile(null)
        }, 0)
        errorTimeoutRef.current = setTimeout(() => {
          onPathError('Invalid file path')
        }, 0)
      }
    }
    else {
      selectedFileTimeoutRef.current = setTimeout(() => {
        setSelectedFile(null)
      }, 0)
    }
  }, [pathFromRoute, searchParams, onPathError])

  const showTransientUpdateState = useCallback((state: 'updated' | 'syncing') => {
    setViewerUpdateState(state)
    if (updateStateTimeoutRef.current)
      clearTimeout(updateStateTimeoutRef.current)
    updateStateTimeoutRef.current = setTimeout(() => {
      setViewerUpdateState('idle')
    }, 2500)
  }, [])

  const selectFile = useCallback((filePath: string) => {
    setSelectedFile(filePath)
    onFileActivated(filePath)
    const encodedPath = filePath.split('/').map(encodeURIComponent).join('/')
    const basePath = window.location.pathname.split('/documents')[0]
    window.history.pushState({}, '', `${basePath}/documents?file=${encodedPath}`)
  }, [onFileActivated])

  useEventBus('document:file:changed', useCallback((event) => {
    if (event.payload.projectId !== projectId)
      return
    const currentSelectedFile = selectedFileRef.current
    const selectionLifetime = selectionLifetimeRef.current
    const selectedFileChanged = currentSelectedFile === event.payload.filePath

    loadDocuments().then((nextFiles) => {
      if (selectionLifetimeRef.current !== selectionLifetime || !selectionLifetime.active)
        return
      if (!selectedFileChanged || event.payload.eventType !== 'unlink' || !currentSelectedFile)
        return
      const fallbackFile = resolveFilenameTabFallback(nextFiles, currentSelectedFile)
      if (fallbackFile) {
        selectFile(fallbackFile)
        return
      }
      setSelectedFileDeleted(true)
      setViewerUpdateState('idle')
    }).catch((error) => {
      console.error('Failed to refresh documents after SSE update:', error)
    })

    if (!selectedFileChanged)
      return
    if (event.payload.eventType === 'unlink') {
      setViewerUpdateState('idle')
      return
    }
    setSelectedFileDeleted(false)
    setDocumentRefreshToken(token => token + 1)
    showTransientUpdateState('updated')
  }, [loadDocuments, projectId, selectFile, showTransientUpdateState]), [loadDocuments, projectId, selectFile, showTransientUpdateState], 'DocumentsLayout')

  useEventBus('sse:reconnected', useCallback(() => {
    showTransientUpdateState('syncing')
    loadDocuments().catch((error) => {
      console.error('Failed to refresh documents after SSE reconnect:', error)
    })
    if (selectedFileRef.current) {
      setSelectedFileDeleted(false)
      setDocumentRefreshToken(token => token + 1)
    }
  }, [loadDocuments, showTransientUpdateState]), [loadDocuments, showTransientUpdateState], 'DocumentsLayout')

  return { selectedFile, selectFile, documentRefreshToken, selectedFileDeleted, viewerUpdateState }
}
