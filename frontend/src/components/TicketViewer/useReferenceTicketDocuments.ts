import type { SubDocument } from '@mdt/domain-contracts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { dataLayer } from '../../services/dataLayer'

interface OwnerTicket { code: string, filePath?: string, subdocuments?: SubDocument[] }
interface TreeState { source: string, ticket: OwnerTicket | null, loading: boolean, error: string | null }

/** Source-qualified, deduplicated reads; pending trees are never "one document". */
export function useReferenceTicketDocuments(projectId: string, ownerKey: string | null, enabled: boolean) {
  const source = `${projectId}:${ownerKey ?? ''}`
  const [state, setState] = useState<TreeState>({ source: '', ticket: null, loading: false, error: null })
  const requestRef = useRef<{ source: string, version: number, pending: boolean, loaded: boolean }>({ source: '', version: 0, pending: false, loaded: false })
  const load = useCallback((refresh = false) => {
    if (!enabled || !ownerKey)
      return
    const current = requestRef.current
    if (current.source === source && (current.pending || (current.loaded && !refresh)))
      return
    const version = current.version + 1
    requestRef.current = { source, version, pending: true, loaded: false }
    setState(previous => ({ source, ticket: previous.source === source ? previous.ticket : null, loading: true, error: null }))
    dataLayer.fetchTicket(projectId, ownerKey).then((ticket) => {
      if (requestRef.current.version !== version || requestRef.current.source !== source)
        return
      requestRef.current = { source, version, pending: false, loaded: Boolean(ticket) }
      setState({ source, ticket, loading: false, error: ticket ? null : 'Could not load this ticket’s documents.' })
    }).catch(() => {
      if (requestRef.current.version !== version || requestRef.current.source !== source)
        return
      requestRef.current.pending = false
      setState(previous => ({ ...previous, loading: false, error: 'Could not load this ticket’s documents. Try again.' }))
    })
  }, [enabled, ownerKey, projectId, source])

  useEffect(() => {
    load()
    return () => {
      requestRef.current = { source: '', version: requestRef.current.version + 1, pending: false, loaded: false }
    }
  }, [load])
  return {
    ticket: state.source === source ? state.ticket : null,
    loading: enabled && Boolean(ownerKey) && (state.source !== source || state.loading),
    error: state.source === source ? state.error : null,
    refresh: load,
  }
}
