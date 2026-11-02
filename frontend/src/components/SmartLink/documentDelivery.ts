import * as React from 'react'
import { matchPath } from 'react-router-dom'
import { ROUTE_PROJECT_DOCUMENTS, ROUTE_TICKET_SUBDOC } from '../../routes'

/**
 * MDT-248 — contextual delivery for repo-document links.
 *
 * The ticket viewer provides a handler while its modal hosts the markdown;
 * every other surface renders without a provider and `useDocumentDelivery()`
 * returns null, keeping today's router navigation byte-identical (C6).
 */
export interface DocumentDelivery {
  openDocument: (filePath: string) => void
  projectCode?: string
  /** Host pane determines the opposite-side ticket-reference affordance. */
  pane?: 'main' | 'reference'
  /** Explicit Open beside action: deliver to the opposite pane. */
  openTicket?: (href: string) => void
  /** Ordinary same-project ticket activation in reference: follow in reference. */
  followTicket?: (href: string) => void
  openMainDocument?: (filePath: string) => void
}

/** Explicit comparison stays in this project's reference session. */
export function ticketReferenceFromHref(href: string, projectCode: string) {
  try {
    const url = new URL(href, window.location.origin)
    if (url.origin !== window.location.origin)
      return null
    const match = matchPath(ROUTE_TICKET_SUBDOC, url.pathname)
    if (!match || match.params.projectCode !== projectCode || !match.params.ticketKey)
      return null
    return { ticketKey: match.params.ticketKey, subdocumentPath: match.params['*'] || null }
  }
  catch { return null }
}

export const DocumentDeliveryContext = React.createContext<DocumentDelivery | null>(null)

export function useDocumentDelivery(): DocumentDelivery | null {
  return React.useContext(DocumentDeliveryContext)
}

/**
 * Extract the project-relative document path from a documents-route href
 * (`/prj/:code/documents?file=<path>`). Returns null when the href is not a
 * documents route.
 */
export function documentTargetFromHref(href: string, projectCode?: string): string | null {
  try {
    const url = new URL(href, window.location.origin)
    const match = matchPath(ROUTE_PROJECT_DOCUMENTS, url.pathname)
    if (projectCode && (url.origin !== window.location.origin || match?.params.projectCode !== projectCode))
      return null
    if (!url.pathname.endsWith('/documents'))
      return null
    return url.searchParams.get('file')
  }
  catch {
    return null
  }
}
