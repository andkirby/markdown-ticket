import type { Project } from '@mdt/shared/models/Project'
import type { Ticket } from '../types'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { dataLayer } from '../services/dataLayer'

/** One authority for board snapshots; SSE payloads are invalidations, not tickets. */
export function useTicketReconciliation(project: Project | null) {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const namespace = useId()
  const displayedProjectRef = useRef<string | null>(null)
  const selectionRef = useRef({ id: project?.id, generation: 0, revision: 0, request: 0, writes: 0 })
  if (selectionRef.current.id !== project?.id) {
    selectionRef.current = { id: project?.id, generation: selectionRef.current.generation + 1, revision: 0, request: 0, writes: 0 }
  }

  useEffect(() => () => {
    selectionRef.current.revision++
  }, [])

  const clearTicketsForProject = useCallback((projectId: string | null) => {
    if (displayedProjectRef.current !== projectId) {
      displayedProjectRef.current = projectId
      setTickets([])
    }
  }, [])

  const invalidateTickets = useCallback(() => {
    selectionRef.current.revision++
  }, [])

  const fetchTicketsForProject = useCallback(async (target: Project) => {
    const current = selectionRef.current
    if (current.id !== target.id || current.writes > 0)
      return
    const revision = current.revision
    const request = ++current.request
    // An invalidated/previous-selection request must not be reused by dedup.
    const snapshot = await dataLayer.fetchTickets(target.id, `${namespace}:${current.generation}:${revision}:${request}`)
    if (selectionRef.current === current && current.revision === revision && current.request === request && current.writes === 0) {
      setTickets(snapshot)
    }
  }, [namespace])

  const beginMutation = useCallback((target: Project) => {
    const current = selectionRef.current
    current.revision++
    current.writes++
    const isCurrent = () => selectionRef.current === current && current.id === target.id
    return {
      isCurrent,
      finish() {
        current.writes--
        current.revision++
        if (isCurrent() && current.writes === 0) {
          fetchTicketsForProject(target).catch(error => console.error('Failed to reconcile tickets after write:', error))
        }
      },
    }
  }, [fetchTicketsForProject])

  return { tickets, setTickets, clearTicketsForProject, invalidateTickets, fetchTicketsForProject, beginMutation }
}
