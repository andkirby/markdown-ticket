/**
 * MDT-248 — display helpers for pane document paths.
 *
 * Separate module (not TicketSidePane.tsx) so non-component consumers — the
 * session pill host, the persisted-session store tests, the document-mode
 * main pane — can share them (react-refresh/only-export-components bans
 * mixed exports in component files).
 */

import { authFetch } from '@/auth/authFetch'
import { dataLayer } from '@/services/dataLayer'
import { extractDocumentFrontmatter } from '@/utils/documentFrontmatter'
import { filePathToApiPath } from '@/utils/subdocPathValidation'
import { projectRelativeTicketFile, ticketOwnerFromPath } from './ticketReferencePaths'

/** "docs/some-dir/deep-dive.md" → "Deep Dive" — title fallback when no parsed H1 is known. */
export function humanizePaneTitle(path: string): string {
  const base = path.slice(path.lastIndexOf('/') + 1).replace(/\.[^.]+$/, '')
  return base.replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim().replace(/\b\w/g, c => c.toUpperCase())
}

export interface PaneDoc {
  path: string
  title: string
  /** Raw leading YAML frontmatter, shown collapsed like the documents viewer */
  frontmatter: string | null
  body: string
  isHtml: boolean
  dateCreated?: Date | string | null
  lastModified?: Date | string | null
}

function isHtmlPath(path: string): boolean {
  return /\.html?$/i.test(path)
}

/**
 * First `# ` heading becomes the pane title and is stripped from the body
 *  (mirrors how the ticket viewer strips its own H1). Leading YAML
 *  frontmatter is split off and shown as a collapsed disclosure, matching
 *  the documents viewer — inline it would render as a setext heading.
 */
export function parseDocument(path: string, markdown: string): PaneDoc {
  const isHtml = isHtmlPath(path)
  const { frontmatter, body: source } = isHtml
    ? { frontmatter: null, body: markdown }
    : extractDocumentFrontmatter(markdown)
  const lines = source.split('\n')
  const h1Index = lines.findIndex(line => /^#[ \t]/.test(line))
  if (h1Index >= 0) {
    const title = lines[h1Index].slice(1).trim()
    const body = lines.filter((_, index) => index !== h1Index).join('\n').replace(/^\n+/, '')
    return { path, title, frontmatter, body, isHtml }
  }
  return { path, title: humanizePaneTitle(path), frontmatter, body: source, isHtml }
}

export async function defaultFetchContent(projectId: string, filePath: string): Promise<string> {
  const response = await authFetch(
    `/api/documents/content?projectId=${encodeURIComponent(projectId)}&filePath=${encodeURIComponent(filePath)}`,
  )
  if (!response.ok) {
    throw new Error(`Failed to load ${filePath}`)
  }
  return response.text()
}

/**
 * Tickets may live outside documentPaths (for example .tickets). Use their
 * existing read APIs; repository documents retain the Documents API policy.
 */
export async function fetchReferenceDocument(projectId: string, filePath: string, ticketsPath?: string): Promise<PaneDoc> {
  const owner = ticketsPath && ticketOwnerFromPath(filePath, ticketsPath)
  if (!owner || !ticketsPath) {
    return parseDocument(filePath, await defaultFetchContent(projectId, filePath))
  }
  const relative = filePath.slice(ticketsPath.length + 1)
  if (relative.startsWith(`${owner}/`)) {
    const result = await dataLayer.fetchSubDocument(projectId, owner, filePathToApiPath(relative, owner))
    return { ...parseDocument(filePath, result.content), dateCreated: result.dateCreated, lastModified: result.lastModified }
  }
  const ticket = await dataLayer.fetchTicket(projectId, owner)
  if (!ticket || projectRelativeTicketFile(ticket.filePath, ticketsPath) !== filePath) {
    throw new Error(`Ticket document not found: ${filePath}`)
  }
  return { ...parseDocument(filePath, ticket.content), title: ticket.title, dateCreated: ticket.dateCreated, lastModified: ticket.lastModified }
}
