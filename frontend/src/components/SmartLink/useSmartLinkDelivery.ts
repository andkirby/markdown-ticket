import type * as React from 'react'
import type { NormalizedLink } from '../../utils/linkNormalization'
import type { ParsedLink } from '../../utils/linkProcessor'
import { useLocation } from 'react-router-dom'
import { LinkType } from '../../utils/linkProcessor'
import { carryViewParam } from '../routes/viewModeDerivation'
import { documentTargetFromHref, ticketReferenceFromHref, useDocumentDelivery } from './documentDelivery'

/** Derive reader actions from the existing context; no selection or history state. */
export function useSmartLinkDelivery(link: ParsedLink, currentProject: string, documentMissing: boolean, normalized?: NormalizedLink) {
  const location = useLocation()
  const delivery = useDocumentDelivery()
  const isTicketLike = link.type === LinkType.TICKET || link.type === LinkType.CROSS_PROJECT
    || (link.type === LinkType.DOCUMENT && ticketReferenceFromHref(link.href, currentProject) !== null)
  const href = isTicketLike ? carryViewParam(link.href, location.pathname, location.search) : link.href
  const referenceTicket = isTicketLike && delivery?.projectCode && delivery.openTicket
    ? ticketReferenceFromHref(href, delivery.projectCode)
    : null
  const followTicket = referenceTicket && delivery?.pane === 'reference' ? delivery.followTicket : undefined
  const onTicketFollow: React.MouseEventHandler<HTMLAnchorElement> | undefined = followTicket
    ? (event) => {
        if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
          return
        event.preventDefault()
        followTicket(href)
      }
    : undefined
  const paneTarget = delivery && !documentMissing
    ? (normalized?.filePath ?? documentTargetFromHref(link.href))
    : null
  const referenceDocument = link.type === LinkType.DOCUMENT && !documentMissing && !referenceTicket && delivery?.projectCode
    ? documentTargetFromHref(link.href, delivery.projectCode)
    : null
  const openDocumentBeside = referenceDocument && (delivery?.pane === 'reference' ? delivery.openMainDocument : delivery?.openDocument)
  const onOpenTicketBeside = referenceTicket ? () => delivery?.openTicket?.(href) : undefined
  const onOpenDocumentBeside = openDocumentBeside ? () => openDocumentBeside(referenceDocument!) : undefined
  const onDocumentFollow: React.MouseEventHandler<HTMLAnchorElement> | undefined = paneTarget
    ? (event) => {
        event.preventDefault()
        delivery?.openDocument(paneTarget)
      }
    : undefined

  return {
    href,
    pane: delivery?.pane,
    ticketKey: referenceTicket?.ticketKey,
    referenceDocument,
    onOpenTicketBeside,
    onOpenDocumentBeside: onOpenTicketBeside ?? onOpenDocumentBeside,
    onTicketFollow,
    onDocumentFollow: onTicketFollow ?? onDocumentFollow,
  }
}
