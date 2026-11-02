import { useCallback, useEffect, useRef } from 'react'
import { useToast } from '../../hooks/useToast'
import { dataLayer } from '../../services/dataLayer'
import { filePathToApiPath, urlPathToApiPath } from '../../utils/subdocPathValidation'
import { ticketReferenceFromHref } from '../SmartLink/documentDelivery'
import { flattenPickerRows } from './ticketDocumentPickerRows'
import { projectRelativeTicketFile } from './ticketReferencePaths'

/** Resolve explicit comparison intent before changing the reference session. */
export function useTicketReferenceDelivery(
  projectCode: string | undefined,
  ticketsPath: string | undefined,
  isOpen: boolean,
  referencePath: string | null,
  openDocument: (path: string) => void,
  mainLocation?: string,
) {
  const requestRef = useRef(0)
  const notify = useToast()
  useEffect(() => {
    requestRef.current += 1
    return () => {
      requestRef.current += 1
    }
  }, [projectCode, isOpen, referencePath, mainLocation])

  return useCallback(async (href: string) => {
    if (!projectCode || !ticketsPath || !isOpen)
      return
    const target = ticketReferenceFromHref(href, projectCode)
    if (!target)
      return
    const version = ++requestRef.current
    try {
      const ticket = await dataLayer.fetchTicket(projectCode, target.ticketKey)
      if (version !== requestRef.current)
        return
      if (!ticket)
        throw new Error('Ticket not found')
      const selectedPath = target.subdocumentPath ? urlPathToApiPath(target.subdocumentPath) : null
      const file = target.subdocumentPath
        ? flattenPickerRows(ticket.subdocuments ?? []).find(row => row.filePath
          && (row.path === selectedPath || row.alternatePath === selectedPath || filePathToApiPath(row.filePath, ticket.code) === selectedPath))?.filePath
        : ticket.filePath
      const path = file && projectRelativeTicketFile(file, ticketsPath)
      if (!path)
        throw new Error('Document path unavailable')
      openDocument(path)
    }
    catch (error) {
      if (version !== requestRef.current)
        return
      notify.error(`Couldn't open ${target.ticketKey} beside: ${error instanceof Error ? error.message : 'Unable to load ticket'}`)
    }
  }, [projectCode, ticketsPath, isOpen, openDocument, notify])
}
