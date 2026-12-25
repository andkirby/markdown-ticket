/**
 * CLI Ticket Create Command (MDT-143)
 *
 * Implements ticket create command with order-independent token parsing.
 * Supports type/priority tokens, quoted titles, and optional slug.
 * Reads content from stdin when piped.
 */

import type { Project } from '@mdt/shared/models/Project.js'
import type { TicketData } from '@mdt/shared/models/Ticket.js'
import type { CreateTokenRejection } from '@mdt/shared/services/ticket/createMarker.js'
import type { StructuredOutputOptions } from '../output/structured.js'
import process from 'node:process'
import { CRPriority, CRType } from '@mdt/domain-contracts/types'
import { ProjectService } from '@mdt/shared/services/ProjectService.js'
import { conflictingCreateToken, isCreateMarkerShape, lookupCreateEnumToken, resolveCreateMarker, unknownCreateToken } from '@mdt/shared/services/ticket/createMarker.js'
import { TicketService } from '@mdt/shared/services/TicketService.js'
import { formatTicketCreate, formatTicketDiagnostics } from '../output/formatter.js'
import { CliCommandError, formatTicketForStructured, getOutputFormat, writeStructuredSuccess } from '../output/structured.js'
import { readStdin } from '../utils/stdin.js'

function createTokenError(rejection: CreateTokenRejection): CliCommandError {
  return new CliCommandError('INVALID_CREATE_TOKEN', rejection.message, {
    hint: rejection.hint,
    validTypes: rejection.validTypes,
    validPriorities: rejection.validPriorities,
  })
}

/**
 * True when the token is an explicitly quoted title (quote characters retained
 * when tests invoke the parser directly; a real shell strips them, which is
 * why bare-word handling below cannot rely on quotes alone).
 */
function isQuotedTitle(token: string): boolean {
  return (token.startsWith('\'') && token.endsWith('\''))
    || (token.startsWith('"') && token.endsWith('"'))
}

/**
 * Parsed create tokens
 */
interface ParsedTokens {
  type: string
  priority: string
  title: string
  slug: string | null
}

/** Fields named explicitly by positional tokens or options; unset fields stay undefined. */
interface CreateFields {
  type?: string
  priority?: string
  title?: string
  slug?: string
}

/** Explicit create options; the native create tool uses only these (MDT-300 AC-14). */
export interface CreateFieldOptions {
  type?: string
  title?: string
  slug?: string
}

interface CreateCommandOptions extends StructuredOutputOptions, CreateFieldOptions {
  stdin?: boolean
  project?: string
}

/** Set a field once; a different second value is a conflict, never a silent override. */
function assignField(fields: CreateFields, field: keyof CreateFields, value: string, token: string): void {
  const current = fields[field]
  if (current !== undefined && current !== value)
    throw createTokenError(conflictingCreateToken(token, field, current, value))
  fields[field] = value
}

function applyMarker(fields: CreateFields, marker: string): void {
  const result = resolveCreateMarker(marker)
  if (!result.ok)
    throw createTokenError(result.rejection)
  for (const kind of ['type', 'priority'] as const) {
    const value = result.marker[kind]
    if (value !== undefined)
      assignField(fields, kind, value, marker)
  }
}

/**
 * An explicit title is a quoted or multi-word token that is neither an enum value (canonical
 * multi-word values like "Feature Enhancement" are enums, not titles) nor a marker.
 */
function isExplicitTitle(token: string): boolean {
  return (isQuotedTitle(token) || token.includes(' '))
    && lookupCreateEnumToken(token) === undefined
    && !(isCreateMarkerShape(token) && !isQuotedTitle(token))
}

/**
 * Two explicit titles cannot both be the title: the extra one is a mistyped marker such as
 * "Typo Debt/medium" (MDT-300 review). Report the slash-containing candidate when there is one.
 */
function rejectSecondExplicitTitle(tokens: string[]): void {
  const titles = tokens.filter(isExplicitTitle)
  if (titles.length < 2)
    return
  const marker = titles.find(token => !isQuotedTitle(token) && token.includes('/'))
  if (marker !== undefined) {
    const part = marker.split('/').find(candidate => lookupCreateEnumToken(candidate) === undefined)
    throw createTokenError(unknownCreateToken(marker, part?.trim().toLowerCase()))
  }
  throw createTokenError(unknownCreateToken(titles[0]))
}

