import type { MarkdownSectionService, SectionMatch } from '@mdt/shared/services/MarkdownSectionService.js'
import { ToolError } from '../../utils/toolError.js'

/** MCP error adapter; shared owns selector grammar, matching and uniqueness. */
export class PathResolver {
  constructor(private markdownSectionService: typeof MarkdownSectionService) {}

  resolve(document: string, path: string, key?: string): { match: SectionMatch, normalizedPath: string } {
    try {
      const match = this.markdownSectionService.resolveSection(document, path)
      return { match, normalizedPath: match.hierarchicalPath }
    }
    catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      throw ToolError.toolExecution(key && message.startsWith('SECTION_NOT_FOUND:')
        ? message.replace(' not found.', ` not found in CR ${key}.`)
        : `${message}${key ? `\nCR: ${key}` : ''}`)
    }
  }

  resolveAll(document: string): SectionMatch[] {
    return this.markdownSectionService.findSection(document, '')
  }
}
