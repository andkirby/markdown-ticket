import type { DocumentLookup, DocumentReferenceSyntax } from './linkTargetPolicy'
import { buildDocumentPathWithAnchor, buildTicketPath, buildTicketSubDocPath } from '../routes'
import { decodeReference, indexedDocumentTarget, splitLinkAnchor } from './linkTargetPolicy'
import { TICKET_FILENAME_PATTERN, TICKET_SOURCE_PATTERN, TICKET_SUBDOC_PATTERN } from './ticketKeyPatterns'

export interface DocumentReferenceContext extends DocumentLookup {
  sourcePath?: string
  ticketKey?: string
  projectCode: string
  ticketsPath: string
}

/** One target resolver; syntax adapters select only their established index fallback. */
export function resolveDocumentReference(href: string, context: DocumentReferenceContext, syntax: DocumentReferenceSyntax = 'explicit'): string {
  const indexed = indexedDocumentTarget(href, context, syntax)
  if (indexed && context.projectCode)
    return buildDocumentPathWithAnchor(context.projectCode, indexed.filePath, indexed.anchor)
  // Protected prose ticket filenames retain authored encoding in relative fallback.
  const content = syntax === 'inline' ? decodeReference(href) : href
  return resolveSourceDocumentRef(content, context.sourcePath, context.ticketKey, context.projectCode, context.ticketsPath)
}

function classifyTicketsAreaPath(
  resolvedPath: string,
  projectCode: string,
  ticketsPath: string | undefined,
  anchor: string,
): string | null {
  const area = (ticketsPath || 'docs/CRs').replace(/\/+$/, '')
  if (!resolvedPath.startsWith(`${area}/`)) {
    return null
  }
  const rest = resolvedPath.slice(area.length + 1)
  const ticketDocMatch = rest.match(TICKET_FILENAME_PATTERN)
  if (ticketDocMatch) {
    return buildTicketPath(projectCode, ticketDocMatch[1], anchor)
  }
  const subdocMatch = rest.match(TICKET_SUBDOC_PATTERN)
  if (subdocMatch) {
    return buildTicketSubDocPath(projectCode, subdocMatch[1], subdocMatch[2], anchor)
  }
  return null
}

/**
 * Resolve a path relative to a source directory.
 * Handles .., ./, and bare filenames correctly.
 */
function resolveRelativePath(sourceDir: string, relativePath: string): string {
  const sourceParts = sourceDir.replace(/\/$/, '').split('/')
  const relParts = relativePath.split('/')
  const result = [...sourceParts]
  for (const part of relParts) {
    if (part === '..') {
      result.pop()
    }
    else if (part !== '.') {
      result.push(part)
    }
  }
  return result.join('/')
}

/**
 * Ticket sources are relative to the tickets area; other sources are relative
 * to the project root. Ticket-shaped paths retain ticket/subdocument identity
 * in either context. Repository documents use their source directory.
 */
function resolveSourceDocumentRef(
  href: string,
  sourcePath: string | undefined,
  ticketKey: string | undefined,
  projectCode: string,
  ticketsPath: string | undefined,
): string {
  if (!sourcePath) {
    return href // Can't resolve without context
  }

  const { pathPart, anchor } = splitLinkAnchor(href)

  const authoredTicketsAreaHref = classifyTicketsAreaPath(
    pathPart.replace(/^\.\//, ''),
    projectCode,
    ticketsPath,
    anchor,
  )
  if (authoredTicketsAreaHref) {
    return authoredTicketsAreaHref
  }

  if (!TICKET_SOURCE_PATTERN.test(sourcePath)) {
    const sourceDir = sourcePath.includes('/') ? sourcePath.substring(0, sourcePath.lastIndexOf('/')) : ''
    const resolvedPath = resolveRelativePath(sourceDir, pathPart)

    const ticketsAreaHref = classifyTicketsAreaPath(resolvedPath, projectCode, ticketsPath, anchor)
    if (ticketsAreaHref) {
      return ticketsAreaHref
    }

    if (!pathPart.includes('/')) {
      const bareTicketMatch = pathPart.match(TICKET_FILENAME_PATTERN)
      if (bareTicketMatch) {
        return buildTicketPath(projectCode, bareTicketMatch[1], anchor)
      }
    }

    return buildDocumentPathWithAnchor(projectCode, resolvedPath, anchor)
  }

  if (!ticketKey) {
    return href
  }

  const ticketKeyMatch = pathPart.match(TICKET_FILENAME_PATTERN)
  if (ticketKeyMatch) {
    return buildTicketPath(projectCode, ticketKeyMatch[1], anchor)
  }

  if (!pathPart.includes('/') && !pathPart.includes('..')) {
    return buildTicketSubDocPath(projectCode, ticketKey, pathPart, anchor)
  }

  const sourceDir = sourcePath.includes('/') ? sourcePath.substring(0, sourcePath.lastIndexOf('/')) : ''
  let resolvedPath = resolveRelativePath(sourceDir, pathPart)

  if (resolvedPath.startsWith('/')) {
    resolvedPath = resolvedPath.slice(1)
  }

  const resolvedTicketMatch = resolvedPath.match(TICKET_FILENAME_PATTERN)
  if (resolvedTicketMatch) {
    return buildTicketPath(projectCode, resolvedTicketMatch[1], anchor)
  }

  const subdocPrefix = `${ticketKey}/`
  if (resolvedPath.startsWith(subdocPrefix)) {
    let subPath = resolvedPath.slice(subdocPrefix.length)
    if (subPath.startsWith(subdocPrefix)) {
      subPath = subPath.slice(subdocPrefix.length)
    }
    return buildTicketSubDocPath(projectCode, ticketKey, subPath, anchor)
  }

  const otherTicketSubdocMatch = resolvedPath.match(TICKET_SUBDOC_PATTERN)
  if (otherTicketSubdocMatch) {
    return buildTicketSubDocPath(projectCode, otherTicketSubdocMatch[1], otherTicketSubdocMatch[2], anchor)
  }

  const tp = ticketsPath || 'docs/CRs'
  const docsPrefix = tp.split('/').slice(0, -1).join('/') // e.g., "docs" from "docs/CRs"
  const fullPath = docsPrefix ? `${docsPrefix}/${resolvedPath}` : resolvedPath
  return buildDocumentPathWithAnchor(projectCode, fullPath, anchor)
}
