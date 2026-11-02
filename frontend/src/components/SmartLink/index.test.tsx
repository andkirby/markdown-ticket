/**
 * MDT-237: SmartLink known-missing flagging is coverage-bounded (BR-2.8)
 *
 * UAT 2026-09-12 live case: a documents-view link targeting the tickets area
 * (the document index never covers it) flagged an EXISTING ticket
 * (GPDE-012) as "Document not found". Absence is only knowable inside
 * prefixes the index lists; everything else is unknown — normal link.
 * Also pins BR-2.1: covered-and-missing still flags, existing still links.
 *
 * @tags MDT-237
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, mock } from 'bun:test'
import { MemoryRouter } from 'react-router-dom'
import { __testResetLinkConfig } from '../../config/linkConfig'
import { __testReset as resetIndex, __testSeed as seedIndex } from '../../utils/documentExistenceCache'
import { classifyLink, LinkType } from '../../utils/linkProcessor'
import { DocumentDeliveryContext } from './documentDelivery'
import SmartLink from './index'

const CURRENT = 'GPDE'

function renderDocumentLink(href: string) {
  render(
    <MemoryRouter>
      <SmartLink
        link={{ type: LinkType.DOCUMENT, href, text: 'GPDE-012' }}
        currentProject={CURRENT}
        showIcon={false}
      >
        GPDE-012
      </SmartLink>
    </MemoryRouter>,
  )
  return screen.getByText('GPDE-012').closest('a, span') as HTMLElement
}

describe('MDT-237: SmartLink coverage-bounded broken flagging', () => {
  afterEach(() => {
    resetIndex()
    __testResetLinkConfig()
    cleanup()
  })

  it('does NOT flag a tickets-area target — the index never covers that area (BR-2.8, live GPDE-012 case)', () => {
    seedIndex(CURRENT, ['research/learning-coverage-matrix-brief.md', 'docs/guide.md'])
    const el = renderDocumentLink('/prj/GPDE/documents?file=.tickets%2FGPDE-012-learning-coverage-matrix.md')
    expect(el.tagName).toBe('A')
    expect(el.getAttribute('data-link-type')).toBe('document')
    expect(el.getAttribute('title')).toBeNull()
  })

  it('flags a covered-directory target that is missing (BR-2.1 preserved)', () => {
    seedIndex(CURRENT, ['research/learning-coverage-matrix-brief.md'])
    const el = renderDocumentLink('/prj/GPDE/documents?file=research%2Fmissing.md')
    expect(el.tagName).toBe('SPAN')
    expect(el.getAttribute('data-link-type')).toBe('broken')
    expect(el.getAttribute('title')).toBe('Document not found')
  })

  it('links normally to an existing covered target', () => {
    seedIndex(CURRENT, ['research/learning-coverage-matrix-brief.md'])
    const el = renderDocumentLink('/prj/GPDE/documents?file=research%2Flearning-coverage-matrix-brief.md')
    expect(el.tagName).toBe('A')
    expect(el.getAttribute('data-link-type')).toBe('document')
  })

  it('renders a normal link while the index is unknown (no signal)', () => {
    const el = renderDocumentLink('/prj/GPDE/documents?file=research%2Fmissing.md')
    expect(el.tagName).toBe('A')
    expect(el.getAttribute('data-link-type')).toBe('document')
  })

  it('unconfigured directory targets are unknown, not missing (BR-2.8)', () => {
    seedIndex(CURRENT, ['research/brief.md'])
    const el = renderDocumentLink('/prj/GPDE/documents?file=unconfigured%2Fdoc.md')
    expect(el.tagName).toBe('A')
    expect(el.getAttribute('data-link-type')).toBe('document')
  })
})

describe('MDT-246: ticket links carry ?view= inside a ticket modal (BR-1.7)', () => {
  afterEach(() => {
    __testResetLinkConfig()
    cleanup()
  })

  function renderTicketLinkAt(path: string) {
    const { container } = render(
      <MemoryRouter initialEntries={[path]}>
        <SmartLink
          link={{ type: LinkType.TICKET, href: '/prj/GPDE/ticket/GPDE-012', text: 'GPDE-012' }}
          currentProject={CURRENT}
          showIcon={false}
        >
          GPDE-012
        </SmartLink>
      </MemoryRouter>,
    )
    return container.querySelector('a[data-link-type="ticket"]') as HTMLAnchorElement
  }

  it('appends the current ?view= to a ticket link opened inside a ticket modal', () => {
    const link = renderTicketLinkAt('/prj/GPDE/ticket/GPDE-001?view=epics')
    expect(link.getAttribute('href')).toBe('/prj/GPDE/ticket/GPDE-012?view=epics')
  })

  it('leaves the href untouched outside ticket routes', () => {
    const link = renderTicketLinkAt('/prj/GPDE?view=epics')
    expect(link.getAttribute('href')).toBe('/prj/GPDE/ticket/GPDE-012')
  })

  it('leaves the href untouched on ticket routes without ?view=', () => {
    const link = renderTicketLinkAt('/prj/GPDE/ticket/GPDE-001')
    expect(link.getAttribute('href')).toBe('/prj/GPDE/ticket/GPDE-012')
  })
})

describe('MDT-248: pane-aware ticket reference action', () => {
  afterEach(() => {
    cleanup()
    __testResetLinkConfig()
  })

  it.each(['main', 'reference'] as const)('uses the %s pane context for its glyph and action', (pane) => {
    const openTicket = mock(() => {})
    render(
      <MemoryRouter>
        <DocumentDeliveryContext.Provider value={{ projectCode: 'ABC', pane, openDocument: () => {}, openTicket }}>
          <SmartLink link={{ type: LinkType.TICKET, href: '/prj/ABC/ticket/ABC-003', text: 'ABC-003' }} currentProject="ABC" showIcon={false}>ABC-003</SmartLink>
        </DocumentDeliveryContext.Provider>
      </MemoryRouter>,
    )
    const action = screen.getByRole('button', { name: 'Open ABC-003 beside' })
    expect(action.querySelector(pane === 'reference' ? '.lucide-arrow-left-to-line' : '.lucide-arrow-right-to-line')).toBeTruthy()
    fireEvent.click(action)
    expect(openTicket).toHaveBeenCalledWith('/prj/ABC/ticket/ABC-003')
    expect(screen.getByRole('link').getAttribute('href')).toBe('/prj/ABC/ticket/ABC-003')
  })

  it('offers the same left comparison for a ticket-subdocument document route', () => {
    const openTicket = mock(() => {})
    const href = '/prj/ABC/ticket/ABC-003/notes/plan.md'
    render(<MemoryRouter><DocumentDeliveryContext.Provider value={{ projectCode: 'ABC', pane: 'reference', openDocument: () => {}, openTicket }}><SmartLink link={classifyLink(href, 'ABC')} currentProject="ABC">ABC-003 plan</SmartLink></DocumentDeliveryContext.Provider></MemoryRouter>)
    const action = screen.getByRole('button', { name: 'Open ABC-003 beside' })
    expect(action.querySelector('.lucide-arrow-left-to-line')).toBeTruthy()
    fireEvent.click(action)
    expect(openTicket).toHaveBeenCalledWith(href)
  })

  it.each([
    '/prj/ABC/ticket/ABC-003',
    '/prj/ABC/ticket/ABC-003/notes/plan.md',
  ])('normal ticket following stays in reference: %s', (href) => {
    const followTicket = mock(() => {})
    const openTicket = mock(() => {})
    render(
      <MemoryRouter>
        <DocumentDeliveryContext.Provider value={{ projectCode: 'ABC', pane: 'reference', openDocument: () => {}, openTicket, followTicket }}>
          <SmartLink link={classifyLink(href, 'ABC')} currentProject="ABC">ABC-003</SmartLink>
        </DocumentDeliveryContext.Provider>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('link'))
    expect(followTicket).toHaveBeenCalledWith(href)
    expect(openTicket).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Open ABC-003 beside' }))
    expect(openTicket).toHaveBeenCalledWith(href)
    expect(followTicket).toHaveBeenCalledTimes(1)
  })

  it.each([
    { pane: 'main', ctrlKey: false, metaKey: false },
    { pane: 'reference', ctrlKey: true, metaKey: false },
    { pane: 'reference', ctrlKey: false, metaKey: true },
  ] as const)('preserves native ticket activation for %j', ({ pane, ctrlKey, metaKey }) => {
    const followTicket = mock(() => {})
    render(
      <MemoryRouter>
        <DocumentDeliveryContext.Provider value={{ projectCode: 'ABC', pane, openDocument: () => {}, openTicket: () => {}, followTicket }}>
          <SmartLink link={classifyLink('/prj/ABC/ticket/ABC-003', 'ABC')} currentProject="ABC">ABC-003</SmartLink>
        </DocumentDeliveryContext.Provider>
      </MemoryRouter>,
    )
    fireEvent.click(screen.getByRole('link'), { ctrlKey, metaKey })
    expect(followTicket).not.toHaveBeenCalled()
  })

  it('keeps outside-reader and cross-project links without a comparison chip', () => {
    const { rerender } = render(<MemoryRouter><SmartLink link={{ type: LinkType.TICKET, href: '/prj/ABC/ticket/ABC-003', text: 'ABC-003' }} currentProject="ABC">ABC-003</SmartLink></MemoryRouter>)
    expect(screen.queryByTestId('ticket-reference-beside')).toBeNull()
    rerender(<MemoryRouter><DocumentDeliveryContext.Provider value={{ projectCode: 'ABC', pane: 'reference', openDocument: () => {}, openTicket: () => {} }}><SmartLink link={{ type: LinkType.CROSS_PROJECT, href: '/prj/OTHER/ticket/OTHER-003', text: 'OTHER-003' }} currentProject="ABC">OTHER-003</SmartLink></DocumentDeliveryContext.Provider></MemoryRouter>)
    expect(screen.queryByTestId('ticket-reference-beside')).toBeNull()
  })
})

describe('MDT-248: repository document comparison', () => {
  afterEach(() => {
    cleanup()
    resetIndex()
    __testResetLinkConfig()
  })

  it.each(['main', 'reference'] as const)('opens the opposite pane from %s and preserves normal document following', (pane) => {
    const openDocument = mock(() => {})
    const openMainDocument = mock(() => {})
    const href = '/prj/ABC/documents?file=docs%2Fguide.md'
    render(<MemoryRouter><DocumentDeliveryContext.Provider value={{ projectCode: 'ABC', pane, openDocument, openMainDocument }}><SmartLink currentProject="ABC" link={{ type: LinkType.DOCUMENT, href, text: 'Guide' }}>Guide</SmartLink></DocumentDeliveryContext.Provider></MemoryRouter>)
    const action = screen.getByRole('button', { name: 'Open Guide beside' })
    expect(action.querySelector(pane === 'reference' ? '.lucide-arrow-left-to-line' : '.lucide-arrow-right-to-line')).toBeTruthy()
    fireEvent.click(action)
    expect(pane === 'reference' ? openMainDocument : openDocument).toHaveBeenCalledWith('docs/guide.md')
    fireEvent.click(screen.getByRole('link'))
    expect(openDocument).toHaveBeenCalledWith('docs/guide.md')
    expect(screen.getByRole('link').getAttribute('href')).toBe(href)
  })

  it('keeps comparison unavailable outside the owning project context', () => {
    const { rerender } = render(<MemoryRouter><SmartLink currentProject="ABC" link={{ type: LinkType.DOCUMENT, href: '/prj/ABC/documents?file=docs%2Fguide.md', text: 'Guide' }}>Guide</SmartLink></MemoryRouter>)
    expect(screen.queryByTestId('document-reference-beside')).toBeNull()
    rerender(<MemoryRouter><DocumentDeliveryContext.Provider value={{ projectCode: 'ABC', pane: 'reference', openDocument: () => {}, openMainDocument: () => {} }}><SmartLink currentProject="ABC" link={{ type: LinkType.DOCUMENT, href: '/prj/OTHER/documents?file=docs%2Fguide.md', text: 'Guide' }}>Guide</SmartLink></DocumentDeliveryContext.Provider></MemoryRouter>)
    expect(screen.queryByTestId('document-reference-beside')).toBeNull()
  })

  it('keeps a known-missing target inert', () => {
    seedIndex('ABC', ['docs/exists.md'])
    render(<MemoryRouter><DocumentDeliveryContext.Provider value={{ projectCode: 'ABC', pane: 'reference', openDocument: () => {}, openMainDocument: () => {} }}><SmartLink currentProject="ABC" link={{ type: LinkType.DOCUMENT, href: '/prj/ABC/documents?file=docs%2Fmissing.md', text: 'Missing' }}>Missing</SmartLink></DocumentDeliveryContext.Provider></MemoryRouter>)
    expect(screen.queryByTestId('document-reference-beside')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })
})
