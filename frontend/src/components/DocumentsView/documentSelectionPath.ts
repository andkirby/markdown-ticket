/** Preserve the Documents route's lexical path checks; backend access stays authoritative. */
export function sanitizeDocumentSelectionPath(relativePath: string): string | null {
  let decoded = relativePath
  try {
    decoded = decodeURIComponent(relativePath)
  }
  catch {
    console.warn('Invalid URL encoding blocked:', relativePath)
    return null
  }

  if (decoded.includes('..') || decoded.includes('%2e%2e')) {
    console.warn('Path traversal attempt blocked:', relativePath)
    return null
  }

  if (decoded.startsWith('/')) {
    console.warn('Absolute path attempt blocked:', relativePath)
    return null
  }

  return decoded.replace(/\/+/g, '/')
}
