import type { Project } from '@mdt/shared/models/Project'
import type { DocumentTreeReader } from '../services/documents/DocumentTreeReader'
import type { DocumentFile } from '../types/document'
import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useAuthSession } from '../auth/AuthSessionContext'

export const DocumentTreeContext = createContext<DocumentTreeReader | null>(null)

function useReader() {
  const reader = useContext(DocumentTreeContext)
  if (!reader)
    throw new Error('Document tree hooks require DocumentTreeProvider')
  return reader
}

export function useDocumentProjects(projects: Project[] | undefined): void {
  const reader = useReader()
  useLayoutEffect(() => {
    reader.setProjects((projects ?? []).map(project => ({ id: project.id, code: project.project.code })))
  }, [reader, projects])
}

export function useDocumentTree(projectId: string | undefined, enabled = true) {
  const reader = useReader()
  const { accessMode } = useAuthSession()
  const allowed = accessMode === 'owner-admin' || accessMode === 'no-auth-dev' || accessMode === 'read-only'
  const active = Boolean(enabled && projectId && allowed)
  const activation = useMemo(() => ({ reader, projectId, active }), [reader, projectId, active])
  const [verifiedActivation, setVerifiedActivation] = useState<object | null>(null)
  const subscribe = useCallback((listener: () => void) => active ? reader.subscribe(projectId!, listener) : () => {}, [active, reader, projectId])
  const getSnapshot = useCallback(() => reader.snapshot(active ? projectId! : ''), [reader, active, projectId])
  const snapshot = useSyncExternalStore(subscribe, getSnapshot)
  useEffect(() => {
    if (!active)
      return
    let cancelled = false
    void reader.read(projectId!, accessMode === 'read-only').then(() => {
      if (!cancelled)
        setVerifiedActivation(activation)
    })
    return () => {
      cancelled = true
    }
  }, [reader, projectId, active, activation, accessMode])
  const refresh = useCallback(() => active ? reader.read(projectId!, true) : Promise.resolve([]), [reader, active, projectId])
  const setFiles = useCallback((next: DocumentFile[] | ((files: DocumentFile[]) => DocumentFile[])) => {
    if (active)
      reader.update(projectId!, next)
  }, [reader, active, projectId])
  const awaitingAuthorization = active && verifiedActivation !== activation && (accessMode === 'read-only' || !reader.isFresh(projectId!))
  const visible = active && !awaitingAuthorization ? snapshot : { status: active ? 'loading' as const : 'idle' as const, files: [], error: null }
  return { ...visible, refresh, setFiles }
}
