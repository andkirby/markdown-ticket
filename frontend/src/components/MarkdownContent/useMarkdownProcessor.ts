import DOMPurify from 'dompurify'
import MarkdownIt from 'markdown-it'
import anchor from 'markdown-it-anchor'
// @ts-expect-error markdown-it-task-lists has no type declarations
import taskLists from 'markdown-it-task-lists'
import { useEffect, useMemo, useState } from 'react'
import { ensureGlobalLinkConfig, getLinkConfig, subscribeGlobalLinkConfig } from '../../config/linkConfig'
import { ensureDocumentIndex, getCachedDocumentIndex, subscribeDocumentIndex } from '../../utils/documentExistenceCache'
import { classifyLink } from '../../utils/linkProcessor'
import { markdownItWireframePlugin } from '../../utils/markdownItWireframePlugin'
import { markdownItWireloomPlugin } from '../../utils/markdownItWireloomPlugin'
import { preprocessMarkdown } from '../../utils/markdownPreprocessor'
import { escapeHtml } from '../../utils/markdownProtection'
import { processMermaidBlocks } from '../../utils/mermaid'
import { slugify } from '../../utils/slugify'
import { highlightCodeBlocks } from '../../utils/syntaxHighlight'
import { ALLOWED_ATTR, ALLOWED_TAGS } from './domPurifyConfig'

interface LinkConfig {
  enableAutoLinking: boolean
  enableTicketLinks: boolean
  enableDocumentLinks: boolean
}

/** Canonical markdown-it configuration shared by the hook and rendering tests. */
export function createMarkdownConverter(headerLevelStart: number): MarkdownIt {
  // `html: true` passes raw HTML (e.g. `<a href=... target=_blank>`) through to the
  // token stream. Security is enforced downstream — DOMPurify (pipeline step 5 below)
  // strips disallowed tags/attributes/dangerous URI schemes against an explicit
  // allowlist, and SmartLink rebuilds every `<a>` from scratch so author-supplied
  // target/rel/handlers are discarded. See docs/CRs/MDT-195 for the threat model.
  const md = new MarkdownIt({
    html: true,
    breaks: true,
    linkify: true,
    typographer: true,
  })

  // Enable strikethrough (built-in)
  md.enable('strikethrough')

  // Plugins
  md.use(markdownItWireloomPlugin)
  md.use(markdownItWireframePlugin)
  md.use(taskLists, { disabled: true })
  md.use(anchor, {
    slugify,
    level: Array.from({ length: 6 }, (_, i) => i + 1),
    permalink: (slug, _opts, state, idx) => {
      // Wrap heading content in anchor so entire title is clickable
      // Token stream: heading_open [inline] heading_close
      // Insert link_open after heading_open, link_close before heading_close
      const linkOpen = new state.Token('link_open', 'a', 1)
      linkOpen.attrs = [
        ['class', 'header-anchor'],
        ['href', `#${slug}`],
      ]
      linkOpen.info = 'auto'
      const linkClose = new state.Token('link_close', 'a', -1)
      // idx+1 = first content token; splice in link_open there
      state.tokens.splice(idx + 1, 0, linkOpen)
      // Find heading_close (now shifted by +1 due to splice)
      const closeIdx = state.tokens.findIndex(
        (t, i) => i > idx + 2 && t.type === 'heading_close',
      )
      state.tokens.splice(closeIdx, 0, linkClose)
    },
  })

  // Apply headerLevelStart by adjusting heading levels
  if (headerLevelStart > 1) {
    const originalHeadingOpen = md.renderer.rules.heading_open
    md.renderer.rules.heading_open = (tokens, idx, options, env, self) => {
      const token = tokens[idx]
      const level = Number.parseInt(token.tag.slice(1)) // e.g., 'h1' → 1
      const adjusted = Math.min(level + headerLevelStart - 1, 6)
      token.tag = `h${adjusted}`
      if (originalHeadingOpen) {
        return originalHeadingOpen(tokens, idx, options, env, self)
      }
      return self.renderToken(tokens, idx, options)
    }
  }

  return md
}

/**
 * Hook that processes markdown through the rendering pipeline:
 * preprocess → render → mermaid → highlight → sanitize
 */
export function useMarkdownProcessor(
  markdown: string,
  currentProject: string,
  headerLevelStart: number,
  sourcePath?: string,
  ticketsPath?: string,
): string {
  // Get link configuration (outside useMemo to ensure proper caching)
  const linkConfig = getLinkConfig()

  // MDT-237 follow-up: global link defaults come from CONFIG_DIR/config.toml
  // ([links]); load them once and re-render when they arrive.
  const [, setLinkConfigTick] = useState(0)
  useEffect(() => {
    ensureGlobalLinkConfig()
    return subscribeGlobalLinkConfig(() => setLinkConfigTick(t => t + 1))
  }, [])

  // MDT-237 follow-up: load the project document index so inline-code
  // reference resolution can verify target existence (relative → project-root
  // fallback chain). Re-render when the index arrives.
  const [docIndexTick, setDocIndexTick] = useState(0)
  useEffect(() => {
    ensureDocumentIndex(currentProject)
    return subscribeDocumentIndex(currentProject, () => setDocIndexTick(t => t + 1))
  }, [currentProject])

  // Initialize markdown-it converter
  const converter = useMemo(() => createMarkdownConverter(headerLevelStart), [headerLevelStart])

  // Process markdown through the rendering pipeline
  return useMemo(() => {
    if (!markdown) {
      return ''
    }

    try {
      // Step 1: Preprocess markdown with safe link conversion
      const preprocessedMarkdown = preprocessMarkdown(
        markdown,
        currentProject,
        linkConfig,
        sourcePath,
        ticketsPath,
        // Existence oracle over project-relative paths (documents tree);
        // docIndexTick re-runs this memo when the index arrives or refreshes
        (path) => {
          if (docIndexTick < 0) {
            return null
          }
          return getCachedDocumentIndex(currentProject)?.has(path) ?? null
        },
        // Unique-basename disambiguation (D10); null while index unknown
        (basename) => {
          if (docIndexTick < 0) {
            return null
          }
          const matches = getCachedDocumentIndex(currentProject)?.findByBasename(basename) ?? []
          return matches.length === 1 ? matches[0] : null
        },
      )

      // Step 2: Convert markdown to HTML
      const rawHTML = converter.render(preprocessedMarkdown)

      // Step 3: Process Mermaid diagrams
      const mermaidProcessed = processMermaidBlocks(rawHTML)

      // Step 4: Highlight code blocks
      const codeHighlighted = highlightCodeBlocks(mermaidProcessed)

      // Step 5: Sanitize HTML
      const sanitized = DOMPurify.sanitize(codeHighlighted, {
        ALLOWED_TAGS: [...ALLOWED_TAGS],
        ALLOWED_ATTR: [...ALLOWED_ATTR],
      })

      return sanitized
    }
    catch (error) {
      console.error('Markdown processing error:', error)
      // This string skips the sanitizer above, so the message is escaped here.
      return `<div class="text-red-600 p-4 border border-red-200 rounded">Error processing markdown: ${escapeHtml(error instanceof Error ? error.message : 'Unknown error')}</div>`
    }
  }, [markdown, currentProject, converter, linkConfig, sourcePath, ticketsPath, docIndexTick])
}

/**
 * Gets the link configuration for markdown processing.
 * Exported for use in parser options.
 */
export function getLinkConfigForProcessor(): LinkConfig {
  return getLinkConfig()
}

/**
 * Re-export classifyLink for use in parser options.
 */
export { classifyLink }
