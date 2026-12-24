/**
 * MDT-300: the one place a ticket file name `<key>-<slug>.md` is built, for
 * create and rename alike. The key must be a canonical ticket key and a
 * user-supplied slug a plain file-name part, so no caller (CLI, REST, MCP,
 * native tools) can place a ticket outside its tickets directory. Unsafe
 * names are rejected, never rewritten.
 */

import { Buffer } from 'node:buffer'
import * as path from 'node:path'
import { CR_CODE_PATTERN, TICKET_NUMBER_MAX_DIGITS } from '@mdt/domain-contracts'

export const INVALID_TICKET_FILE_NAME = 'invalid_ticket_file_name'

/**
 * Longest ticket file name in UTF-8 bytes: the 255-byte name limit of common
 * file systems, less room for the lock and temp names written beside a ticket
 * (`<name>.<host>-<pid>-<start>-<random>.lock`, see ticketFile.ts).
 */
const MAX_FILE_NAME_BYTES = 255 - 64
/** Longest canonical key: a five-character project code, a dash, the most digits. */
const MAX_KEY_LENGTH = 5 + 1 + TICKET_NUMBER_MAX_DIGITS
const MAX_SLUG_BYTES = MAX_FILE_NAME_BYTES - MAX_KEY_LENGTH - '-'.length - '.md'.length
/** Canonical key shape; case is not part of path safety (a lowercase project code is canonicalized elsewhere). */
const KEY = new RegExp(CR_CODE_PATTERN.source, 'i')
// eslint-disable-next-line no-control-regex -- control characters are what this rejects.
const CONTROL_CHARACTER = /[\u0000-\u001F\u007F-\u009F]/

/** A key or slug that cannot be part of a ticket file name; nothing was written. */
export class TicketFileNameError extends Error {
  readonly code = INVALID_TICKET_FILE_NAME

  constructor(readonly field: 'key' | 'slug' | 'name', message: string) {
    super(message)
    this.name = 'TicketFileNameError'
  }
}

function slugProblem(slug: string): string | undefined {
  if (slug.trim() === '')
    return 'it is empty'
  if (/[/\\]/.test(slug))
    return 'it contains a path separator'
  if (/^\.+$/.test(slug))
    return 'it is a dot segment'
  if (CONTROL_CHARACTER.test(slug))
    return 'it contains a control character'
  if (Buffer.byteLength(slug) > MAX_SLUG_BYTES)
    return `it is longer than ${MAX_SLUG_BYTES} bytes`
  return undefined
}

/** Slug derived from a title: lowercase ASCII letters, digits and single dashes, at most 50 characters. */
function titleSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 50)
}

/**
 * `<key>-<slug>.md`, with the supplied slug or one derived from the title.
 * Throws TicketFileNameError for a key not shaped like MDT-001 or a
 * slug that is empty, contains a path separator or control character, is a
 * dot segment, or is too long; any other slug, non-ASCII included, is kept.
 */
export function ticketFileName(key: string, title: string, slug?: string): string {
  if (!KEY.test(key))
    throw new TicketFileNameError('key', `Ticket key ${JSON.stringify(key)} cannot be used in a ticket file name: it is not a canonical key such as MDT-001. Nothing was written.`)
  const problem = slug === undefined ? undefined : slugProblem(slug)
  if (problem)
    throw new TicketFileNameError('slug', `Slug ${JSON.stringify(slug)} cannot be used in a ticket file name: ${problem}. Nothing was written.`)
  return `${key}-${slug ?? titleSlug(title)}.md`
}

/** `fileName` inside `directory`; refused unless the result is a plain name directly in it. */
export function ticketFilePath(directory: string, fileName: string): string {
  const root = path.resolve(directory)
  const filePath = path.resolve(root, fileName)
  if (path.dirname(filePath) !== root || path.basename(filePath) !== fileName)
    throw new TicketFileNameError('name', `Ticket file name ${JSON.stringify(fileName)} does not stay inside the tickets directory. Nothing was written.`)
  return filePath
}
