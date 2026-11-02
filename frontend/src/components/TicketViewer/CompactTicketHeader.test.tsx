/**
 * MDT-244: CompactTicketHeader suppression unit tests
 *
 * The viewer header renders the ticket key and the type badge in one header
 * block. Precedence rule: when the key-icon option is on, the header omits
 * the type badge entirely (the key line already carries the glyph).
 */

import type { Ticket } from '../../types'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'bun:test'
import { setTicketKeyOptions } from '../../config/ticketKeyConfig'
import { CompactTicketHeader } from './CompactTicketHeader'

function renderHeader(ticket_: Ticket, detailsExpanded = false, onDetailsToggle = () => {}) {
  return render(
    <CompactTicketHeader
      ticket={ticket_}
      detailsExpanded={detailsExpanded}
      onDetailsToggle={onDetailsToggle}
    />,
  )
}

function ticket(): Ticket {
  return {
    code: 'MDT-100',
    title: 'Ticket',
    status: 'Proposed',
    type: 'Bug Fix',
    priority: 'Medium',
    level: 'ticket',
    dateCreated: new Date('2026-09-02T00:00:00Z'),
    lastModified: new Date('2026-09-02T00:00:00Z'),
    filePath: '',
    content: '',
    relatedTickets: [],
    dependsOn: [],
    blocks: [],
  } as Ticket
}

afterEach(() => {
  setTicketKeyOptions({ typeIconNearKey: false, typeIconInBadge: false })
  cleanup()
})

describe('CompactTicketHeader — type badge suppression (MDT-244)', () => {
  it('omits the type badge when the key-icon option is on, even with badge glyph on', () => {
    setTicketKeyOptions({ typeIconNearKey: true, typeIconInBadge: true })
    renderHeader(ticket(), true)
    expect(screen.queryByTestId('ticket-type')).toBeNull()
  })

  it('shows the type badge when the key-icon option is off', () => {
    setTicketKeyOptions({ typeIconNearKey: false, typeIconInBadge: true })
    renderHeader(ticket(), true)
    expect(screen.getByTestId('ticket-type')).toBeInTheDocument()
  })

  it('exposes the ticket-detail-header test hook for E2E scoping', () => {
    renderHeader(ticket())
    expect(screen.getByTestId('ticket-detail-header')).toBeInTheDocument()
  })
})

describe('CompactTicketHeader — details disclosure (UAT r12, BR-1.16)', () => {
  it('hides the badge row while collapsed and exposes the control state', () => {
    renderHeader(ticket(), false)
    expect(screen.queryByTestId('reader-details-row')).toBeNull()
    expect(screen.queryByTestId('ticket-status')).toBeNull()
    const control = screen.getByTestId('reader-details-toggle')
    expect(control.getAttribute('aria-expanded')).toBe('false')
    expect(control.getAttribute('aria-controls')).toBe('reader-details-row')
    expect(control.getAttribute('title')).toBe('Show ticket details')
  })

  it('shows the badge row when expanded and reflects it on the control', () => {
    renderHeader(ticket(), true)
    expect(screen.getByTestId('reader-details-row')).toBeInTheDocument()
    expect(screen.getByTestId('ticket-status')).toBeInTheDocument()
    const control = screen.getByTestId('reader-details-toggle')
    expect(control.getAttribute('aria-expanded')).toBe('true')
    expect(control.getAttribute('title')).toBe('Hide ticket details')
  })

  it('toggle clicks reach the host handler', () => {
    let toggles = 0
    renderHeader(ticket(), false, () => {
      toggles += 1
    })
    screen.getByTestId('reader-details-toggle').click()
    expect(toggles).toBe(1)
  })

  it('shows the external-reference count glyph on the control', () => {
    const withRefs = { ...ticket(), externalRefs: [{ kind: 'issue', value: 'X-1' }] } as Ticket
    renderHeader(withRefs, false)
    expect(screen.getByTestId('reader-details-ref-count').textContent).toBe('1')
  })
})
