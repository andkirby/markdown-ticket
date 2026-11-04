import type { Ticket } from '../../types'
import { useCallback, useEffect, useRef, useState } from 'react'
import { dataLayer } from '../../services/dataLayer'
import { useEventBus } from '../../services/eventBus'

/** Full detail reads are scoped to one open reader identity and request order. */
export function useTicketRealtime(ticket: Ticket | null, isOpen: boolean, projectCode?: string, projectId = projectCode) {
  const [currentTicket, setCurrentTicket] = useState<Ticket | null>(ticket)
  const identityRef = useRef({ projectCode, code: ticket?.code, isOpen, request: 0 })
  if (identityRef.current.projectCode !== projectCode || identityRef.current.code !== ticket?.code || identityRef.current.isOpen !== isOpen) {
    identityRef.current = { projectCode, code: ticket?.code, isOpen, request: 0 }
  }
  const metadataRef = useRef(ticket)
  metadataRef.current = ticket

  const refreshTicket = useCallback(async () => {
    const current = identityRef.current
    const header = metadataRef.current
    if (!current.isOpen || !current.projectCode || !current.code || header?.kind === 'projected')
      return null
    const request = ++current.request
    try {
      const full = await dataLayer.fetchTicket(current.projectCode, current.code)
      if (identityRef.current !== current || current.request !== request)
        return null
      // Replace canonical fields so absent/cleared values cannot survive a merge.
      setCurrentTicket(full ? { ...full, kind: header?.kind, readOnly: header?.readOnly, stale: header?.stale } : null)
      return full
    }
    catch (error) {
      console.error('Failed to refresh open ticket:', error)
      return null
    }
  }, [])

  useEffect(() => {
    setCurrentTicket(prev => ticket && prev?.code === ticket.code
      ? { ...ticket, content: ticket.content || prev.content, subdocuments: ticket.subdocuments ?? prev.subdocuments }
      : ticket)
    if (ticket && !ticket.content)
      void refreshTicket()
    return () => {
      identityRef.current.request++
    }
  }, [ticket, projectCode, isOpen, refreshTicket])

  const matches = useCallback((eventProject: string, code: string) => {
    const current = identityRef.current
    return current.isOpen && current.code === code
      && [current.projectCode, projectId].some(id => id?.toUpperCase() === eventProject.toUpperCase())
  }, [projectId])

  useEventBus('ticket:updated', useCallback((event) => {
    if (matches(event.payload.projectId, event.payload.ticketCode))
      void refreshTicket()
  }, [matches, refreshTicket]))
  useEventBus('ticket:deleted', useCallback((event) => {
    if (matches(event.payload.projectId, event.payload.ticketCode)) {
      identityRef.current.request++
      setCurrentTicket(null)
    }
  }, [matches]))
  useEventBus('sse:reconnected', useCallback(() => {
    void refreshTicket()
  }, [refreshTicket]))

  return { currentTicket, refreshTicket }
}
