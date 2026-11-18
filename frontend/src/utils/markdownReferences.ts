import type { DocumentReferenceContext } from './documentReferenceResolver'
import { buildDocumentPathWithAnchor, buildTicketPath } from '../routes'
import { resolveDocumentReference } from './documentReferenceResolver'
import { decodeReference, splitLinkAnchor } from './linkTargetPolicy'
import { TICKET_FILENAME_PATTERN, TICKET_TOKEN_PATTERN } from './ticketKeyPatterns'

export interface MarkdownReferenceContext extends DocumentReferenceContext {
  enableDocumentLinks: boolean
}

export interface ProtectedDocumentReference {
  index: number
  href: string
  label: string
  syntax: 'explicit' | 'inline'
}

/** Resolve captured syntax without exposing it to subsequent prose passes. */
export function resolveProtectedReferences(links: string[], references: ProtectedDocumentReference[], ctx: MarkdownReferenceContext): void {
  for (const reference of references) {
    const resolved = resolveDocumentReference(reference.href, ctx, reference.syntax)
    if (resolved !== reference.href)
      links[reference.index] = `[${reference.label}](${resolved})`
  }
}

const DOCUMENT_REFERENCE_PATTERN = /(^|[\s([{<])((?:[\w.-]+\/)*\w[\w.-]*\.(?:md|html)(?:#[A-Za-z0-9][\w.~:/?#[\]@!$&'()*+,;=%-]*)?)(?=$|[\s)\]},>.;:!?'’"])/g

export function isRelativeDocumentHref(href: string): boolean {
  if (!/\.(?:md|html)(?:#[^\s)]*)?$/.test(href)) {
    return false
  }

  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//') || href.startsWith('/')) {
    return false
  }

  DOCUMENT_REFERENCE_PATTERN.lastIndex = 0
  const isMatch = DOCUMENT_REFERENCE_PATTERN.test(` ${href}`)
  DOCUMENT_REFERENCE_PATTERN.lastIndex = 0
  return isMatch
}

const WHOLE_SPAN_DOCUMENT_REFERENCE
  = /^[.\w%-]+(?:\/[. \w%-]+)*\.(?:md|html)(?:#[A-Za-z0-9][\w.~:/?#[\]@!$&'()*+,;=%-]*)?$/

export function isWholeSpanDocumentReference(content: string): boolean {
  if (!WHOLE_SPAN_DOCUMENT_REFERENCE.test(content)) {
    return false
  }
  if (content.includes(' ') && !content.includes('/')) {
    return false
  }
  // .html documents render in the viewer too; the anchored regex already
  // rejects schemes, leading '/', and multi-word command spans.
  if (/\.html(?:#.*)?$/.test(content)) {
    return true
  }
  // Percent-encoded spans decode to their real path before resolution (C4)
  if (content.includes('%')) {
    return true
  }
  return isRelativeDocumentHref(content)
}

export function convertTicketReferences(markdown: string, currentProject: string): string {
  return markdown.replace(TICKET_TOKEN_PATTERN, (match, ticketRef: string) =>
    ticketRef.startsWith(`${currentProject}-`) ? `[${ticketRef}](${buildTicketPath(currentProject, ticketRef)})` : match)
}

export function restoreTicketFilenameRef(
  filename: string,
  ctx: MarkdownReferenceContext & { sourcePath: string },
): string {
  if (!ctx.ticketKey && !ctx.enableDocumentLinks)
    return filename
  const { pathPart: pathPartRaw } = splitLinkAnchor(filename)
  const slashIdx = pathPartRaw.lastIndexOf('/')
  const ticketsArea = ctx.ticketsPath || 'docs/CRs'
  if (slashIdx >= 0 && ctx.enableDocumentLinks && ctx.fileExists) {
    const { pathPart, anchor } = splitLinkAnchor(decodeReference(filename))
    if (
      !pathPart.includes('..')
      && pathPart !== ticketsArea
      && !pathPart.startsWith(`${ticketsArea}/`)
      && ctx.fileExists(pathPart) !== null
    ) {
      return `[${filename}](${buildDocumentPathWithAnchor(ctx.projectCode, pathPart, anchor)})`
    }
  }

  if (!ctx.ticketKey) {
    const resolved = resolveDocumentReference(filename, ctx, 'ticket-filename')
    return `[${filename}](${resolved})`
  }

  const basename = slashIdx >= 0 ? filename.slice(slashIdx + 1) : filename
  const prefix = slashIdx >= 0 ? filename.slice(0, slashIdx + 1) : ''
  const resolved = resolveDocumentReference(basename, ctx)
  return `${prefix}[${basename}](${resolved})`
}

export function convertDocumentReferences(markdown: string, ctx: MarkdownReferenceContext): string {
  return markdown.replace(DOCUMENT_REFERENCE_PATTERN, (match, prefix, filename) => {
    if (ctx.projectCode) {
      const resolved = resolveDocumentReference(filename, ctx, 'prose')
      if (resolved !== filename)
        return `${prefix}[${filename}](${resolved})`
    }
    if (TICKET_FILENAME_PATTERN.test(filename))
      return match
    return `${prefix}[${filename}](${filename})`
  })
}
