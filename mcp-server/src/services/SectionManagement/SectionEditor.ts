import type { Project } from '@mdt/shared/models/Project.js'
import type { MarkdownSectionService } from '@mdt/shared/services/MarkdownSectionService.js'
import type { CRService } from '../../services/crService.js'
import { MarkdownService } from '@mdt/shared/services/MarkdownService.js'
import { ContentProcessor } from './ContentProcessor.js'
import { SectionRepository } from './SectionRepository.js'

export type ModifyOperation = 'replace' | 'append' | 'prepend'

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

  private async modify(project: Project, key: string, sectionPath: string, content: string, operation: ModifyOperation): Promise<ModifyResult> {
    const snapshot = await this.sectionRepository.readCR(project, key)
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
    const frontmatter = snapshot.frontmatter.replace(/^lastModified:[^\r\n]*$/m, `lastModified: ${now}`)
    await MarkdownService.writeFile(snapshot.filePath, frontmatter + updatedBody)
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
