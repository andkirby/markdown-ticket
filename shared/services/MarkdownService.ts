import type { Ticket, TicketMetadata } from '../models/Ticket.js'
import type { FrontmatterFieldValue } from './ticket/frontmatterCodec.js'
import type { TicketFileIdentity } from './ticket/ticketFile.js'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { PersistedTicketFrontmatterSchema } from '@mdt/domain-contracts'
import { normalizeTicket, normalizeTicketMetadata } from '../models/Ticket.js'
import { PATTERNS } from '../utils/constants.js'
import { CRService } from './CRService.js'
import { FrontmatterError, readFrontmatter, readMarkdownFrontmatter, renderFrontmatter, updateFrontmatter } from './ticket/frontmatterCodec.js'
import { isSameTicket, replaceTicketFile, ticketReplaced } from './ticket/ticketFile.js'
import { isTicketFileName, MISSING_FRONTMATTER_MESSAGE, recordTicketFileDiagnostics } from './ticket/ticketFileDiagnostics.js'

/** F-W5: a ticket-named file without frontmatter is reported instead of silently skipped. */
function reportMissingFrontmatter(filePath: string | undefined): void {
  if (filePath && isTicketFileName(filePath))
    recordTicketFileDiagnostics(filePath, [MISSING_FRONTMATTER_MESSAGE])
}

/**
 * Unified Markdown Processing Service
 * Handles parsing and generation of markdown files with YAML frontmatter
 */
export class MarkdownService {
  /**
   * Parse markdown file with YAML frontmatter
   */
  static async parseMarkdownFile(
    filePath: string,
    projectPath?: string,
  ): Promise<Ticket | null> {
    try {
      if (!fs.existsSync(filePath)) {
        return null
      }

      const content = fs.readFileSync(filePath, 'utf8')
      const ticket = await this.parseMarkdownContent(
        content,
        filePath,
        projectPath,
      )

      if (ticket) {
        // Get file stats for dates if not in frontmatter
        const stats = fs.statSync(filePath)

        if (!ticket.dateCreated) {
          ticket.dateCreated = stats.birthtime || stats.ctime
        }
        if (!ticket.lastModified) {
          ticket.lastModified = stats.mtime
        }
      }

      return ticket
    }
    catch (error) {
      console.error(`Error parsing markdown file ${filePath}:`, error)
      return null
    }
  }

  /**
   * Parse markdown content with YAML frontmatter
   */
  static async parseMarkdownContent(
    content: string,
    filePath?: string,
    projectPath?: string,
  ): Promise<Ticket | null> {
    try {
      const frontmatterMatch = content.match(PATTERNS.YAML_FRONTMATTER)

      if (!frontmatterMatch) {
        reportMissingFrontmatter(filePath)
        return null
      }

      const yamlContent = frontmatterMatch[1]
      const markdownContent = frontmatterMatch[2]

      // MDT-298: strict YAML first, legacy line reader with a diagnostic otherwise
      const metadata = PersistedTicketFrontmatterSchema.parse(this.parseYamlFrontmatter(yamlContent, filePath))

      if (!metadata) {
        return null
      }

      // MDT-064: Extract title from H1 header with fallback to filename
      // H1 is the authoritative source, frontmatter.title is for compatibility
      let extractedTitle = metadata.title || 'Untitled'
      if (projectPath && filePath) {
        try {
          extractedTitle = await CRService.extractTitle(
            projectPath,
            filePath,
            markdownContent,
          )
        }
        catch (error) {
          console.warn(
            `Failed to extract title from H1 for ${filePath}:`,
            error,
          )
          // Fallback to frontmatter title
        }
      }

      // Process content to hide additional H1 headers (keep only first)
      const processedContent = CRService.processContentForDisplay(
        markdownContent.trim(),
      )

      // Create raw ticket object
      const rawTicket = {
        ...metadata,
        title: extractedTitle, // Use H1-extracted title as authoritative
        content: processedContent,
        filePath: filePath || '',
      }

      // Normalize and return
      return normalizeTicket(rawTicket)
    }
    catch (error) {
      console.error('Error parsing markdown content:', error)
      return null
    }
  }

  /**
   * Generate markdown content with YAML frontmatter
   */
  static generateMarkdownContent(ticket: Ticket): string {
    const frontmatter = this.generateYamlFrontmatter(ticket)
    return `---\n${frontmatter}\n---\n\n${ticket.content}`
  }

