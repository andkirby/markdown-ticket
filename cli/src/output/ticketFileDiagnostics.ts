import type { TicketFileDiagnostic } from '@mdt/shared/services/ticket/ticketFileDiagnostics.js'
import path from 'node:path'
import { TICKET_KEY_PATTERN_BODY } from '@mdt/domain-contracts'
import { MISSING_FRONTMATTER_MESSAGE, setTicketFileDiagnosticsMode, ticketFileDiagnostics } from '@mdt/shared/services/ticket/ticketFileDiagnostics.js'

/**
 * F-W4: ticket file problems (legacy frontmatter, missing frontmatter) found
 * while a command reads tickets go to stderr only, so JSON/YAML stdout stays
 * clean. A command for one ticket prints that ticket's problems; a list prints
 * one summary line. Other commands print none.
 */

const KEY_PREFIX = new RegExp(`^${TICKET_KEY_PATTERN_BODY}`, 'i')
const MAX_LISTED = 10

/** Stop shared reads from printing per file; this module renders instead. */
export function collectTicketFileDiagnostics(): void {
  setTicketFileDiagnosticsMode('collect')
}

/** Problems of the ticket a command targeted. */
export function reportTicketFileDiagnostics(filePath: string | undefined): void {
  if (!filePath)
    return
  for (const entry of ticketFileDiagnostics(filePath)) {
    for (const message of entry.messages)
      console.error(`[frontmatter] ${entry.filePath}: ${message}`)
  }
}

function label(entry: TicketFileDiagnostic): string {
  const name = path.basename(entry.filePath)
  return name.match(KEY_PREFIX)?.[0].toUpperCase() ?? name
}

/** One line for everything a list read. */
export function formatTicketFileDiagnosticsSummary(entries: readonly TicketFileDiagnostic[]): string | undefined {
  if (entries.length === 0)
    return undefined
  const missing = entries.filter(entry => entry.messages.includes(MISSING_FRONTMATTER_MESSAGE)).length
  const legacy = entries.length - missing
  const kinds = [
    legacy ? `${legacy} with legacy frontmatter` : '',
    missing ? `${missing} without frontmatter (not listed)` : '',
  ].filter(Boolean).join(', ')
  const labels = [...new Set(entries.map(label))].sort()
  const listed = labels.slice(0, MAX_LISTED).join(', ') + (labels.length > MAX_LISTED ? `, and ${labels.length - MAX_LISTED} more` : '')
  return `[frontmatter] ${entries.length} ticket file${entries.length === 1 ? '' : 's'} need attention (${kinds}): ${listed}. Run "mdt-cli ticket get <key>" for details.`
}

export function reportTicketFileDiagnosticsSummary(): void {
  const summary = formatTicketFileDiagnosticsSummary(ticketFileDiagnostics())
  if (summary)
    console.error(summary)
}
