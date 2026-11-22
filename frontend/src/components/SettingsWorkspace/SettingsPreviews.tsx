import type { MarkdownDensity } from '../../config/settingsPreferences'
import type { ScalarState } from './scalarSession'
import { GLOBAL_LINKS_DEFAULTS } from '@mdt/domain-contracts'
import parse, { domToReact, Element } from 'html-react-parser'
import MarkdownIt from 'markdown-it'
import { useState } from 'react'
import { getMarkdownDensityClass } from '../../config/settingsPreferences'
import { preprocessMarkdown } from '../../utils/markdownPreprocessor'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip'

export function MarkdownSizePreview({ density }: { density: MarkdownDensity }) {
  return (
    <section className="settings-workspace__preview" aria-label="Markdown sample">
      <div className={`prose prose--document ${getMarkdownDensityClass(density)}`}>
        <h3>Release notes</h3>
        <p>
          The next release includes
          {' '}
          <strong>three improvements</strong>
          .
        </p>
        <ul>
          <li>Update the checklist.</li>
          <li>Share the release notes.</li>
        </ul>
      </div>
    </section>
  )
}

const linkExamples = [
  { label: 'Ticket', source: 'Review DEMO-101 before shipping.', description: 'Release checklist · In Progress' },
  { label: 'Document', source: 'Read docs/release-notes.md before shipping.', description: 'Release notes · Sample document' },
  { label: 'Missing document', source: 'Read docs/archived-notes.md before shipping.', description: 'Document not found' },
] as const
const sampleRenderer = new MarkdownIt()

export function LinksPreview({ states }: { states: Record<string, ScalarState> }) {
  const [exampleIndex, setExampleIndex] = useState(0)
  const example = linkExamples[exampleIndex]
  function enabled(key: keyof typeof GLOBAL_LINKS_DEFAULTS) {
    const state = states[`links.${key}`]
    return Boolean(state?.candidate ?? state?.confirmed ?? GLOBAL_LINKS_DEFAULTS[key])
  }
  const hoverPreviews = enabled('enableHoverPreviews')
  const missing = exampleIndex === 2 && enabled('linkValidation')
  const input = preprocessMarkdown(example.source, 'DEMO', {
    enableAutoLinking: enabled('enableAutoLinking'),
    enableTicketLinks: enabled('enableTicketLinks'),
    enableDocumentLinks: enabled('enableDocumentLinks'),
  })
  const output = parse(sampleRenderer.renderInline(input), {
    replace(node) {
      if (!(node instanceof Element) || node.name !== 'a')
        return
      const label = domToReact(node.children as Parameters<typeof domToReact>[0])
      return missing
        ? <span className="smart-link" data-link-type="broken" title={example.description}>{label}</span>
        : (
            <Tooltip>
              <TooltipTrigger asChild>
                <button type="button" className="smart-link settings-workspace__sample-link">{label}</button>
              </TooltipTrigger>
              {hoverPreviews && <TooltipContent>{example.description}</TooltipContent>}
            </Tooltip>
          )
    },
  })
  return (
    <section className="settings-workspace__preview settings-workspace__preview--live" aria-labelledby="settings-links-preview">
      <h2 id="settings-links-preview">Test your links</h2>
      <p className="settings-desc">Try an example with your current choices. Sample links stay here.</p>
      <div className="settings-action-row" role="group" aria-label="Link example">
        {linkExamples.map(({ label }, index) => (
          <button key={label} type="button" className="settings-action-btn" aria-pressed={index === exampleIndex} onClick={() => setExampleIndex(index)}>
            {label}
          </button>
        ))}
      </div>
      <code className="settings-workspace__sample-source">{example.source}</code>
      <TooltipProvider>
        <p className="settings-workspace__sample-output">{output}</p>
      </TooltipProvider>
    </section>
  )
}
