import type { Project } from '@mdt/shared/models/Project.js'
import type { MarkdownSectionService } from '@mdt/shared/services/MarkdownSectionService.js'
import type { CRService } from '../../services/crService.js'
import { MarkdownService } from '@mdt/shared/services/MarkdownService.js'
import { ContentProcessor } from './ContentProcessor.js'
import { SectionRepository } from './SectionRepository.js'

// TicketWriteConflictError code (shared/services/ticket/ticketFile.ts). Matched by
// code: Jest here cannot load that module from the ESM-only shared/dist.
const TICKET_WRITE_CONFLICT = 'ticket_write_conflict'
const CONFLICT_ATTEMPTS = 3

export type ModifyOperation = 'replace' | 'append' | 'prepend'

/** Key and creationId of the ticket an edit is for (TicketFileIdentity in shared/services/ticket/ticketFile.ts). */
interface TicketIdentity { code?: string, creationId?: string }

export interface ModifyResult {
  success: boolean
  key: string
  sectionPath: string
  operation: ModifyOperation
  contentLength: number
  title: string
  filePath: string
  timestamp: string
  contentModified: boolean
  warningsCount: number
}

/** Resolve and edit the same fresh source snapshot through the existing local writer. */
export class SectionEditor {
  private sectionRepository: SectionRepository

  constructor(crService: CRService, private markdownSectionService: typeof MarkdownSectionService) {
    this.sectionRepository = new SectionRepository(crService, markdownSectionService)
  }

  async replace(project: Project, key: string, section: string, content: string): Promise<ModifyResult> {
    return this.modify(project, key, section, content, 'replace')
  }

  async append(project: Project, key: string, section: string, content: string): Promise<ModifyResult> {
    return this.modify(project, key, section, content, 'append')
  }

  async prepend(project: Project, key: string, section: string, content: string): Promise<ModifyResult> {
    return this.modify(project, key, section, content, 'prepend')
  }

  /**
   * Applied to the latest file: a concurrent change makes the edit run again
   * on the new content, but only on the ticket (key and creationId) the first
   * lookup found.
   */
  private async modify(project: Project, key: string, sectionPath: string, content: string, operation: ModifyOperation): Promise<ModifyResult> {
    let identity: TicketIdentity | undefined
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.modifyOnce(project, key, sectionPath, content, operation, found => identity ??= found)
      }
      catch (error) {
        // A held lock or a different ticket at the path is not resolved by running the edit again. A file
        // that vanished after the lookup (ENOENT: a concurrent rename moved it) is looked up again.
        const conflict = error instanceof Error && 'code' in error && ((error.code === TICKET_WRITE_CONFLICT && !('retryable' in error && error.retryable === false)) || error.code === 'ENOENT')
        if (!conflict || attempt >= CONFLICT_ATTEMPTS)
          throw error
      }
    }
  }

  private async modifyOnce(project: Project, key: string, sectionPath: string, content: string, operation: ModifyOperation, pin: (found: TicketIdentity) => TicketIdentity): Promise<ModifyResult> {
    const snapshot = await this.sectionRepository.readCR(project, key)
    const identity = pin({ code: snapshot.code, creationId: snapshot.creationId })
    const matchedSection = this.sectionRepository.resolve(snapshot, sectionPath, key)
    const processed = ContentProcessor.processContent(content, { operation })
    if (processed.warnings.length)
      console.warn(`Content processing warnings for ${key}:`, processed.warnings)
    const header = ContentProcessor.extractNewHeader(processed.content)
    const sameLevel = header.hasHeader && header.newHeader.match(/^(#{1,6})(?:\s|$)/)?.[1].length === matchedSection.headerLevel
    const sectionBody = sameLevel ? header.remainingContent : processed.content
    let updatedBody: string
    switch (operation) {
      case 'replace':
        updatedBody = this.markdownSectionService.replaceSection(snapshot.markdownBody, matchedSection, sectionBody)
        if (sameLevel) {
          console.warn(`ℹ️ Section "${matchedSection.headerText}" is being renamed to "${header.newHeader}". This is intentional since you provided the new header in the content.`)
          // The replacement changes the body only, so the original heading offsets remain valid.
          updatedBody = this.markdownSectionService.renameSection(updatedBody, matchedSection, header.newHeader)
        }
        break
      case 'append':
        updatedBody = this.markdownSectionService.appendToSection(snapshot.markdownBody, matchedSection, sectionBody)
        break
      case 'prepend':
        updatedBody = this.markdownSectionService.prependToSection(snapshot.markdownBody, matchedSection, sectionBody)
        break
    }
    const now = new Date().toISOString()
    const updated = MarkdownService.refreshLastModified(snapshot.frontmatter + updatedBody, now)
    // Atomic replace, refused if the file no longer holds the snapshot this edit was computed from,
    // or if that snapshot is not the pinned ticket.
    await MarkdownService.writeFile(snapshot.filePath, updated, snapshot.source, identity)
    return {
      success: true,
      key,
      sectionPath: matchedSection.hierarchicalPath,
      operation,
      contentLength: processed.content.length,
      title: snapshot.title,
      filePath: snapshot.filePath,
      timestamp: now,
      contentModified: processed.modified,
      warningsCount: processed.warnings.length,
    }
  }
}
