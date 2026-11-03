import MarkdownIt from 'markdown-it'

interface HeadingIdentity {
  title: string
  level?: number
}

export interface SectionMatch {
  headerText: string
  headerLevel: number
  startLine: number
  endLine: number
  content: string
  hierarchicalPath: string
  /** Original-source UTF-16 offsets, never offsets in the parser's normalized text. */
  sourceSpan?: { start: number, bodyStart: number, end: number }
  ancestors?: HeadingIdentity[]
  ambiguous?: boolean
}

const markdown = new MarkdownIt('commonmark')

function normalizeTitle(title: string): string {
  return title.replace(/^\d+\.\s*/, '').trim().toLowerCase()
}

function encodeHeading(heading: HeadingIdentity): string {
  const title = heading.title.replace(/\\/g, '\\\\').replace(/\//g, '\\/').replace(/^#/, '\\#')
  return `${'#'.repeat(heading.level!)} ${title}`.trimEnd()
}

/** Slash is a delimiter unless escaped. Parse level prefixes before unescaping titles. */
function parseSelector(selector: string): HeadingIdentity[] {
  const parts: string[] = []
  let part = ''
  for (let i = 0; i < selector.length; i++) {
    const char = selector[i]
    if (char === '\\') {
      const next = selector[++i]
      if (!next || !['\\', '/', '#'].includes(next))
        throw new Error('SECTION_INVALID: Invalid selector escape. Use list and copy a Selector value; escape slash as \\/ and backslash as \\\\.')
      part += `\\${next}`
    }
    else if (char === '/') {
      parts.push(part)
      part = ''
    }
    else {
      part += char
    }
  }
  parts.push(part)
  return parts.map((raw) => {
    const text = raw.trim()
    if (!text)
      throw new Error('SECTION_INVALID: Invalid empty selector segment. Use list and copy a Selector value.')
    const prefix = text.match(/^(#{1,6})(?:\s+|$)/)
    const title = (prefix ? text.slice(prefix[0].length) : text).replace(/\\([\\/#])/g, '$1')
    return { title: normalizeTitle(title), level: prefix?.[1].length }
  })
}

function lineStarts(source: string): number[] {
  const starts = [0]
  for (const match of source.matchAll(/\r\n|\r|\n/g)) starts.push(match.index! + match[0].length)
  return starts
}

function spanOf(section: SectionMatch): NonNullable<SectionMatch['sourceSpan']> {
  if (!section.sourceSpan)
    throw new Error('Section source span is missing; resolve the section from the current source before editing.')
  return section.sourceSpan
}

function lineEnding(source: string, section: SectionMatch): string {
  const span = spanOf(section)
  return source.slice(span.start, span.bodyStart).match(/\r\n|\r|\n/)?.[0]
    ?? source.match(/\r\n|\r|\n/)?.[0] ?? '\n'
}

/** One Markdown index and exact, unique selector contract for all section consumers. */
export class MarkdownSectionService {
  static findSection(content: string, sectionPath: string): SectionMatch[] {
    const sections = this.parseAllSections(content)
    if (sectionPath === '')
      return sections
    const wanted = parseSelector(sectionPath)
    return sections.filter((section) => {
      const ancestry = section.ancestors!
      if (wanted.length > ancestry.length)
        return false
      const suffix = ancestry.slice(-wanted.length)
      return wanted.every((part, i) => part.title === normalizeTitle(suffix[i].title)
        && (part.level === undefined || part.level === suffix[i].level))
    })
  }

  static resolveSection(content: string, sectionPath: string): SectionMatch {
    if (!sectionPath.trim())
      throw new Error('SECTION_INVALID: Section identifier cannot be empty. Use operation="list" and copy a Selector value.')
    const matches = this.findSection(content, sectionPath)
    if (matches.length === 1)
      return matches[0]
    if (matches.length > 1) {
      const duplicate = new Set(matches.map(m => m.hierarchicalPath)).size < matches.length
        || matches.some(m => m.ambiguous)
      throw new Error(`SECTION_AMBIGUOUS: Multiple sections match '${sectionPath}'. Use a unique hierarchical path:\n${matches.map(m => `  - ${JSON.stringify(m.hierarchicalPath)}`).join('\n')}${duplicate ? '\nDuplicate full paths remain ambiguous; rename duplicate headings in the source document before retrying.' : ''}`)
    }
    const sections = this.findSection(content, '')
    throw new Error(`SECTION_NOT_FOUND: Section '${sectionPath}' not found. Use operation="list" and copy a Selector value.${sections.length <= 10 ? `\nAvailable selectors:\n${sections.map(s => `  - ${JSON.stringify(s.hierarchicalPath)}`).join('\n')}` : ''}`)
  }

  /** Compatibility entrypoint now refuses ambiguity rather than selecting the first match. */
  static findHierarchicalSection(content: string, path: string): SectionMatch | null {
    const matches = this.findSection(content, path)
    return matches.length ? this.resolveSection(content, path) : null
  }

  static replaceSection(content: string, section: SectionMatch, newContent: string): string {
    const span = spanOf(section)
    // Retain the established H1 protection for empty/header-only replacements.
    const replacement = newContent.trim()
    if (section.headerLevel === 1 && section.content.trim()
      && (!replacement || /^#{1,6}(?:[ \t][^\r\n]*)?$/.test(replacement))) {
      return content
    }
    const eol = lineEnding(content, section)
    const needsLeadingBreak = span.bodyStart === span.start
      || !/[\r\n]$/.test(content.slice(span.start, span.bodyStart))
    const trailing = span.end < content.length ? `${eol}${eol}` : (/[\r\n]$/.test(content) ? eol : '')
    const body = replacement ? `${needsLeadingBreak ? eol : ''}${eol}${replacement}${trailing}` : ''
    return content.slice(0, span.bodyStart) + body + content.slice(span.end)
  }

  static appendToSection(content: string, section: SectionMatch, additionalContent: string): string {
    const span = spanOf(section)
    const addition = additionalContent.trim()
    if (!addition)
      return content
    const eol = lineEnding(content, section)
    const before = content.slice(0, span.end)
    const separator = before.endsWith(`${eol}${eol}`) ? '' : before.endsWith(eol) ? eol : `${eol}${eol}`
    const trailing = span.end < content.length ? `${eol}${eol}` : (/[\r\n]$/.test(content) ? eol : '')
    return before + separator + addition + trailing + content.slice(span.end)
  }

  static prependToSection(content: string, section: SectionMatch, additionalContent: string): string {
    const span = spanOf(section)
    const addition = additionalContent.trim()
    if (!addition)
      return content
    const eol = lineEnding(content, section)
    const heading = content.slice(0, span.bodyStart)
    const separator = /[\r\n]$/.test(heading) ? eol : `${eol}${eol}`
    const body = content.slice(span.bodyStart, span.end)
    const trailing = body || span.end < content.length ? `${eol}${eol}` : (/[\r\n]$/.test(content) ? eol : '')
    return heading + separator + addition + trailing + content.slice(span.bodyStart)
  }

  static renameSection(content: string, section: SectionMatch, newHeader: string): string {
    const span = spanOf(section)
    const originalHeading = content.slice(span.start, span.bodyStart)
    const ending = originalHeading.match(/(?:\r\n|\r|\n)$/)?.[0] ?? ''
    return content.slice(0, span.start) + newHeader + ending + content.slice(span.bodyStart)
  }

  private static parseAllSections(content: string): SectionMatch[] {
    const starts = lineStarts(content)
    const tokens = markdown.parse(content, {})
    const sections: SectionMatch[] = []
    const stack: SectionMatch[] = []
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i]
      if (token.type !== 'heading_open' || token.level !== 0 || !token.map)
        continue
      const level = Number(token.tag.slice(1))
      const title = tokens[i + 1].content.trim()
      const start = starts[token.map[0]] ?? content.length
      while (stack.length && stack[stack.length - 1].headerLevel >= level) {
        const previous = stack.pop()!
        previous.endLine = token.map[0]
        previous.sourceSpan!.end = start
        previous.content = content.slice(previous.sourceSpan!.bodyStart, start).trim()
      }
      const ancestors = [...stack.map(s => s.ancestors![s.ancestors!.length - 1]), { title, level }]
      const bodyStart = starts[token.map[1]] ?? content.length
      const section: SectionMatch = {
        headerText: `${'#'.repeat(level)} ${title}`.trimEnd(),
        headerLevel: level,
        startLine: token.map[0],
        endLine: starts.length,
        content: content.slice(bodyStart).trim(),
        hierarchicalPath: ancestors.map(encodeHeading).join(' / '),
        sourceSpan: { start, bodyStart, end: content.length },
        ancestors,
      }
      sections.push(section)
      stack.push(section)
    }
    const identities = new Map<string, SectionMatch[]>()
    for (const section of sections) {
      const identity = JSON.stringify(section.ancestors!.map(h => [h.level, normalizeTitle(h.title)]))
      const group = identities.get(identity) ?? []
      group.push(section)
      identities.set(identity, group)
    }
    for (const group of identities.values()) {
      if (group.length > 1) {
        for (const section of group) section.ambiguous = true
      }
    }
    return sections
  }
}
