import type { Ticket } from '../../types'
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { toast } from 'sonner'
import { buildTicketPath } from '../../routes'
import { dataLayer } from '../../services/dataLayer'
import { filterPickerRows } from './ticketDocumentPickerRows'
import { projectRelativeTicketFile, ticketOwnerFromPath } from './ticketReferencePaths'
import { useTicketReferenceDelivery } from './useTicketReferenceDelivery'

const ticket = { code: 'MDT-003', filePath: '/repo/docs/CRs/MDT-003-real-slug.md', subdocuments: [] } as unknown as Ticket

afterEach(() => {
  cleanup()
  mock.restore()
})

describe('Ticket-reference resolution', () => {
  it('opens the actual slugged path and rejects cross-project comparison', async () => {
    const fetch = spyOn(dataLayer, 'fetchTicket').mockResolvedValue(ticket)
    const open = mock(() => {})
    const { result } = renderHook(() => useTicketReferenceDelivery('MDT', 'docs/CRs', true, null, open))
    await act(() => result.current(buildTicketPath('MDT', 'MDT-003')))
    expect(open).toHaveBeenCalledWith('docs/CRs/MDT-003-real-slug.md')
    await act(() => result.current(buildTicketPath('OTHER', 'OTHER-003')))
    expect(fetch).toHaveBeenCalledTimes(1)
  })

  it('ignores a request completing after project change or viewer close', async () => {
    let resolve!: (value: Ticket | null) => void
    spyOn(dataLayer, 'fetchTicket').mockImplementation(() => new Promise((done) => {
      resolve = done
    }))
    const open = mock(() => {})
    const { result, rerender } = renderHook(({ project, visible }) => useTicketReferenceDelivery(project, 'docs/CRs', visible, null, open), {
      initialProps: { project: 'MDT', visible: true },
    })
    let pending!: Promise<void>
    act(() => {
      pending = result.current(buildTicketPath('MDT', 'MDT-003'))
    })
    rerender({ project: 'OTHER', visible: false })
    await act(async () => {
      resolve(ticket)
      await pending
    })
    expect(open).not.toHaveBeenCalled()
  })

  it('cancels an opposite-pane target when main navigation supersedes it', async () => {
    let resolve!: (value: Ticket | null) => void
    spyOn(dataLayer, 'fetchTicket').mockImplementation(() => new Promise((done) => {
      resolve = done
    }))
    const openMain = mock(() => {})
    const { result, rerender } = renderHook(({ mainLocation }) => useTicketReferenceDelivery('MDT', 'docs/CRs', true, 'docs/guide.md', openMain, mainLocation), {
      initialProps: { mainLocation: '/prj/MDT/ticket/MDT-001' },
    })
    let pending!: Promise<void>
    act(() => {
      pending = result.current(buildTicketPath('MDT', 'MDT-003'))
    })
    rerender({ mainLocation: '/prj/MDT/ticket/MDT-002' })
    await act(async () => {
      resolve(ticket)
      await pending
    })
    expect(openMain).not.toHaveBeenCalled()
  })

  it('retains the reference and identifies a missing target', async () => {
    spyOn(dataLayer, 'fetchTicket').mockResolvedValue(null)
    const error = spyOn(toast, 'error').mockImplementation(() => 'error')
    const open = mock(() => {})
    const { result } = renderHook(() => useTicketReferenceDelivery('MDT', 'docs/CRs', true, 'docs/old.md', open))
    await act(() => result.current(buildTicketPath('MDT', 'MDT-003')))
    expect(open).not.toHaveBeenCalled()
    expect(error.mock.calls[0]?.[0]).toContain('MDT-003')
  })

  it('recognizes root/subdocument owners and preserves custom ticket paths', () => {
    expect(ticketOwnerFromPath('.tickets/MDT-003-real-slug.md', '.tickets')).toBe('MDT-003')
    expect(ticketOwnerFromPath('.tickets/MDT-003/notes/plan.md', '.tickets')).toBe('MDT-003')
    expect(ticketOwnerFromPath('docs/guide.md', '.tickets')).toBeNull()
    expect(projectRelativeTicketFile('MDT-003/notes/plan.md', '.tickets')).toBe('.tickets/MDT-003/notes/plan.md')
    expect(projectRelativeTicketFile('../outside.md', '.tickets')).toBeNull()
  })

  it('searches nested real paths without retaining unrelated ancestors', () => {
    const rows = [
      { path: 'a', name: 'a', kind: 'folder' as const, depth: 0 },
      { path: 'a/old', name: 'old', kind: 'folder' as const, depth: 1 },
      { path: 'a/old/x', name: 'x', kind: 'file' as const, depth: 2 },
      { path: 'a/new', name: 'new', kind: 'folder' as const, depth: 1 },
      { path: 'a/new/plan', name: 'plan', kind: 'file' as const, depth: 2, filePath: 'MDT-003/a/new/plan.md' },
    ]
    expect(filterPickerRows(rows, 'new/plan.md').map(row => row.path)).toEqual(['a', 'a/new', 'a/new/plan'])
  })
})
