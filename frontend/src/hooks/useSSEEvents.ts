import type { Project } from '@mdt/shared/models/Project'
import type { TicketEventPayload, TypedEvent } from '../services/eventBus'
import { useCallback, useEffect, useRef } from 'react'
import { useEventBus } from '../services/eventBus'

export function useSSEEvents(
  fetchTicketsForProject: (project: Project) => Promise<void>,
  invalidateTickets: () => void,
  refreshProjects?: () => Promise<void>,
) {
  const currentProjectRef = useRef<Project | null>(null)
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => () => clearTimeout(refreshTimerRef.current), [])

  const onTicketEvent = useCallback((event: TypedEvent<'ticket:updated'> | TypedEvent<'ticket:created'> | TypedEvent<'ticket:deleted'>) => {
    const project = currentProjectRef.current
    if (!project)
      return
    const payload: TicketEventPayload = event.payload
    if (project.id !== payload.projectId && project.project.code?.toUpperCase() !== payload.projectId.toUpperCase())
      return

    // Invalidate NOW, before the debounce: an already-running list must not
    // commit a pre-event snapshot during the next 100ms.
    invalidateTickets()
    clearTimeout(refreshTimerRef.current)
    refreshTimerRef.current = setTimeout(() => {
      if (currentProjectRef.current?.id === project.id) {
        fetchTicketsForProject(project).catch(error => console.error('Failed to refresh tickets after event:', error))
      }
    }, 100)
  }, [fetchTicketsForProject, invalidateTickets])

  useEventBus('ticket:created', onTicketEvent)
  useEventBus('ticket:updated', onTicketEvent)
  useEventBus('ticket:deleted', onTicketEvent)

  // Handle project creation events
  useEventBus('project:created', useCallback((event) => {
    if (!import.meta.env.VITE_DISABLE_EVENTBUS_LOGS) {
      console.warn('Project created event received:', event.payload)
    }
    if (refreshProjects) {
      if (!import.meta.env.VITE_DISABLE_EVENTBUS_LOGS) {
        console.warn('Refreshing projects after project creation')
      }
      refreshProjects().catch((err) => {
        console.error('Failed to refresh projects after creation:', err)
      })
    }
  }, [refreshProjects]))

  // Handle project metadata changes
  useEventBus('project:changed', useCallback((event) => {
    if (!import.meta.env.VITE_DISABLE_EVENTBUS_LOGS) {
      console.warn('Project changed event received:', event.payload)
    }
    if (refreshProjects) {
      refreshProjects().catch((err) => {
        console.error('Failed to refresh projects after change:', err)
      })
    }
  }, [refreshProjects]))

  // Handle project deletion events
  useEventBus('project:deleted', useCallback((event) => {
    if (!import.meta.env.VITE_DISABLE_EVENTBUS_LOGS) {
      console.warn('Project deleted event received:', event.payload)
    }
    if (refreshProjects) {
      if (!import.meta.env.VITE_DISABLE_EVENTBUS_LOGS) {
        console.warn('Refreshing projects after project deletion')
      }
      refreshProjects().catch((err) => {
        console.error('Failed to refresh projects after deletion:', err)
      })
    }
  }, [refreshProjects]))

  useEventBus('error:api', useCallback((event) => {
    console.error('API Error:', event.payload.message)
  }, []))

  return { selectedProjectRef: currentProjectRef }
}
