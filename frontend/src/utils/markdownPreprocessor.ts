import type { PreprocessorState } from './markdownProtection'
import type { MarkdownReferenceContext } from './markdownReferences'
import { protectCodeBlocks, protectExistingLinks, protectInlineCode, protectTicketFilenames, restoreProtectedContent, safeReplace } from './markdownProtection'
import { convertDocumentReferences, convertTicketReferences, resolveProtectedReferences, restoreTicketFilenameRef } from './markdownReferences'
import { TICKET_KEY_PREFIX_PATTERN } from './ticketKeyPatterns'

function normalizeNestedListIndentation(markdown: string): string {
  return markdown
    .split('\n')
    .map((line) => {
      const match = line.match(/^(\s+)([*+-]|\d+\.)\s+/)
      if (!match) {
        return line
      }

      const indentation = match[1]
      if (indentation.length < 2 || indentation.length % 4 !== 2) {
        return line
      }

      return `${' '.repeat(indentation.length + 2)}${line.slice(indentation.length)}`
    })
    .join('\n')
}

export function preprocessMarkdown(
  markdown: string,
  currentProject: string,
  linkConfig: {
    enableAutoLinking: boolean
    enableTicketLinks: boolean
    enableDocumentLinks: boolean
  },
  sourcePath?: string,
  ticketsPath?: string,
  fileExists?: (projectRelPath: string) => boolean | null,
  findUniqueByBasename?: (basename: string) => string | null,
): string {
  if (!linkConfig.enableAutoLinking)
    return markdown

  const state: PreprocessorState = {
    documentReferences: [],
    linkPlaceholders: [],
    codeBlockPlaceholders: [],
    inlineCodePlaceholders: [],
    ticketFilenamePlaceholders: [],
  }
  const context: MarkdownReferenceContext = {
    sourcePath,
    ticketKey: sourcePath?.match(TICKET_KEY_PREFIX_PATTERN)?.[1],
    projectCode: currentProject,
    ticketsPath: ticketsPath || 'docs/CRs',
    enableDocumentLinks: linkConfig.enableDocumentLinks,
    fileExists,
    findUniqueByBasename,
  }
  let processed = markdown
  try {
    // Protection order is part of the existing syntax contract.
    processed = protectExistingLinks(processed, state, context)
    processed = protectCodeBlocks(processed, state)
    processed = protectInlineCode(processed, state, context)

    // Captured document syntax resolves once, while its placeholders stay protected.
    resolveProtectedReferences(state.linkPlaceholders, state.documentReferences, context)
    processed = normalizeNestedListIndentation(processed)
    processed = protectTicketFilenames(processed, state)

    // Only unprotected prose is eligible for automatic recognition.
    if (linkConfig.enableTicketLinks)
      processed = convertTicketReferences(processed, currentProject)
    if (linkConfig.enableDocumentLinks)
      processed = convertDocumentReferences(processed, context)

    // Ticket filename resolution precedes final restoration to avoid nesting.
    state.ticketFilenamePlaceholders.forEach((filename, index) => {
      const resolved = sourcePath && currentProject
        ? restoreTicketFilenameRef(filename, { ...context, sourcePath })
        : filename
      processed = safeReplace(processed, `__TICKET_FILENAME_PLACEHOLDER_${index}__`, resolved)
    })
    return restoreProtectedContent(processed, state)
  }
  catch (error) {
    console.error('Markdown preprocessing error:', error)
    return restoreProtectedContent(processed, state)
  }
}
