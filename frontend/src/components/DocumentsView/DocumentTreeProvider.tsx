import type { ReactNode } from 'react'
import type { DocumentFile } from '../../types/document'
import { useLayoutEffect, useMemo } from 'react'
import { authFetch } from '../../auth/authFetch'
import { useAuthSession } from '../../auth/AuthSessionContext'
import { DocumentTreeContext } from '../../hooks/useDocumentTree'
import { DocumentTreeReader } from '../../services/documents/DocumentTreeReader'
import { eventBus } from '../../services/eventBus'
import { bindDocumentTreeReader } from '../../utils/documentExistenceCache'

type DiscoveryNode = Omit<DocumentFile, 'title' | 'children'> & { title?: string | null, children?: DiscoveryNode[] }
function normalizeTitles(nodes: DiscoveryNode[]): DocumentFile[] {
  return nodes.map(node => ({ ...node, title: node.title ?? undefined, children: node.children ? normalizeTitles(node.children) : undefined }))
}

async function loadDocumentTree(projectId: string, signal: AbortSignal): Promise<DocumentFile[] | null> {
  const response = await authFetch(`/api/documents?projectId=${encodeURIComponent(projectId)}`, { signal, cache: 'no-store' })
  if (response.status === 404)
    return null
  if (!response.ok)
    throw new Error(`Failed to load documents (${response.status})`)
  return normalizeTitles(await response.json())
}

/** Auth owns the generation; this provider owns event integration and retained discovery. */
export function DocumentTreeProvider({ children }: { children: ReactNode }) {
  const { accessMode, accessGeneration } = useAuthSession()
  const lifetime = useMemo(() => ({ reader: new DocumentTreeReader(loadDocumentTree), generation: 0, accessMode, accessGeneration }), [accessMode, accessGeneration])
  const { reader } = lifetime
  useLayoutEffect(() => {
    const generation = ++lifetime.generation
    const allowed = accessMode === 'owner-admin' || accessMode === 'no-auth-dev' || accessMode === 'read-only'
    const off = [
      bindDocumentTreeReader(allowed ? reader : null),
      eventBus.on('document:file:changed', event => reader.invalidate(event.payload.projectId, true, true)),
      eventBus.on('project:changed', event => reader.invalidate(event.payload.projectId)),
      eventBus.on('project:deleted', event => reader.invalidate(event.payload.projectId, false)),
      eventBus.on('sse:disconnected', () => reader.invalidate(undefined, false)),
      eventBus.on('sse:error', () => reader.invalidate(undefined, false)),
      eventBus.on('sse:reconnected', () => reader.invalidate()),
      eventBus.on('system:refresh', () => reader.invalidate()),
    ]
    const onFocus = () => reader.invalidate()
    window.addEventListener('focus', onFocus)
    return () => {
      off.forEach(unsubscribe => unsubscribe())
      window.removeEventListener('focus', onFocus)
      queueMicrotask(() => {
        if (lifetime.generation === generation)
          reader.dispose()
      })
    }
  }, [reader, lifetime, accessMode])
  return <DocumentTreeContext.Provider value={reader}>{children}</DocumentTreeContext.Provider>
}
