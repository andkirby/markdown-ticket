import type { Ticket, TicketMetadata } from '../models/Ticket.js'
import type { FrontmatterFieldValue } from './ticket/frontmatterCodec.js'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { PersistedTicketFrontmatterSchema } from '@mdt/domain-contracts'
import { normalizeTicket, normalizeTicketMetadata } from '../models/Ticket.js'
import { PATTERNS } from '../utils/constants.js'
import { CRService } from './CRService.js'
import { readFrontmatter, renderFrontmatter } from './ticket/frontmatterCodec.js'

// Last diagnostics reported per file: repeated scans stay quiet, and a file
// that reads cleanly again is forgotten, so long-lived processes stay bounded.
const reportedFrontmatterDiagnostics = new Map<string, string>()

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
   * Write ticket to markdown file
   */
  static writeMarkdownFile(filePath: string, ticket: Ticket): void {
    try {
      const content = this.generateMarkdownContent(ticket)

      // Ensure directory exists
      const dir = path.dirname(filePath)
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true })
      }

      fs.writeFileSync(filePath, content, 'utf8')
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
      throw new Error(
        `Failed to read file ${filePath}: ${(error as Error).message}`,
      )
    }
  }

  /**
   * Write file content asynchronously
   * @param filePath - Absolute path to file
   * @param content - Content to write
   * @throws Error with context (path, operation) if fs fails
   */
  static async writeFile(filePath: string, content: string): Promise<void> {
    try {
      const fs = await import('node:fs/promises')
      await fs.writeFile(filePath, content, 'utf-8')
    }
    catch (error) {
      throw new Error(
        `Failed to write file ${filePath}: ${(error as Error).message}`,
      )
    }
  }

  /**
   * MDT-298: decode frontmatter through the shared codec. Invalid legacy
   * frontmatter stays readable and is reported once until its problem changes.
   */
  private static parseYamlFrontmatter(
    yamlContent: string,
    filePath?: string,
  ): Record<string, unknown> {
    const { data, diagnostics } = readFrontmatter(yamlContent)
    const source = filePath || 'ticket content'
    const report = diagnostics.join('\n')
    if (!report) {
      reportedFrontmatterDiagnostics.delete(source)
    }
    else if (reportedFrontmatterDiagnostics.get(source) !== report) {
      reportedFrontmatterDiagnostics.set(source, report)
      for (const diagnostic of diagnostics)
        console.warn(`[frontmatter] ${source}: ${diagnostic}`)
    }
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