function titleFromSlug(slug: string): string {
  return slug
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

/**
 * Parse positional tokens into the fields they name. Marker rules come from the shared
 * createMarker module, so `--type` and positional markers accept and reject the same values.
 *
 * Rules:
 * - Type/priority tokens and `type/priority` markers in either order; a part may be a
 *   canonical multi-word value (`Technical Debt/medium`, MDT-299 F-C1)
 * - Quoted or multi-word text: title; a second explicit title is rejected
 * - Unquoted dashed text: slug (or title and slug when no title came first)
 * - Unknown explicit type/priority tokens are rejected (MDT-263): every part of a
 *   slash-combined token and every standalone single-word dash-less token must be a known
 *   value unless it is serving as the title (no quoted or multi-word title token present).
 */
function parseCreateFields(tokens: string[]): CreateFields {
  rejectSecondExplicitTitle(tokens)
  const fields: CreateFields = {}
  const hasExplicitTitle = tokens.some(isExplicitTitle)

  for (const token of tokens) {
    if (isCreateMarkerShape(token) && !isQuotedTitle(token)) {
      applyMarker(fields, token)
      continue
    }

    const enumToken = lookupCreateEnumToken(token)
    if (enumToken !== undefined) {
      assignField(fields, enumToken.kind, enumToken.value, token)
      continue
    }

    if (isQuotedTitle(token)) {
      fields.title = token.slice(1, -1)
      continue
    }

    // Token with spaces is a title (e.g. unquoted multi-word passed by shell)
    if (token.includes(' ')) {
      fields.title = token
      continue
    }

    // Dashed token: explicit slug after a title, otherwise both title and slug
    if (token.includes('-')) {
      if (fields.title === undefined) {
        fields.title = titleFromSlug(token)
        fields.slug = token
      }
      else {
        fields.slug = token
      }
      continue
    }

    // Once any title is determined — explicit (quoted/multi-word) or derived (an earlier bare
    // word) — an unknown dash-less single word can only be a misspelled type/priority token or
    // junk. Reject it instead of silently swallowing or double-titling (MDT-263). As the only
    // title-ish material it stays the documented single-word title derivation.
    if (hasExplicitTitle || fields.title !== undefined)
      throw createTokenError(unknownCreateToken(token))
    fields.title = token
  }
  return fields
}

/**
 * Combine positional tokens with the explicit `--type`, `--title` and `--slug` options.
 * `--title` and `--slug` are taken verbatim. A field named both ways with different values is
 * rejected (MDT-300 AC-14).
 */
export function resolveCreateInput(tokens: string[], options: CreateFieldOptions = {}): ParsedTokens {
  const fields: CreateFields = {}
  if (options.type !== undefined)
    applyMarker(fields, options.type)
  if (options.title !== undefined)
    fields.title = options.title
  if (options.slug !== undefined)
    fields.slug = options.slug

  const positional = parseCreateFields(tokens)
  for (const field of ['type', 'priority', 'title', 'slug'] as const) {
    const value = positional[field]
    if (value !== undefined)
      assignField(fields, field, value, value)
  }

  if (fields.title === undefined || fields.title === '') {
    throw new Error('Usage: mdt-cli create <type>[/<priority>] \'<title>\' [slug]\n'
      + '       mdt-cli create --type <type>[/<priority>] --title <title> [--slug <slug>]\n'
      + 'Example: mdt-cli create bug "Fix login timeout"')
  }

  return {
    type: fields.type ?? CRType.FEATURE_ENHANCEMENT,
    priority: fields.priority ?? CRPriority.MEDIUM,
    title: fields.title,
    slug: fields.slug ?? null,
  }
}

/**
 * Parse positional tokens to extract type, priority, title, and slug.
 *
 * @param tokens - Array of token strings
 * @returns Parsed type, priority, title, and slug
 */
export function parseCreateTokens(tokens: string[]): ParsedTokens {
  return resolveCreateInput(tokens)
}

/**
 * Ticket create action handler
 *
 * @param tokens - Array of positional tokens (type, priority, title, slug)
 * @param options - Commander options object
 * @throws Process.exit(1) on error
 */
export async function ticketCreateAction(
  tokens: string[],
  options: CreateCommandOptions,
): Promise<void> {
  // Parse tokens and explicit options to extract type, priority, title, slug
  const { type, priority, title, slug } = resolveCreateInput(tokens, options)

  // Check for stdin content
  let content: string | undefined
  if (options.stdin || !process.stdin.isTTY) {
    const stdinContent = await readStdin()
    if (stdinContent) {
      content = stdinContent
    }
  }

  // Resolve project: explicit --project wins, otherwise cwd detection
  const projectService = new ProjectService(true) // quiet=true
  let project: Project
  if (options.project) {
    const resolved = await projectService.getProjectByCodeOrIdFrom(options.project)
    if (!resolved) {
      throw new CliCommandError('PROJECT_NOT_FOUND', `Project ${options.project} not found`, { projectCode: options.project })
    }
    project = resolved
  }
  else {
    const result = await projectService.resolveCurrentProject()
    if (!result.data) {
      throw new Error('No project context found. Run from a project directory.')
    }
    project = result.data
  }

  // Build ticket data
  const ticketData: TicketData = {
    title,
    type,
    priority,
    content,
    ...(slug && { slug }),
  }

  // Create the ticket via TicketService
  const ticketService = new TicketService(true)
  const { ticket, diagnostics } = await ticketService.createCRWithDiagnostics(project, type, ticketData)

  const outputFormat = getOutputFormat(options)
  if (outputFormat !== 'human') {
    writeStructuredSuccess(
      outputFormat,
      'ticket.create',
      {
        ticket: formatTicketForStructured(ticket, project.project.path),
        created: true,
      },
      {
        projectCode: project.project.code,
        projectId: project.id,
      },
      diagnostics,
    )
    return
  }

  // Print success message
  const projectPath = project.project.path
  console.log(formatTicketCreate(ticket.code, ticket.filePath, projectPath))
  if (diagnostics.length > 0)
    console.log(formatTicketDiagnostics(diagnostics, projectPath))
}
