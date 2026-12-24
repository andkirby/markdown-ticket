import type { Project } from '@mdt/shared/models/Project.js'
import type { Ticket } from '@mdt/shared/models/Ticket.js'
import type { MarkdownSectionService, SectionMatch } from '@mdt/shared/services/MarkdownSectionService.js'
import type { CRService } from '../../services/crService.js'
import { MarkdownService } from '@mdt/shared/services/MarkdownService.js'
import { ToolError } from '../../utils/toolError.js'
import { PathResolver } from './PathResolver.js'

interface CRFileContent {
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
    return this.resolve(await this.readCRForRead(project, key), path, key)
  }

  resolve(snapshot: CRFileContent, path: string, key?: string): SectionMatch {
    return this.pathResolver.resolve(snapshot.markdownBody, path, key).match
  }

  async listAll(project: Project, key: string): Promise<SectionMatch[]> {
    const snapshot = await this.readCRForRead(project, key)
    return this.pathResolver.resolveAll(snapshot.markdownBody)
  }

  /** Snapshot an edit writes against: every file that claims the key counts. */
  async readCR(project: Project, key: string): Promise<CRFileContent> {
    return this.snapshot(key, await this.crService.getCR(project, key))
  }

  /**
   * Snapshot for list and get only: a ticket a linked worktree inherited
   * unchanged does not make the key ambiguous (CRService.getCRForRead). Never
   * write against it.
   */
  async readCRForRead(project: Project, key: string): Promise<CRFileContent> {
    return this.snapshot(key, await this.crService.getCRForRead(project, key))
  }

  // The lookup runs first, so shared key-wide ambiguity checks apply before the selected file is read.
  private async snapshot(key: string, ticket: Ticket | null): Promise<CRFileContent> {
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