  /**
   * Write ticket to markdown file, replacing it atomically.
   */
  static async writeMarkdownFile(filePath: string, ticket: Ticket): Promise<void> {
    try {
      await replaceTicketFile(filePath, this.generateMarkdownContent(ticket))
    }
    catch (error) {
      console.error(`Error writing markdown file ${filePath}:`, error)
      throw error
    }
  }

  /**
   * Read file content asynchronously
   * @param filePath - Absolute path to file
   * @returns File content as string
   * @throws Error with context (path, operation) if fs fails
   */
  static async readFile(filePath: string): Promise<string> {
    try {
      const fs = await import('node:fs/promises')
      return await fs.readFile(filePath, 'utf-8')
    }
    catch (error) {
      // Keep the fs code (ENOENT: moved or deleted) for callers that look the ticket up again.
      throw Object.assign(new Error(`Failed to read file ${filePath}: ${(error as Error).message}`), { code: (error as NodeJS.ErrnoException).code })
    }
  }

  /**
   * Replace a ticket file atomically.
   * @param filePath - Absolute path to file
   * @param content - Content to write
   * @param expected - Content the change was computed from; when the file no
   *   longer holds it, nothing is written and TicketWriteConflictError is thrown
   * @param identity - Key and creationId of the ticket the change is for; when
   *   `expected` is a different ticket, nothing is written and a
   *   non-retryable TicketWriteConflictError is thrown
   * @throws Error with context (path, operation) if fs fails
   */
  static async writeFile(filePath: string, content: string, expected?: string, identity?: TicketFileIdentity): Promise<void> {
    if (identity && expected !== undefined && !isSameTicket(await this.parseMarkdownContent(expected, filePath), identity))
      throw ticketReplaced(filePath)
    await replaceTicketFile(filePath, content, { expected })
  }

  /**
   * Set the frontmatter `lastModified` of a complete ticket file to
   * `timestamp` through the codec, so a multi-line or quoted value is replaced
   * whole. A file without that field, or whose frontmatter cannot be rewritten
   * safely, is returned unchanged.
   */
  static refreshLastModified(markdown: string, timestamp: string): string {
    if (!Object.hasOwn(readMarkdownFrontmatter(markdown)?.data ?? {}, 'lastModified'))
      return markdown
    try {
      return updateFrontmatter(markdown, { lastModified: timestamp })
    }
    catch (error) {
      if (error instanceof FrontmatterError)
        return markdown
      throw error
    }
  }

  /**
   * MDT-298: decode frontmatter through the shared codec. Invalid legacy
   * frontmatter stays readable; its diagnostics go to ticketFileDiagnostics.
   */
  private static parseYamlFrontmatter(
    yamlContent: string,
    filePath?: string,
  ): Record<string, unknown> {
    const { data, diagnostics } = readFrontmatter(yamlContent)
    recordTicketFileDiagnostics(filePath, diagnostics)
    return data
  }

  /**
   * Generate YAML frontmatter from ticket
   */
  private static generateYamlFrontmatter(ticket: Ticket): string {
    const fields: Record<string, FrontmatterFieldValue> = {}
    if (ticket.refs !== undefined)
      fields.refs = ticket.refs

    // Core fields
    if (ticket.creationId)
      fields.creationId = ticket.creationId
    if (ticket.code)
      fields.code = ticket.code
    if (ticket.status)
      fields.status = ticket.status
    if (ticket.type)
      fields.type = ticket.type
    if (ticket.priority)
      fields.priority = ticket.priority
    if (ticket.level)
      fields.level = ticket.level

    // Dates
    if (ticket.dateCreated)
      fields.dateCreated = ticket.dateCreated.toISOString()
    if (ticket.lastModified)
      fields.lastModified = ticket.lastModified.toISOString()
    if (ticket.implementationDate)
      fields.implementationDate = ticket.implementationDate.toISOString()

    // Optional fields
    if (ticket.phaseEpic)
      fields.phaseEpic = ticket.phaseEpic
    if (ticket.assignee)
      fields.assignee = ticket.assignee
    if (ticket.component)
      fields.component = ticket.component
    if (ticket.implementationNotes)
      fields.implementationNotes = ticket.implementationNotes

    // Relationship fields
    if (ticket.relatedTickets.length > 0)
      fields.relatedTickets = ticket.relatedTickets.join(', ')
    if (ticket.dependsOn.length > 0)
      fields.dependsOn = ticket.dependsOn.join(', ')
    if (ticket.blocks.length > 0)
      fields.blocks = ticket.blocks.join(', ')

    return renderFrontmatter(fields)
  }

