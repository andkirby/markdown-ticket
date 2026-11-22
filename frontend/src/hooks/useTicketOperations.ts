import type { Project } from '@mdt/shared/models/Project'
import type { Ticket } from '../types'
import { CRStatus, CRType } from '@mdt/domain-contracts'
import { useCallback, useEffect, useRef, useState } from 'react'
import { authFetch } from '../auth/authFetch'
import { useTicketPosition } from '../components/Column/useTicketPosition'
import { readTicketCreationResponse } from '../services/ticketCreationResponse'
import { ticketFileConflict, TicketFileConflictError } from '../services/ticketFileConflict'

export function useTicketOperations(
  selectedProject: Project | null,
  setTickets: (tickets: Ticket[] | ((prev: Ticket[]) => Ticket[])) => void,
  beginMutation: (project: Project) => { isCurrent: () => boolean, finish: () => void },
) {
  const [error, setError] = useState<Error | null>(null)

  // Use ref to always get current selectedProject (prevents stale closure)
  const selectedProjectRef = useRef<Project | null>(selectedProject)

  // Position tracking functionality extracted to dedicated hook
  const {
    storeTicketPosition,
    getTicketPosition,
    clearTicketPosition,
    getAllTicketPositions,
  } = useTicketPosition()

  useEffect(() => {
    selectedProjectRef.current = selectedProject
  }, [selectedProject])

  // Create a new ticket in the selected project
  const createTicket = useCallback(async (title: string, type: string): Promise<Ticket> => {
    const currentProject = selectedProjectRef.current
    if (!currentProject) {
      throw new Error('No project selected')
    }

    const mutation = beginMutation(currentProject)
    try {
      const response = await authFetch(`/api/projects/${currentProject.id}/crs`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          type,
          status: CRStatus.PROPOSED,
          priority: 'Medium',
        }),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || `HTTP ${response.status}`)
      }

      const newTicket = readTicketCreationResponse(await response.json())

      // Add to local state immediately
      if (mutation.isCurrent())
        setTickets((prev: Ticket[]) => [...prev.filter(t => t.code !== newTicket.code), newTicket])

      return newTicket
    }
    catch (error) {
      console.error('Failed to create ticket:', error)
      setError(error as Error)
      throw error
    }
    finally {
      mutation.finish()
    }
  }, [setTickets, beginMutation]) // Removed selectedProject from deps - using ref instead

  // Update a ticket
  const updateTicket = useCallback(async (ticketCode: string, updates: Partial<Ticket>): Promise<Ticket> => {
    const currentProject = selectedProjectRef.current
    if (!currentProject) {
      throw new Error('No project selected')
    }

    // Board moves own their optimistic overlay; keep this snapshot available for rollback.
    const mutation = beginMutation(currentProject)
    try {
      const response = await authFetch(`/api/projects/${currentProject.id}/crs/${ticketCode}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw ticketFileConflict(response.status, errorData) ?? new Error(errorData.error || `HTTP ${response.status}`)
      }

      // Reconcile after settlement; an older PATCH response is not a snapshot.
      return await response.json()
    }
    catch (error) {
      console.error('Failed to update ticket:', error)
      if (!(error instanceof TicketFileConflictError))
        setError(error as Error)
      throw error
    }
    finally {
      mutation.finish()
    }
  }, [beginMutation]) // Removed selectedProject from deps - using ref instead

  // Optimistic update for immediate UI feedback
  const updateTicketOptimistic = useCallback(async (ticketCode: string, updates: Partial<Ticket>, _trackingKey?: string, currentColumnIndex?: number, currentTicketIndex?: number): Promise<Ticket> => {
    // Store position if ticket is being moved to 'On Hold' status
    if (updates.status === CRStatus.ON_HOLD && currentColumnIndex !== undefined && currentTicketIndex !== undefined) {
      storeTicketPosition(ticketCode, currentColumnIndex, currentTicketIndex)
    }

    // Create optimistic ticket for immediate return
    const optimisticTicket: Ticket = {
      code: ticketCode,
      title: '',
      status: CRStatus.PROPOSED,
      type: CRType.FEATURE_ENHANCEMENT,
      priority: 'Medium',
      content: '',
      filePath: '',
      dateCreated: new Date(),
      lastModified: new Date(),
      implementationDate: null,
      phaseEpic: '',
      description: '',
      rationale: '',
      assignee: '',
      implementationNotes: '',
      relatedTickets: [],
      dependsOn: [],
      blocks: [],
      ...updates,
    }

    // Fire-and-forget API call - don't await it
    updateTicket(ticketCode, updates).catch((error) => {
      console.error('Optimistic update failed, reverting:', error)
    })

    // Return immediately with optimistic data
    return optimisticTicket
  }, [updateTicket, storeTicketPosition]) // Removed selectedProject - using ref

  // Delete a ticket from the selected project
  const deleteTicket = useCallback(async (ticketCode: string): Promise<void> => {
    const currentProject = selectedProjectRef.current
    if (!currentProject) {
      throw new Error('No project selected')
    }

    const mutation = beginMutation(currentProject)
    try {
      const response = await authFetch(`/api/projects/${currentProject.id}/crs/${ticketCode}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || `HTTP ${response.status}`)
      }

      // Remove from local state
      if (mutation.isCurrent())
        setTickets((prev: Ticket[]) => prev.filter((t: Ticket) => t.code !== ticketCode))
    }
    catch (error) {
      console.error('Failed to delete ticket:', error)
      setError(error as Error)
      throw error
    }
    finally {
      mutation.finish()
    }
  }, [setTickets, beginMutation]) // Removed selectedProject from deps - using ref instead

  const clearError = useCallback(() => {
    setError(null)
  }, [])

  return {
    createTicket,
    updateTicket,
    updateTicketOptimistic,
    deleteTicket,
    error,
    clearError,
    // Position tracking methods
    storeTicketPosition,
    getTicketPosition,
    clearTicketPosition,
    getAllTicketPositions,
  }
}
