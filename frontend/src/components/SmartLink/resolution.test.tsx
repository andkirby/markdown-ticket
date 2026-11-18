import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { MemoryRouter } from 'react-router-dom'
import { __testResetLinkConfig, __testSetGlobalLinkConfig } from '../../config/linkConfig'
import { __testReset, __testSeed } from '../../utils/documentExistenceCache'
import { classifyLink, LinkType } from '../../utils/linkProcessor'
import { DocumentDeliveryContext } from './documentDelivery'
import SmartLink from './index'

const originalFetch = globalThis.fetch

function stubFetch(handler: () => Promise<Response>) {
  return Object.assign(mock(handler), { preconnect: originalFetch.preconnect })
}

beforeEach(() => {
  globalThis.fetch = stubFetch(async () => Response.json({}))
})

afterEach(() => {
  cleanup()
  __testReset()
  __testResetLinkConfig()
  globalThis.fetch = originalFetch
})

function documentLink(href: string, currentProject = 'MDT') {
  return <SmartLink currentProject={currentProject} link={{ type: LinkType.DOCUMENT, href, text: 'Guide' }} ariaLabel="Read guide" showIcon={false}>Guide</SmartLink>
}

describe('MDT-287 SmartLink inputs and asynchronous owners', () => {
  it('uses the existing legacy normalization and changes with source/project inputs', async () => {
    const node = (href: string, project: string) => <MemoryRouter><SmartLink link={classifyLink(href, project)} currentProject={project} originalHref={href} linkContext={{ sourcePath: 'docs/source.md' }}>Notes</SmartLink></MemoryRouter>
    const { rerender } = render(node('notes.md', 'MDT'))
    await waitFor(() => expect(screen.getByRole('link').getAttribute('href')).toBe('/prj/MDT/documents?file=notes.md'))
    rerender(node('other.md', 'ABC'))
    await waitFor(() => expect(screen.getByRole('link').getAttribute('href')).toBe('/prj/ABC/documents?file=other.md'))
  })

  it('keeps legacy path validation errors visible with the existing broken selector', async () => {
    render(<MemoryRouter><SmartLink currentProject="MDT" link={classifyLink('../notes.md', 'MDT')} originalHref="../notes.md" linkContext={{ sourcePath: 'docs/source.md' }}>Notes</SmartLink></MemoryRouter>)
    await waitFor(() => expect(screen.getByText('Notes').getAttribute('data-link-type')).toBe('broken'))
    expect(screen.getByText('Notes').getAttribute('title')).toBe('Path traversal attempt detected')
  })

  it('derives the current render immediately and clears optional normalization when context is removed', () => {
    const { rerender } = render(<MemoryRouter><SmartLink currentProject="MDT" link={classifyLink('notes.md', 'MDT')} originalHref="notes.md" linkContext={{ sourcePath: 'docs/source.md' }}>Notes</SmartLink></MemoryRouter>)
    expect(screen.getByRole('link').getAttribute('href')).toBe('/prj/MDT/documents?file=notes.md')
    rerender(<MemoryRouter><SmartLink currentProject="MDT" link={classifyLink('preview.html', 'MDT')}>Notes</SmartLink></MemoryRouter>)
    expect(screen.getByRole('link').getAttribute('href')).toBe('/preview.html')
  })

  it('responds to index arrival, invalidation and a project switch without a second index', () => {
    const { rerender } = render(<MemoryRouter>{documentLink('/prj/MDT/documents?file=docs%2Fmissing.md')}</MemoryRouter>)
    expect(screen.getByRole('link', { name: 'Read guide' })).toBeTruthy()
    act(() => __testSeed('MDT', ['docs/other.md']))
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByText('Guide').getAttribute('title')).toBe('Document not found')
    act(() => __testSeed('MDT', ['docs/missing.md']))
    expect(screen.getByRole('link')).toBeTruthy()
    rerender(<MemoryRouter>{documentLink('/prj/ABC/documents?file=docs%2Fmissing.md', 'ABC')}</MemoryRouter>)
    expect(screen.getByRole('link')).toBeTruthy()
  })

  it('rerenders when the existing global-config request arrives', async () => {
    let finish!: (response: Response) => void
    globalThis.fetch = stubFetch(() => new Promise<Response>((resolve) => {
      finish = resolve
    }))
    render(<MemoryRouter>{documentLink('/prj/MDT/documents?file=docs%2Fguide.md')}</MemoryRouter>)
    expect(screen.getByRole('link')).toBeTruthy()
    await waitFor(() => expect(finish).toBeDefined())
    await act(async () => {
      finish(Response.json({ links: { enableDocumentLinks: false } }))
    })
    await waitFor(() => expect(screen.queryByRole('link')).toBeNull())
    expect(screen.getByText('Guide').tagName).toBe('SPAN')
  })

  it('renders plain content when automatic linking is disabled', () => {
    __testSetGlobalLinkConfig({ enableAutoLinking: false })
    render(<MemoryRouter>{documentLink('/prj/MDT/documents?file=docs%2Fguide.md')}</MemoryRouter>)
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByText('Guide').getAttribute('data-link-type')).toBeNull()
  })

  it('keeps encoded document identity separate from its anchor and reader pane', () => {
    const openDocument = mock(() => {})
    const openMainDocument = mock(() => {})
    render(<MemoryRouter><DocumentDeliveryContext.Provider value={{ projectCode: 'MDT', pane: 'reference', openDocument, openMainDocument }}>{documentLink('/prj/MDT/documents?file=docs%2Fa%20b.html#intro')}</DocumentDeliveryContext.Provider></MemoryRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Open Guide beside' }))
    expect(openMainDocument).toHaveBeenCalledWith('docs/a b.html')
    fireEvent.click(screen.getByRole('link', { name: 'Read guide' }))
    expect(openDocument).toHaveBeenCalledWith('docs/a b.html')
  })
})
