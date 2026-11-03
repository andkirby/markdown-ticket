/**
 * CLI Output Formatter (MDT-143)
 *
 * Centralizes all terminal output formatting for the CLI.
 * Owns all human-readable output with optional color support.
 *
 * All formatting passes through this module - commands should
 * call formatter functions and console.log/print the result.
 */

import type { BuildIdentity, StagedTicketValidationResult, TicketDiagnostic } from '@mdt/domain-contracts'
import type { Project } from '@mdt/shared/models/Project.js'
import type { Ticket } from '@mdt/shared/models/Ticket.js'
import type { AttrOperation } from '@mdt/shared/services/ticket/types.js'
import { readdirSync, statSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import { getCliConfig } from '../utils/cliConfig.js'

export function formatBuildIdentity(identity: BuildIdentity): string {
  return JSON.stringify(identity, null, 2)
}
import { colorizePath, colorizePriority, colorizeProjectCode, colorizeProjectId, colorizeStatus, colorizeTicketKey, colorizeTitle, colorizeType, shouldUseColor, statusDisplayLabel, visiblePadEnd } from './colors.js'

/** Present shared diagnostic data; policy and message construction stay shared. */
export function formatTicketDiagnostics(diagnostics: TicketDiagnostic[], projectRoot?: string): string {
  return diagnostics.map((diagnostic) => {
    const filePath = projectRoot && isAbsolute(diagnostic.filePath)
      ? relative(projectRoot, diagnostic.filePath)
      : diagnostic.filePath
    const location = diagnostic.line ? `${filePath}:${diagnostic.line}` : filePath
    const lines = [`${diagnostic.severity.toUpperCase()} ${diagnostic.code} ${diagnostic.ticketKey} ${location}`, diagnostic.message]
    if (diagnostic.section)
      lines.push(`Section: ${diagnostic.section}`)
    if (diagnostic.instruction)
      lines.push(`Instruction: ${diagnostic.instruction}`)
    if (diagnostic.correction && !diagnostic.message.includes(diagnostic.correction))
      lines.push(`Correction: ${diagnostic.correction}`)
    return lines.join('\n')
  }).join('\n\n')
}

export function formatTicketValidation(result: StagedTicketValidationResult): string {
  if (!result.applicable)
    return 'No staged MDT project configuration; ticket validation is not applicable.'
  const summary = result.diagnostics.length > 0
    ? `Staged ticket validation failed (${result.checked} ticket(s) checked).`
    : `Staged ticket validation passed (${result.checked} ticket(s) checked).`
  const diagnostics = formatTicketDiagnostics(result.diagnostics)
  return diagnostics ? `${summary}\n\n${diagnostics}` : summary
}

/**
 * Format ticket details for console output
 *
 * Output format:
 * ```
 * MDT-143 CLI access to tickets and projects
 * ────────────────────────────────────────────────────────────
 *   status     In Progress           type       Feature Enhancement
 *   priority   Medium                phase      Phase B (Enhancement)
 *   created    2026-03-15            modified   2026-03-20
 * ────────────────────────────────────────────────────────────
 *   path: docs/CRs/MDT-143-cli-entrypoint-alternative-to-mcp.md
 *   docs/CRs/MDT-143/
 *     bdd.md
 *     sub-folder/
 *     anotherfile.md
 * ```
 *
 * @param ticket - Ticket to format
 * @param projectPath - Optional project root path for relative path calculation
 * @returns Formatted ticket view
 */
export function formatTicketView(ticket: Ticket, projectPath?: string): string {
  const lines: string[] = []
  const useColor = shouldUseColor()

  // Header line with per-element colors
  lines.push(`${useColor ? colorizeTicketKey(ticket.code) : ticket.code} ${useColor ? colorizeTitle(ticket.title) : ticket.title}`)
  lines.push('─'.repeat(60))

  // Metadata fields (2-column layout)
  const fields: Array<{ label: string, value: string, colorFn?: (s: string) => string }> = [
    { label: 'status', value: ticket.status, colorFn: useColor ? colorizeStatus : undefined },
    { label: 'type', value: ticket.type, colorFn: useColor ? colorizeType : undefined },
    { label: 'priority', value: ticket.priority, colorFn: useColor ? colorizePriority : undefined },
  ]

  if (ticket.phaseEpic) {
    fields.push({ label: 'phase', value: ticket.phaseEpic })
  }

  if (ticket.assignee) {
    fields.push({ label: 'assignee', value: ticket.assignee })
  }

  if (ticket.refs?.length)
    fields.push({ label: 'refs', value: ticket.refs.join(', ') })

  if (ticket.component) {
    fields.push({ label: 'component', value: ticket.component })
  }

  if (ticket.dateCreated) {
    fields.push({ label: 'created', value: ticket.dateCreated.toISOString().split('T')[0] })
  }

  if (ticket.lastModified) {
    fields.push({ label: 'modified', value: ticket.lastModified.toISOString().split('T')[0] })
  }

  // Format fields in 2-column layout
  for (let i = 0; i < fields.length; i += 2) {
    const left = fields[i]
    const right = fields[i + 1]

    if (left && right) {
      const leftValue = left.colorFn ? left.colorFn(left.value) : left.value
      const rightValue = right.colorFn ? right.colorFn(right.value) : right.value
      lines.push(`  ${left.label.padEnd(10)} ${leftValue.padEnd(20)}  ${right.label.padEnd(10)} ${rightValue}`)
    }
    else if (left) {
      const leftValue = left.colorFn ? left.colorFn(left.value) : left.value
      lines.push(`  ${left.label.padEnd(10)} ${leftValue}`)
    }
  }

  lines.push('─'.repeat(60))

  // File path (relative or absolute based on config, colored gray)
  if (ticket.filePath) {
    const displayPath = formatPath(ticket.filePath, projectPath)
    lines.push(`  ${useColor ? colorizePath(displayPath) : displayPath}`)
  }

  // Worktree indicator
  if (ticket.inWorktree && ticket.worktreePath) {
    lines.push(`  (in worktree: ${ticket.worktreePath})`)
  }

  // Subdocument listing (1st-level contents of ticket CR directory)
  const subdocs = listSubdocuments(ticket)
  if (subdocs) {
    const crDir = resolve(dirname(ticket.filePath), ticket.code)
    const displayDir = formatPath(crDir, projectPath)
    lines.push(`  ${useColor ? colorizePath(`${displayDir}/`) : `${displayDir}/`}`)
    for (const entry of subdocs) {
      lines.push(`    ${useColor ? colorizePath(entry) : entry}`)
    }
  }

  return lines.join('\n')
}

/**
 * Format ticket list for console output
 *
 * Output format:
 * ```
 * MDT-012 Add CLI access to tickets and projects
 *   Implemented | Feature | High | Phase B
 *   docs/CRs/MDT-012-add-cli-access.md
 * ```
 *
 * @param tickets - Tickets to format
 * @param projectCode - Project code for summary
 * @param projectPath - Optional project root path for relative path calculation
 * @returns Formatted ticket list
 */
export function formatTicketList(tickets: Ticket[], projectCode: string, projectPath?: string): string {
  const lines: string[] = []
  const useColor = shouldUseColor()

  for (const ticket of tickets) {
    // Header line: CODE Title
    const code = useColor ? colorizeTicketKey(ticket.code) : ticket.code
    const title = useColor ? colorizeTitle(ticket.title) : ticket.title
    lines.push(`${code} ${title}`)

    // Pipe-separated metadata line with fixed-width columns
    const STATUS_W = 11
    const TYPE_W = 13
    const PRIORITY_W = 8

    const statusPart = visiblePadEnd(useColor ? colorizeStatus(statusDisplayLabel(ticket.status)) : statusDisplayLabel(ticket.status), STATUS_W)
    const typeFirstWord = ticket.type.split(' ')[0] ?? ticket.type
    const typePart = visiblePadEnd(useColor ? colorizeType(typeFirstWord) : typeFirstWord, TYPE_W)
    const metaParts = [statusPart, typePart]

    if (ticket.priority) {
      const priorityPart = visiblePadEnd(useColor ? colorizePriority(ticket.priority) : ticket.priority, PRIORITY_W)
      metaParts.push(priorityPart)
    }

    if (ticket.phaseEpic) {
      metaParts.push(ticket.phaseEpic)
    }

    lines.push(`  ${metaParts.join(' | ')}`)

    // Path line (colored gray)
    if (ticket.filePath) {
      const displayPath = formatPath(ticket.filePath, projectPath)
      lines.push(`  ${useColor ? colorizePath(displayPath) : displayPath}`)
    }

    // Worktree indicator
    if (ticket.inWorktree && ticket.worktreePath) {
      lines.push(`  (in worktree: ${ticket.worktreePath})`)
    }

    lines.push('') // Blank line between tickets
  }

  // Summary line
  lines.push(`${tickets.length} ticket${tickets.length !== 1 ? 's' : ''} in ${projectCode} project`)

  return lines.join('\n')
}

/**
 * Format ticket list as files only (paths only, one per line).
 */
export function formatTicketListFiles(tickets: Ticket[], projectPath?: string): string {
  return tickets
    .map(t => t.filePath ? formatPath(t.filePath, projectPath) : '')
    .filter(Boolean)
    .join('\n')
}

/**
 * Format ticket list as info without path lines.
 */
export function formatTicketListInfo(tickets: Ticket[], projectCode: string): string {
  const lines: string[] = []
  const useColor = shouldUseColor()

  for (const ticket of tickets) {
    const code = useColor ? colorizeTicketKey(ticket.code) : ticket.code
    const title = useColor ? colorizeTitle(ticket.title) : ticket.title
    lines.push(`${code} ${title}`)

    const STATUS_W = 11
    const TYPE_W = 13
    const PRIORITY_W = 8

    const statusPart = visiblePadEnd(useColor ? colorizeStatus(statusDisplayLabel(ticket.status)) : statusDisplayLabel(ticket.status), STATUS_W)
    const typeFirstWord = ticket.type.split(' ')[0] ?? ticket.type
    const typePart = visiblePadEnd(useColor ? colorizeType(typeFirstWord) : typeFirstWord, TYPE_W)
    const metaParts = [statusPart, typePart]

    if (ticket.priority) {
      const priorityPart = visiblePadEnd(useColor ? colorizePriority(ticket.priority) : ticket.priority, PRIORITY_W)
      metaParts.push(priorityPart)
    }

    if (ticket.phaseEpic) {
      metaParts.push(ticket.phaseEpic)
    }

    lines.push(`  ${metaParts.join(' | ')}`)
  }

  lines.push(`${tickets.length} ticket${tickets.length !== 1 ? 's' : ''} in ${projectCode} project`)
  return lines.join('\n')
}

/**
 * Format project details for console output
 *
 * Output format:
 * ```
 * MDT (markdown-ticket)
 *   name         Markdown Ticket Board
 *   description  Kanban board with markdown-based tickets and MCP integration
 *   path         /Users/kirby/home/markdown-ticket
 *   ticketsPath  docs/CRs
 *   config       .mdt-config.toml
 * ```
 *
 * @param project - Project to format
 * @returns Formatted project view
 */
export function formatProjectView(project: Project): string {
  const lines: string[] = []
  const useColor = shouldUseColor()

  // Header line: CODE (identifier) with per-element colors
  const code = useColor ? colorizeProjectCode(project.project.code) : project.project.code
  const id = useColor ? colorizeProjectId(project.id) : project.id
  lines.push(`${code} (${id})`)

  // Metadata fields (2-column layout where possible)
  const fields = [
    { label: 'name', value: project.project.name },
    { label: 'description', value: project.project.description || '' },
  ]

  // Format fields
  for (const field of fields) {
    if (field.value) {
      lines.push(`  ${field.label.padEnd(12)} ${field.value}`)
    }
  }

  // Path and configuration (colored gray)
  const projectPath = useColor ? colorizePath(project.project.path) : project.project.path
  lines.push(`  ${'path'.padEnd(12)} ${projectPath}`)
  lines.push(`  ${'ticketsPath'.padEnd(12)} ${project.project.ticketsPath}`)
  lines.push(`  ${'config'.padEnd(12)} ${project.project.configFile || '(global-only)'}`)

  return lines.join('\n')
}

/**
 * Format project list for console output
 *
 * Output format:
 * ```
 * MDT | markdown-ticket | Markdown Ticket Board
 *   Kanban board with markdown-based tickets and MCP integration
 *   /Users/kirby/home/markdown-ticket
 *
 * API | api-server | API Server
 *   /Users/kirby/home/api-server
 *
 * 2 projects
 * ```
 *
 * @param projects - Projects to format
 * @returns Formatted project list
 */
export function formatProjectList(projects: Project[]): string {
  const lines: string[] = []
  const useColor = shouldUseColor()

  for (const project of projects) {
    // Header line: CODE | Name
    const code = useColor ? colorizeProjectCode(project.project.code) : project.project.code
    const name = useColor ? colorizeTitle(project.project.name) : project.project.name
    lines.push(`${code} ${name}`)

    // Description (if present)
    if (project.project.description) {
      lines.push(`  ${project.project.description}`)
    }

    // Path (colored gray)
    const projectPath = useColor ? colorizePath(project.project.path) : project.project.path
    lines.push(`  ${projectPath}`)

    // Blank line between projects
    lines.push('')
  }

  // Summary line
  lines.push(`${projects.length} project${projects.length !== 1 ? 's' : ''}`)

  return lines.join('\n')
}

/**
 * Format project initialization success.
 */
export function formatProjectInit(project: Project, targetDir: string): string {
  const lines: string[] = []
  const useColor = shouldUseColor()
  const code = useColor ? colorizeProjectCode(project.project.code) : project.project.code
  const displayDir = useColor ? colorizePath(targetDir) : targetDir

  lines.push(`Initialized project ${code} in ${displayDir}`)
  lines.push(`  ${'config:'.padEnd(10)} ${project.project.configFile}`)
  lines.push(`  ${'tickets:'.padEnd(10)} ${project.project.ticketsPath}`)
  lines.push(`  ${'gitignore:'.padEnd(10)} .gitignore (managed MDT block)`)

  return lines.join('\n')
}

/**
 * Format ticket creation success message
 *
 * @param ticketKey - Created ticket key
 * @param ticketPath - Path to ticket file
 * @param projectPath - Optional project root path for relative path calculation
 * @returns Formatted creation message
 */
export function formatTicketCreate(ticketKey: string, ticketPath: string, projectPath?: string): string {
  const lines: string[] = []
  const useColor = shouldUseColor()

  const displayPath = formatPath(ticketPath, projectPath)
  const coloredKey = useColor ? colorizeTicketKey(ticketKey) : ticketKey
  lines.push(`Created ${coloredKey}`)
  lines.push(`  ${useColor ? colorizePath(displayPath) : displayPath}`)

  return lines.join('\n')
}

/**
 * Format delete confirmation prompt for interactive terminals.
 */
export function formatTicketDeletePrompt(ticketKey: string, title: string): string {
  const useColor = shouldUseColor()
  const key = useColor ? colorizeTicketKey(ticketKey) : ticketKey
  const displayTitle = useColor ? colorizeTitle(title) : title
  return `Delete ${key} (${displayTitle})? [y/N] `
}

/**
 * Format delete cancellation.
 */
export function formatTicketDeleteCancelled(): string {
  return 'Cancelled'
}

/**
 * Format delete success.
 */
export function formatTicketDelete(ticketKey: string, ticketPath: string, projectPath?: string): string {
  const useColor = shouldUseColor()
  const key = useColor ? colorizeTicketKey(ticketKey) : ticketKey
  const displayPath = formatPath(ticketPath, projectPath)
  return `Deleted ${key} ${useColor ? colorizePath(displayPath) : displayPath}`
}

/**
 * Result of a single attribute update operation
 */
export interface AttrUpdateResult {
  field: string
  op: AttrOperation['op']
  oldValue: string
  newValue: string
}

/**
 * Reverse field mapping for CLI display
 */
const REVERSE_FIELD_MAPPING: Record<string, string> = {
  priority: 'priority',
  phaseEpic: 'phase',
  assignee: 'assignee',
  component: 'component',
  relatedTickets: 'related',
  dependsOn: 'depends',
  blocks: 'blocks',
  implementationDate: 'impl-date',
  implementationNotes: 'impl-notes',
  status: 'status',
}

/**
 * Format ticket attribute update confirmation (pipe-separated format)
 *
 * Format: `Updated MDT-143 | status: In Progress → Implemented`
 * No-op:  `MDT-143 | status: unchanged (Implemented)`
 *
 * @param ticketKey - Ticket key
 * @param results - Array of update results with old/new values
 * @returns Formatted attribute update message
 */
export function formatTicketAttrPipe(ticketKey: string, results: AttrUpdateResult[]): string {
  const useColor = shouldUseColor()
  const coloredKey = useColor ? colorizeTicketKey(ticketKey) : ticketKey
  const lines: string[] = []

  for (const result of results) {
    const cliField = REVERSE_FIELD_MAPPING[result.field] || result.field
    const isNoop = result.oldValue === result.newValue

    if (isNoop) {
      lines.push(`${coloredKey} | ${cliField}: unchanged (${result.newValue})`)
    }
    else {
      lines.push(`${coloredKey} | ${cliField}: ${result.oldValue} → ${result.newValue}`)
    }
  }

  return lines.join('\n')
}

/**
 * Format ticket rename confirmation
 *
 * Format: `Renamed MDT-143 | Old Title → New Title`
 *         `  docs/CRs/MDT-143-old-slug.md → docs/CRs/MDT-143-new-slug.md`
 *
 * @param ticketKey - Ticket key
 * @param oldTitle - Previous title
 * @param newTitle - New title
 * @param oldPath - Previous file path
 * @param newPath - New file path
 * @param projectPath - Optional project root path for relative path calculation
 * @returns Formatted rename message
 */
export function formatTicketRename(
  ticketKey: string,
  oldTitle: string,
  newTitle: string,
  oldPath: string,
  newPath: string,
  projectPath?: string,
): string {
  const useColor = shouldUseColor()
  const coloredKey = useColor ? colorizeTicketKey(ticketKey) : ticketKey
  const lines: string[] = []

  lines.push(`Renamed ${coloredKey} | ${oldTitle} → ${newTitle}`)

  const oldDisplay = formatPath(oldPath, projectPath)
  const newDisplay = formatPath(newPath, projectPath)

  if (oldDisplay !== newDisplay) {
    lines.push(`  ${useColor ? colorizePath(oldDisplay) : oldDisplay} → ${useColor ? colorizePath(newDisplay) : newDisplay}`)
  }

  return lines.join('\n')
}

/**
 * Format file path based on CLI configuration
 *
 * - If absolutePath config is true: show absolute path
 * - Otherwise: show path relative to project root
 *
 * @param filePath - File path to format
 * @param projectPath - Optional project root path
 * @returns Formatted path (absolute or relative)
 */
function formatPath(filePath: string, projectPath?: string): string {
  const config = getCliConfig()

  // If absolute path is configured, return absolute path
  if (config.ticket.absolutePath || !projectPath) {
    return filePath
  }

  // Try to make path relative to project root
  // Remove leading project path if present
  if (filePath.startsWith(projectPath)) {
    const relativePath = filePath.slice(projectPath.length)
    // Remove leading slash if present
    return relativePath.startsWith('/') ? relativePath.slice(1) : relativePath
  }

  // If path doesn't start with project path, return as-is
  return filePath
}

/**
 * List 1st-level entries in a ticket's CR directory.
 *
 * Derives the CR directory from the ticket code and the ticket file path parent.
 * The CR directory is expected at `{ticketsPath}/{ticket.code}/`.
 * Returns sorted entries (files as-is, directories with trailing /),
 * or null if no CR directory exists or it's empty.
 *
 * @param ticket - Ticket with code and filePath
 * @returns Sorted array of entry names, or null if no subdocuments
 */
function listSubdocuments(ticket: Ticket): string[] | null {
  // CR directory is a sibling of the ticket file: dirname(filePath)/ticket.code
  const crDir = resolve(dirname(ticket.filePath), ticket.code)

  // Check if the CR directory exists and is actually a directory
  let stat: ReturnType<typeof statSync>
  try {
    stat = statSync(crDir)
  }
  catch {
    return null
  }

  if (!stat.isDirectory()) {
    return null
  }

  // Read 1st-level entries
  let entries: string[]
  try {
    entries = readdirSync(crDir)
  }
  catch {
    return null
  }

  if (entries.length === 0) {
    return null
  }

  // Sort: directories first, then files, alphabetically within each group
  const sorted = entries.sort((a, b) => {
    const aDir = isDirectorySafe(crDir, a)
    const bDir = isDirectorySafe(crDir, b)
    if (aDir && !bDir)
      return -1
    if (!aDir && bDir)
      return 1
    return a.localeCompare(b)
  })

  // Append trailing / for directories
  return sorted.map((entry) => {
    if (isDirectorySafe(crDir, entry)) {
      return `${entry}/`
    }
    return entry
  })
}

/** Safely check if an entry is a directory */
function isDirectorySafe(parentDir: string, entry: string): boolean {
  try {
    return statSync(resolve(parentDir, entry)).isDirectory()
  }
  catch {
    return false
  }
}
