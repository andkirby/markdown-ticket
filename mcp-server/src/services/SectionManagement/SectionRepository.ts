import type { Project } from '@mdt/shared/models/Project.js'
import type { MarkdownSectionService, SectionMatch } from '@mdt/shared/services/MarkdownSectionService.js'
import type { CRService } from '../../services/crService.js'
import { MarkdownService } from '@mdt/shared/services/MarkdownService.js'
import { ToolError } from '../../utils/toolError.js'
import { PathResolver } from './PathResolver.js'

export interface CRFileContent {
  filePath: string
  title: string
  frontmatter: string
  markdownBody: string
  /** Exact file content read; writes are refused once the file no longer holds it. */
  source: string
  /** Key and creationId of the ticket the lookup found; a write is refused when `source` is another ticket. */
  code?: string
  creationId?: string
}

/** Fresh source snapshots. A cached body cannot establish current section identity. */
export class SectionRepository {
  private pathResolver: PathResolver

  constructor(private crService: CRService, markdownSectionService: typeof MarkdownSectionService) {
    this.pathResolver = new PathResolver(markdownSectionService)
  }

  async find(project: Project, key: string, path: string): Promise<SectionMatch> {
    return this.resolve(await this.readCR(project, key), path, key)
  }

  resolve(snapshot: CRFileContent, path: string, key?: string): SectionMatch {
    return this.pathResolver.resolve(snapshot.markdownBody, path, key).match
  }

  async listAll(project: Project, key: string): Promise<SectionMatch[]> {
    const snapshot = await this.readCR(project, key)
    return this.pathResolver.resolveAll(snapshot.markdownBody)
  }

  async readCR(project: Project, key: string): Promise<CRFileContent> {
    // Preserve shared key-wide ambiguity checks before touching the selected file.
    const ticket = await this.crService.getCR(project, key)
    if (!ticket)
      throw ToolError.toolExecution(`CR '${key}' not found in project`)
    const source = await MarkdownService.readFile(ticket.filePath)
    const frontmatter = source.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)?.[0]
    if (!frontmatter)
      throw ToolError.toolExecution(`Invalid CR file format for ${key}: No YAML frontmatter found`)
    return {
      filePath: ticket.filePath,
      title: ticket.title,
      frontmatter,
      markdownBody: source.slice(frontmatter.length),
      source,
      code: ticket.code,
      creationId: ticket.creationId,
    }
  }
}
