import parse from 'html-react-parser'
import Prism from 'prismjs'
import { useMemo } from 'react'
import 'prismjs/components/prism-yaml'

/** Raw source metadata is separate from prose and never contributes headings. */
export function DocumentFrontmatter({ source }: { source: string | null }) {
  const highlighted = useMemo(() => source ? Prism.highlight(source, Prism.languages.yaml, 'yaml') : null, [source])
  if (!highlighted)
    return null
  return (
    <details className="document-frontmatter">
      <summary className="document-frontmatter__summary">Frontmatter</summary>
      <pre className="document-frontmatter__code language-yaml">
        <code className="language-yaml">{parse(highlighted)}</code>
      </pre>
    </details>
  )
}
