import type { PinItem } from '@mdt/domain-contracts'
import type { NavigateFunction } from 'react-router-dom'
import type { Ticket } from '../../../types'
import { useCallback } from 'react'
import { buildTicketPath } from '../../../routes'

type PinTarget = Pick<PinItem, 'projectCode' | 'ticketCode'>

interface PinActionOptions {
  projectCode?: string
  tickets: Ticket[]
  navigate: NavigateFunction
  removePin: (projectCode: string, ticketCode: string) => boolean
}

/** Project-qualified actions; pin state and write capability stay with usePins. */
export function usePinActions({ projectCode, tickets, navigate, removePin }: PinActionOptions) {
  const resolveMetadata = useCallback((pin: PinTarget) => {
    if (!projectCode || pin.projectCode !== projectCode)
      return null
    const ticket = tickets.find(ticket => ticket.code === pin.ticketCode)
    if (!ticket)
      return null
    return { title: ticket.title, status: ticket.status, priority: ticket.priority }
  }, [projectCode, tickets])

  const openPin = useCallback((pin: PinTarget) => {
    const code = pin.ticketCode.slice(pin.projectCode.length + 1)
    navigate(buildTicketPath(pin.projectCode, `${pin.projectCode}-${code}`))
  }, [navigate])

  const unpin = useCallback((pin: PinTarget) => {
    removePin(pin.projectCode, pin.ticketCode)
  }, [removePin])

  return { resolveMetadata, openPin, unpin }
}
