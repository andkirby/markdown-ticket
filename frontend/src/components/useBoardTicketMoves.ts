import type { Status, Ticket } from '../types'
import { CRStatus } from '@mdt/domain-contracts'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useToast } from '../hooks/useToast'
import { TicketFileConflictError } from '../services/ticketFileConflict'
import { useTicketPosition } from './Column/useTicketPosition'

interface Move { status: Status }
type UpdateTicket = (code: string, updates: Partial<Ticket>) => Promise<Ticket>

function moveError(error: unknown): { message: string, description: string } {
  if (error && typeof error === 'object' && 'response' in error) {
    const response = (error as { response?: { data?: { error?: string, details?: string } } }).response
    return { message: response?.data?.error || 'Failed to update ticket', description: response?.data?.details || '' }
  }
  return { message: error instanceof Error ? error.message : 'Failed to update ticket', description: '' }
}

/** Project-scoped interaction state. The caller remains the ticket snapshot owner. */
export function useBoardTicketMoves(baseTickets: Ticket[], updateTicket: UpdateTicket, canWrite: boolean) {
  const [pending, setPending] = useState<Record<string, Move>>({})
  const latestRef = useRef(new Map<string, Move>())
  const mountedRef = useRef(false)
  const { error: showError } = useToast()
  const { storeTicketPosition, getTicketPosition, clearTicketPosition } = useTicketPosition()

  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  useEffect(() => {
    const timer = setTimeout(() => {
      setPending((prev) => {
        const next = { ...prev }
        for (const ticket of baseTickets) {
          if (next[ticket.code]?.status === ticket.status)
            delete next[ticket.code]
        }
        return Object.keys(next).length === Object.keys(prev).length ? prev : next
      })
    }, 0)
    return () => clearTimeout(timer)
  }, [baseTickets])

  const tickets = useMemo(
    () => baseTickets.map(ticket => pending[ticket.code] ? { ...ticket, ...pending[ticket.code] } : ticket),
    [baseTickets, pending],
  )

  const handleDrop = useCallback(async (status: Status, ticket: Ticket, columnIndex?: number, ticketIndex?: number) => {
    if (!canWrite || ticket.status === status)
      return

    const move = { status }
    latestRef.current.set(ticket.code, move)
    setPending(prev => ({ ...prev, [ticket.code]: move }))
    const storesPosition = status === CRStatus.ON_HOLD && columnIndex !== undefined && ticketIndex !== undefined
    if (storesPosition)
      storeTicketPosition(ticket.code, columnIndex, ticketIndex)

    try {
      await updateTicket(ticket.code, { status })
      if (!mountedRef.current || latestRef.current.get(ticket.code) !== move)
        return
      const restoresPosition = (ticket.status === CRStatus.ON_HOLD || ticket.status === CRStatus.REJECTED)
        && status !== CRStatus.ON_HOLD && status !== CRStatus.REJECTED
      if (restoresPosition)
        clearTicketPosition(ticket.code)
    }
    catch (error) {
      if (!mountedRef.current || latestRef.current.get(ticket.code) !== move)
        return
      setPending((prev) => {
        const next = { ...prev }
        delete next[ticket.code]
        return next
      })
      if (storesPosition)
        clearTicketPosition(ticket.code)
      if (error instanceof TicketFileConflictError) {
        showError(`Couldn't move ${ticket.code}`, { description: error.message })
      }
      else {
        const { message, description } = moveError(error)
        showError(message, { description })
      }
      console.error('Ticket update failed:', ticket.code, error)
    }
  }, [canWrite, updateTicket, storeTicketPosition, clearTicketPosition, showError])

  return { tickets, handleDrop, getTicketPosition, clearTicketPosition }
}
