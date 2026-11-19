import { classifySubdocumentDocKind } from '../ticket/subdocument'

/** Bounded family selectors, not filesystem globs. Match only discovered files. */
export function parseReaderPinnedPath(path: string) {
  if (!path || path.split('/').some(segment => !segment || segment === '.' || segment === '..') || /[:\\?#[\]{}]/u.test(path))
    return null
  if (!path.includes('*'))
    return classifySubdocumentDocKind(path) ? { kind: 'file' as const, path } : null
  const match = /^([^*]+)\*(\.md)?$/u.exec(path)
  if (!match || match[1].endsWith('/') || match[1].endsWith('.'))
    return null
  return { kind: 'family' as const, path, stem: match[1], markdownOnly: Boolean(match[2]) }
}

export function readerPinnedPathMatches(selector: NonNullable<ReturnType<typeof parseReaderPinnedPath>>, file: string): boolean {
  if (selector.kind === 'file')
    return file === selector.path
  if (!classifySubdocumentDocKind(file) || (selector.markdownOnly && !file.endsWith('.md')))
    return false
  return file.startsWith(`${selector.stem}.`) || file.startsWith(`${selector.stem}/`)
}
