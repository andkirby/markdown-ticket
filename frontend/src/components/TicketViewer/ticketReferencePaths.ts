import { LINK_TICKET_KEY_PATTERN_BODY } from '../../utils/ticketKeyPatterns'

/** Normalize server ticket paths without guessing a filename or slug. */
export function projectRelativeTicketFile(filePath: string, ticketsPath: string): string | null {
  if (!filePath.trim() || !ticketsPath.trim())
    return null
  const root = ticketsPath.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/$/, '')
  let path = filePath.replace(/\\/g, '/')
  const marker = `/${root}/`
  const anchor = path.lastIndexOf(marker)
  if (anchor >= 0) {
    path = path.slice(anchor + 1)
  }
  if (path.startsWith('/') || /^[A-Z]:/i.test(path) || path.split('/').includes('..')) {
    return null
  }
  return path.startsWith(`${root}/`) ? path : `${root}/${path}`
}

/** Root ticket files and internal documents share the same owner. */
export function ticketOwnerFromPath(path: string, ticketsPath: string): string | null {
  if (!path.startsWith(`${ticketsPath}/`)) {
    return null
  }
  const relative = path.slice(ticketsPath.length + 1)
  return relative.match(new RegExp(`^(${LINK_TICKET_KEY_PATTERN_BODY})(?=/|-|\\.md$)`, 'i'))?.[1] ?? null
}

/** Reader chrome uses the source filename, never the Markdown H1/Jira title. */
export function ticketDocumentLabel(path: string, ticketsPath: string): string {
  const owner = ticketOwnerFromPath(path, ticketsPath)
  if (!owner)
    return path.slice(path.lastIndexOf('/') + 1)
  const relative = path.slice(ticketsPath.length + 1)
  if (!relative.startsWith(`${owner}/`))
    return 'Main'
  return ticketRelativeDocumentLabel(relative.slice(owner.length + 1))
}

/** Filename/namespace presentation shared by navigation and its Settings preview. */
export function ticketRelativeDocumentLabel(relative: string): string {
  const acronyms: Record<string, string> = { bdd: 'BDD', uat: 'UAT', poc: 'PoC' }
  return relative.replace(/\.(md|html?)$/i, '').split(/[/.]/).map(part =>
    acronyms[part.toLowerCase()] ?? part.replace(/[-_]+/g, ' ').replace(/\b\w/g, letter => letter.toUpperCase()),
  ).join(' / ')
}