  /**
   * Scan directory for markdown files
   */
  static async scanMarkdownFiles(
    dirPath: string,
    projectPath?: string,
  ): Promise<Ticket[]> {
    try {
      if (!fs.existsSync(dirPath)) {
        return []
      }

      const files = fs
        .readdirSync(dirPath)
        .filter(file => file.endsWith('.md'))
        .map(file => path.join(dirPath, file))

      const tickets: Ticket[] = []

      for (const filePath of files) {
        const ticket = await this.parseMarkdownFile(filePath, projectPath)
        if (ticket) {
          tickets.push(ticket)
        }
      }

      return tickets
    }
    catch (error) {
      console.error(`Error scanning markdown files in ${dirPath}:`, error)
      return []
    }
  }

  /**
   * MDT-094: Scan directory for markdown files and extract metadata only.
   *
   * Optimized version of scanMarkdownFiles that:
   * - Reads only YAML frontmatter, skips markdown body
   * - Returns TicketMetadata[] (no content field)
   * - Reduces payload size for list operations
   *
   * @param dirPath - Directory to scan for markdown files
   * @param projectPath - Optional project path for H1 title extraction
   * @returns Array of TicketMetadata (without content)
   */
  static async scanTicketMetadata(
    dirPath: string,
    projectPath?: string,
  ): Promise<TicketMetadata[]> {
    try {
      if (!fs.existsSync(dirPath)) {
        return []
      }

      const files = fs
        .readdirSync(dirPath)
        .filter(file => file.endsWith('.md'))
        .map(file => path.join(dirPath, file))

      const metadataList: TicketMetadata[] = []

      for (const filePath of files) {
        try {
          const metadata = await this.extractTicketMetadata(
            filePath,
            projectPath,
          )
          if (metadata) {
            metadataList.push(metadata)
          }
        }
        catch (error) {
          // Log warning and skip problematic files, continue with others
          console.warn(
            `[MDT-094] Warning: Failed to extract metadata from ${filePath}:`,
            error,
          )
        }
      }

      return metadataList
    }
    catch (error) {
      console.error(
        `[MDT-094] Error scanning ticket metadata in ${dirPath}:`,
        error,
      )
      return []
    }
  }

  /**
   * MDT-094: Extract metadata from a single markdown file.
   *
   * Reads only YAML frontmatter, does NOT parse markdown body.
   * This is the key optimization for metadata-only list operations.
   *
   * @param filePath - Path to markdown file
   * @param projectPath - Optional project path for H1 title extraction
   * @returns TicketMetadata or null if file has no valid frontmatter
   */
  static async extractTicketMetadata(
    filePath: string,
    projectPath?: string,
  ): Promise<TicketMetadata | null> {
    try {
      if (!fs.existsSync(filePath)) {
        return null
      }

      // Read file content
      const content = fs.readFileSync(filePath, 'utf8')

      // Match YAML frontmatter only
      const frontmatterMatch = content.match(PATTERNS.YAML_FRONTMATTER)

      if (!frontmatterMatch) {
        reportMissingFrontmatter(filePath)
        return null
      }

      const yamlContent = frontmatterMatch[1]
      const markdownBody = frontmatterMatch[2]

      // Parse YAML frontmatter
      const parsedYaml = PersistedTicketFrontmatterSchema.parse(this.parseYamlFrontmatter(yamlContent, filePath))

      if (!parsedYaml) {
        // Invalid YAML - return null (graceful handling)
        return null
      }

      // MDT-064: Extract title from H1 header with fallback
      let extractedTitle = parsedYaml.title || 'Untitled'
      if (projectPath) {
        try {
          extractedTitle = await CRService.extractTitle(
            projectPath,
            filePath,
            markdownBody,
          )
        }
        catch {
          // Fallback to frontmatter title
        }
      }

      // Get file stats for dates if not in frontmatter
      const stats = fs.statSync(filePath)

      // Build raw metadata object
      const rawMetadata = {
        ...parsedYaml,
        title: extractedTitle,
        filePath,
        dateCreated: parsedYaml.dateCreated || stats.birthtime || stats.ctime,
        lastModified: parsedYaml.lastModified || stats.mtime,
        // content is intentionally NOT included
      }

      // Normalize to TicketMetadata
      return normalizeTicketMetadata(rawMetadata)
    }
    catch (error) {
      console.warn(
        `[MDT-094] Error extracting metadata from ${filePath}:`,
        error,
      )
      return null
    }
  }
}
