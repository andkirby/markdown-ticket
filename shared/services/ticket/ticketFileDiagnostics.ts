import { realpathSync } from 'node:fs'
import * as path from 'node:path'
import { TICKET_KEY_PATTERN_BODY } from '@mdt/domain-contracts'

/**
 * Problems found while reading ticket files: legacy frontmatter read with a
 * fallback (MDT-298 codec) and ticket-named files without a frontmatter block.
 *
 * Reads record the current problems per file; the process decides how they
 * are shown:
 * - `log` (default, long-lived server and MCP processes): each file's problems
 *   are written to stderr once, and again only when they change.
 * - `collect` (CLI): nothing is printed while reading. The command renders the
 *   problems of the ticket it targets, or one summary for a list.
 *
 * A file that reads cleanly again is forgotten, so long-lived processes stay
 * bounded.
 */

export type TicketFileDiagnosticsMode = 'log' | 'collect'

export interface TicketFileDiagnostic {
  /** Path as passed by the reader. */
  filePath: string
  messages: string[]
}

const TICKET_FILE_NAME = new RegExp(`^${TICKET_KEY_PATTERN_BODY}(?:-.+)?\\.md$`, 'i')
export const MISSING_FRONTMATTER_MESSAGE = 'File has no frontmatter block (a --- fenced YAML header at the top), so it is not read as a ticket. Add the header or move the file out of the tickets directory.'

let mode: TicketFileDiagnosticsMode = 'log'
const current = new Map<string, TicketFileDiagnostic>()
const logged = new Map<string, string>()

/** Same file under a symlinked or relative path counts once. */
function identity(filePath: string): string {
  try {
    return realpathSync(filePath)
  }
  catch {
    return path.resolve(filePath)
  }
}

export function setTicketFileDiagnosticsMode(next: TicketFileDiagnosticsMode): void {
  mode = next
}

/** Only files named like a ticket (`ABC-123.md`, `ABC-123-slug.md`) are reported for a missing frontmatter block. */
export function isTicketFileName(filePath: string): boolean {
  return TICKET_FILE_NAME.test(path.basename(filePath))
}

/** Replace the recorded problems of one file; an empty list clears them. */
export function recordTicketFileDiagnostics(filePath: string | undefined, messages: readonly string[]): void {
  if (messages.length === 0 && current.size === 0 && logged.size === 0)
    return
  const source = filePath || 'ticket content'
  const key = filePath ? identity(filePath) : source
  if (messages.length === 0) {
    current.delete(key)
    logged.delete(key)
    return
  }
  current.set(key, { filePath: source, messages: [...messages] })
  const report = messages.join('\n')
  if (mode !== 'log' || logged.get(key) === report)
    return
  logged.set(key, report)
  for (const message of messages)
    console.warn(`[frontmatter] ${source}: ${message}`)
}

/** Recorded problems, for one file or for every file read so far. */
export function ticketFileDiagnostics(filePath?: string): TicketFileDiagnostic[] {
  if (filePath === undefined)
    return [...current.values()]
  const entry = current.get(identity(filePath))
  return entry ? [entry] : []
}

/** Test and process-reuse helper. */
export function clearTicketFileDiagnostics(): void {
  current.clear()
  logged.clear()
}
