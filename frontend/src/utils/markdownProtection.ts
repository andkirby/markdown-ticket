import type { MarkdownReferenceContext, ProtectedDocumentReference } from './markdownReferences'
import { isRelativeDocumentHref, isWholeSpanDocumentReference } from './markdownReferences'
import { TICKET_KEY_PATTERN_BODY } from './ticketKeyPatterns'

export interface PreprocessorState {
  documentReferences: ProtectedDocumentReference[]
  ticketFilenamePlaceholders: string[]
  linkPlaceholders: string[]
  codeBlockPlaceholders: string[]
  inlineCodePlaceholders: string[]
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function safeReplace(text: string, placeholder: string, replacement: string): string {
  return text.split(placeholder).join(replacement)
}

export function protectCodeBlocks(markdown: string, state: PreprocessorState): string {
  const lines = markdown.split('\n')
  let inCodeBlock = false
  let codeBlockStart = -1
  const codeBlocks: string[] = []
  let processed = markdown

  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith('```')) {
      if (!inCodeBlock) {
        inCodeBlock = true
        codeBlockStart = i
      }
      else {
        inCodeBlock = false
        const codeBlock = lines.slice(codeBlockStart, i + 1).join('\n')
        codeBlocks.push(codeBlock)
      }
    }
  }

  codeBlocks.forEach((block) => {
    const placeholder = `__CODE_BLOCK_PLACEHOLDER_${state.codeBlockPlaceholders.length}__`
    state.codeBlockPlaceholders.push(block)
    processed = safeReplace(processed, block, placeholder)
  })

  return processed
}

export function protectInlineCode(markdown: string, state: PreprocessorState, ctx: MarkdownReferenceContext): string {
  return markdown.replace(/`[^`\n]+`/g, (match) => {
    const content = match.slice(1, -1)
    if (
      ctx
      && ctx.enableDocumentLinks
      && ctx.sourcePath
      && ctx.projectCode
      && isWholeSpanDocumentReference(content)
    ) {
      const index = state.linkPlaceholders.length
      state.documentReferences.push({ index, href: content, label: match, syntax: 'inline' })
      state.linkPlaceholders.push(match)
      return `__LINK_PLACEHOLDER_${index}__`
    }

    if (ctx && ctx.enableDocumentLinks) {
      const urlMatch = content.match(/https?:\/\/[a-zA-Z0-9][^\s)]*/)
      if (urlMatch) {
        const url = urlMatch[0]
        const before = content.slice(0, urlMatch.index ?? 0)
        const after = content.slice((urlMatch.index ?? 0) + url.length)
        const html = `<code>${escapeHtml(before)}<a href="${escapeHtml(url)}">${escapeHtml(url)}</a>${escapeHtml(after)}</code>`
        const placeholder = `__LINK_PLACEHOLDER_${state.linkPlaceholders.length}__`
        state.linkPlaceholders.push(html)
        return placeholder
      }
    }
    const placeholder = `__INLINE_CODE_PLACEHOLDER_${state.inlineCodePlaceholders.length}__`
    state.inlineCodePlaceholders.push(match)
    return placeholder
  })
}

export function protectExistingLinks(markdown: string, state: PreprocessorState, ctx: MarkdownReferenceContext): string {
  return markdown.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, text, href) => {
    const index = state.linkPlaceholders.length
    if (ctx.sourcePath && ctx.projectCode && isRelativeDocumentHref(href)) {
      state.documentReferences.push({ index, href, label: text, syntax: 'explicit' })
    }
    const placeholder = `__LINK_PLACEHOLDER_${index}__`
    state.linkPlaceholders.push(match)
    return placeholder
  })
}

export function restoreProtectedContent(markdown: string, state: PreprocessorState): string {
  let processed = markdown

  state.codeBlockPlaceholders.forEach((code, index) => {
    const placeholder = `__CODE_BLOCK_PLACEHOLDER_${index}__`
    processed = safeReplace(processed, placeholder, code)
  })

  state.inlineCodePlaceholders.forEach((code, index) => {
    const placeholder = `__INLINE_CODE_PLACEHOLDER_${index}__`
    processed = safeReplace(processed, placeholder, code)
  })

  state.linkPlaceholders.forEach((link, index) => {
    const placeholder = `__LINK_PLACEHOLDER_${index}__`
    processed = safeReplace(processed, placeholder, link)
  })

  const remainingPlaceholders = processed.match(/__[A-Z_]+_PLACEHOLDER_\d+__/g)
  if (remainingPlaceholders) {
    console.warn('Cleaning up unrestored placeholders:', remainingPlaceholders)
    remainingPlaceholders.forEach((placeholder) => {
      processed = safeReplace(processed, placeholder, '')
    })
  }

  return processed
}

/** Protect whole ticket filenames before prose-key recognition. */
export function protectTicketFilenames(markdown: string, state: PreprocessorState): string {
  const ticketFilenamePattern = new RegExp(`(?<![\\w-])((?:[\\w.%-]+/)*${TICKET_KEY_PATTERN_BODY}(?!\\d)\\S*\\.(?:md|html)(?:#\\S+)?)\\b`, 'g')
  return markdown.replace(ticketFilenamePattern, (match) => {
    const placeholder = `__TICKET_FILENAME_PLACEHOLDER_${state.ticketFilenamePlaceholders.length}__`
    state.ticketFilenamePlaceholders.push(match)
    return placeholder
  })
}
