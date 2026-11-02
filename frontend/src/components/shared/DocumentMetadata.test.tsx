import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'bun:test'
import { DocumentMetadata } from './DocumentMetadata'

afterEach(cleanup)

describe('Document metadata source identity', () => {
  it('does not invent a timestamp or reserve an empty metadata row', () => {
    const { container } = render(<DocumentMetadata projectId="ABC" sourcePath="docs/unknown.md" />)
    expect(container).toBeEmptyDOMElement()
  })

  it('resets meaning for a different project even when path and dates are equal', () => {
    const dates = { createdAt: '2026-10-25T09:00:00Z', updatedAt: '2026-10-28T22:19:00Z' }
    const { rerender } = render(<DocumentMetadata projectId="ABC" sourcePath="docs/guide.md" {...dates} />)
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByRole('button').getAttribute('aria-label')).toContain('showing created')
    rerender(<DocumentMetadata projectId="OTHER" sourcePath="docs/guide.md" {...dates} />)
    expect(screen.getByRole('button').getAttribute('aria-label')).toContain('showing updated')
  })
})
