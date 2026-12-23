import type { Project } from '../../models/Project.js'
import type {
  Ticket,
  TicketData,
} from '../../models/Ticket.js'
import type { ProjectService } from '../ProjectService.js'
import type { TemplateService } from '../TemplateService.js'

import type { FrontmatterFields, FrontmatterFieldValue } from './frontmatterCodec.js'
import type { TicketIdentityInventory } from './TicketIdentityService.js'
import type { TicketRepository } from './TicketRepository.js'
import type { ResolvedTicketLocation } from './types.js'
import { readFile, realpath } from 'node:fs/promises'
import * as path from 'node:path'
import {
  CoordinatorError,
} from '@mdt/domain-contracts'
import fs from 'fs-extra'
import {
  arrayToString,
} from '../../models/Ticket.js'
import { DEFAULTS } from '../../utils/constants.js'

import { scanTicketIdentities, TicketIdentityConflictError } from '../ticket/TicketIdentityService.js'
import { renderFrontmatter, updateFrontmatter } from './frontmatterCodec.js'
import { createTicketFile, moveTicketFile, replaceTicketFile, retryOnWriteConflict } from './ticketFile.js'

export class MarkdownTicketRepository implements TicketRepository {
  constructor(private config: Pick<ProjectService, 'getProjectConfig'>, private templateService: Pick<TemplateService, 'getTemplate'>) {}
  inventory(project: Project) {
    const config = this.config.getProjectConfig(project.project.path)
    return scanTicketIdentities(project.project.path, config?.project?.ticketsPath ?? project.project.ticketsPath ?? DEFAULTS.TICKETS_PATH, project.project.code)
  }

  async readIdentified(inventory: TicketIdentityInventory, key: string, location: ResolvedTicketLocation): Promise<Ticket | null> {
    const resolvedRoot = await realpath(location.projectRoot)
    const resolvedDirectory = await realpath(path.resolve(location.projectRoot, location.ticketsPath))
    const candidate = inventory.files.find(file => file.code.toUpperCase() === key.toUpperCase()
      && (path.dirname(file.absolutePath) === resolvedDirectory || path.dirname(path.dirname(file.absolutePath)) === resolvedDirectory))
    if (!candidate)
      return null
    const { MarkdownService } = await import('../MarkdownService.js')
    const logicalPath = path.join(location.projectRoot, path.relative(resolvedRoot, candidate.absolutePath))
    const targetCR = await MarkdownService.parseMarkdownFile(logicalPath, location.projectRoot)

    if (!targetCR) {
      return null
    }
    if (targetCR.code.toUpperCase() !== key.toUpperCase() || targetCR.creationId !== candidate.creationId)
      throw new TicketIdentityConflictError(key, [candidate.relativePath])

    return targetCR
  }

  readContent(filePath: string): Promise<string> { return readFile(filePath, 'utf-8') }
  async parseContent(content: string, filePath: string): Promise<Ticket | null> {
    const { MarkdownService } = await import('../MarkdownService.js')
    return MarkdownService.parseMarkdownContent(content, filePath)
  }

  /** Atomic replace; with `expected`, fails with TicketWriteConflictError if the file changed since it was read. */
  writeContent(filePath: string, content: string, expected?: string): Promise<void> {
    return replaceTicketFile(filePath, content, { expected })
  }

  async remove(filePath: string): Promise<void> { await fs.remove(filePath) }
  async scan(directory: string, root: string): Promise<Ticket[]> {
    const { MarkdownService } = await import('../MarkdownService.js')
    return MarkdownService.scanMarkdownFiles(directory, root)
  }

  async create(ticket: Ticket, data: TicketData, exclusive: boolean, onBodySource?: (source: 'generated' | 'supplied') => void): Promise<Ticket> {
    const markdownContent = this.format(ticket, data, onBodySource)
    ticket.content = markdownContent
    // Never replace an existing file. An exclusive (reserved) create may be
    // retried, so an existing file with the same content counts as created.
    try {
      await createTicketFile(ticket.filePath, markdownContent)
    }
    catch (error) {
      if (!exclusive || (error as NodeJS.ErrnoException).code !== 'EEXIST')
        throw error
      const existing = await readFile(ticket.filePath, 'utf8')
      if (existing !== markdownContent) {
        throw new CoordinatorError('reservation_state_conflict', {
          message: `reserved ticket path already exists with different content: ${path.basename(ticket.filePath)}`,
        })
      }
    }
    // The projected header must use the durable file timestamp, not the
    // in-memory creation timestamp. Later edits read `lastModified` from the
    // same filesystem metadata; using different clocks would make the first
    // legitimate projection update look like a divergence.
    ticket.lastModified = (await fs.stat(ticket.filePath)).mtime

    return ticket
  }

