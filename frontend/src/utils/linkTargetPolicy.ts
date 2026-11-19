import { CROSS_PROJECT_TICKET_LINK_PATTERN, TICKET_LINK_PATTERN } from './ticketKeyPatterns'

/** Pure target facts shared by syntax resolution, classification and normalization. */
export function splitLinkAnchor(href: string) {
  const index = href.indexOf('#')
  return index < 0
    ? { pathPart: href, anchor: '' }
    : { pathPart: href.slice(0, index), anchor: href.slice(index) }
}

export function parseTicketReference(href: string) {
  const match = href.match(TICKET_LINK_PATTERN)
  return match ? { ticketKey: match[1], anchor: match[3] } : null
}

export function parseCrossProjectReference(href: string) {
  const match = href.match(CROSS_PROJECT_TICKET_LINK_PATTERN)
  return match ? { projectCode: match[1], ticketKey: `${match[1]}-${match[2]}`, anchor: match[4] } : null
}

export function isExternalHref(href: string): boolean {
  return /^https?:\/\//.test(href) || href.startsWith('mailto:') || href.startsWith('tel:')
}

const WEB_LINK_PROTOCOLS = ['http:', 'https:', 'mailto:', 'tel:']

export function isValidExternalHref(href: string): boolean {
  try {
    return WEB_LINK_PROTOCOLS.includes(new URL(href).protocol)
  }
  catch {
    return false
  }
}

/**
 * True for an absolute URL outside the web link schemes (`javascript:`, `data:`, ...).
 * The URL parser reads the scheme the way a browser does, so case, whitespace and
 * control-character spellings are recognized. Relative references are never flagged.
 */
export function hasNonWebScheme(href: string): boolean {
  try {
    return !WEB_LINK_PROTOCOLS.includes(new URL(href).protocol)
  }
  catch {
    return false
  }
}

/** Decode once; malformed percent sequences retain their authored spelling. */
export function decodeReference(href: string): string {
  try {
    return href.includes('%') ? decodeURIComponent(href) : href
  }
  catch {
    return href
  }
}

export interface DocumentLookup {
  fileExists?: (path: string) => boolean | null
  findUniqueByBasename?: (basename: string) => string | null
}

export type DocumentReferenceSyntax = 'explicit' | 'inline' | 'prose' | 'ticket-filename'

/**
 * Positive knowledge only. Inline and prose retain their established fallback
 * eligibility; explicit Markdown hrefs never acquire an index-based retarget.
 */
export function indexedDocumentTarget(href: string, lookup: DocumentLookup, syntax: DocumentReferenceSyntax) {
  const { fileExists, findUniqueByBasename } = lookup
  if (syntax === 'explicit' || !fileExists || (syntax === 'prose' && !findUniqueByBasename))
    return null
  const { pathPart, anchor } = splitLinkAnchor(syntax === 'prose' ? href : decodeReference(href))
  if (!pathPart || pathPart.includes('..'))
    return null
  if (fileExists(pathPart) === true)
    return { filePath: pathPart, anchor }
  if (syntax !== 'prose' && pathPart.includes('/'))
    return null
  const unique = findUniqueByBasename?.(pathPart.slice(pathPart.lastIndexOf('/') + 1))
  return unique ? { filePath: unique, anchor } : null
}

/** Absence proves missing only inside a directory the existing index covers. */
export interface DocumentCoverage {
  has: (filePath: string) => boolean
  coversPrefix: (prefix: string) => boolean
}

export function documentPathStatus(filePath: string | null, index: DocumentCoverage | null): 'existing' | 'missing' | 'unknown' {
  if (!filePath || !index)
    return 'unknown'
  const prefix = filePath.slice(0, filePath.lastIndexOf('/') + 1)
  if (!index.coversPrefix(prefix))
    return 'unknown'
  return index.has(filePath) ? 'existing' : 'missing'
}

/** Query decoding for existence checks; route delivery remains its own authority. */
export function documentHrefStatus(href: string, index: DocumentCoverage | null) {
  try {
    return documentPathStatus(new URL(href, 'https://mdt.invalid').searchParams.get('file'), index)
  }
  catch {
    return 'unknown'
  }
}