  /**
   * Retitle in place, then rename in one atomic step. An interruption between
   * the two leaves one file with the new title under the old name; running the
   * rename again completes it. Each step fails with TicketWriteConflictError
   * when the file changed after it was read.
   */
  async rename(ticket: Ticket, key: string, title: string, newSlug?: string): Promise<void> {
    await retryOnWriteConflict(() => this.renameOnce(ticket, key, title, newSlug))
  }

  private async renameOnce(ticket: Ticket, key: string, title: string, newSlug?: string): Promise<void> {
    const content = await readFile(ticket.filePath, 'utf-8')

    // Replace first H1 with new title
    const updatedContent = content.replace(
      /^#\s+(?:\S.*|[\t\v\f \xA0\u1680\u2000-\u200A\u202F\u205F\u3000\uFEFF])$/m,
      `# ${title}`,
    )

    // Determine new slug and filename
    const slug = newSlug ?? this.slug(title)
    const dir = path.dirname(ticket.filePath)
    const newFilename = `${key}-${slug}.md`
    const newFilePath = path.join(dir, newFilename)

    if (updatedContent !== content)
      await replaceTicketFile(ticket.filePath, updatedContent, { expected: content })
    if (newFilePath !== ticket.filePath)
      await moveTicketFile(ticket.filePath, newFilePath, { expected: updatedContent })
  }

  format(
    ticket: Ticket,
    data: TicketData,
    onBodySource?: (source: 'generated' | 'supplied') => void,
  ): string {
    const sections: string[] = []

    // YAML frontmatter - only mandatory fields + optional fields with values
    const fields: Record<string, FrontmatterFieldValue> = { code: ticket.code }
    if (ticket.refs !== undefined)
      fields.refs = ticket.refs
    if (ticket.creationId)
      fields.creationId = ticket.creationId
    fields.status = ticket.status
    fields.dateCreated = ticket.dateCreated?.toISOString() || new Date().toISOString()
    fields.type = ticket.type
    fields.priority = ticket.priority
    if (ticket.level)
      fields.level = ticket.level

    // Optional fields - only include if they have values
    if (ticket.phaseEpic)
      fields.phaseEpic = ticket.phaseEpic
    if (ticket.relatedTickets && ticket.relatedTickets.length > 0)
      fields.relatedTickets = arrayToString(ticket.relatedTickets)
    if (ticket.dependsOn && ticket.dependsOn.length > 0)
      fields.dependsOn = arrayToString(ticket.dependsOn)
    if (ticket.blocks && ticket.blocks.length > 0)
      fields.blocks = arrayToString(ticket.blocks)
    if (ticket.assignee)
      fields.assignee = ticket.assignee
    if (ticket.component)
      fields.component = ticket.component
    if (ticket.implementationDate)
      fields.implementationDate = ticket.implementationDate.toISOString()
    if (ticket.implementationNotes)
      fields.implementationNotes = ticket.implementationNotes

    sections.push('---')
    sections.push(renderFrontmatter(fields))
    sections.push('---')
    sections.push('')

    // Content
    if (data.content?.trim()) {
      onBodySource?.('supplied')
      // MDT-064: CLI title is always the authoritative H1.
      // Strip any leading H1 from content to prevent content from overriding the CLI title.
      const strippedContent = data.content.replace(/^#\s+.+\n*/m, '')
      sections.push(`# ${ticket.title}`)
      sections.push('')
      sections.push(strippedContent.trim())
    }
    else {
      onBodySource?.('generated')
      // Use type-specific template from TemplateService
      const template = this.templateService.getTemplate(ticket.type)

      // Replace placeholder title in template
      const templateContent = template.template
        .replace('[Research Title]', ticket.title)
        .replace('[Bug Title]', ticket.title)
        .replace('[Feature Title]', ticket.title)
        .replace('[Architecture Title]', ticket.title)
        .replace('[Technical Debt Title]', ticket.title)
        .replace('[Documentation Title]', ticket.title)

      // If template already has H1, use it as-is
      if (templateContent.trim().startsWith('# ')) {
        sections.push(templateContent)
      }
      else {
        // Add H1 if template doesn't have one
        sections.push(`# ${ticket.title}`)
        sections.push('')
        sections.push(templateContent)
      }
    }

    return sections.join('\n')
  }

  /** MDT-298: edit through the shared codec; throws FrontmatterError instead of returning invalid content. */
  updateFrontmatter(content: string, fields: FrontmatterFields): string {
    return updateFrontmatter(content, fields)
  }

  slug(title: string): string {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 50)
  }
}
