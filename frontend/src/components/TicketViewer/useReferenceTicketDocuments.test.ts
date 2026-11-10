import type { Ticket } from '../../types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { describe, expect, it, spyOn } from 'bun:test'
import { dataLayer } from '../../services/dataLayer'
import { useReferenceTicketDocuments } from './useReferenceTicketDocuments'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

const ticket = (code: string) => ({ code, filePath: `docs/CRs/${code}.md`, subdocuments: [] }) as unknown as Ticket

describe('reference document tree ownership', () => {
  it('deduplicates pending reads and ignores a late result from another project', async () => {
    const old = deferred<Ticket | null>()
    const next = deferred<Ticket | null>()
    const fetch = spyOn(dataLayer, 'fetchTicket').mockImplementation(project => project === 'ABC' ? old.promise : next.promise)
    try {
      const { result, rerender } = renderHook(({ project }) => useReferenceTicketDocuments(project, 'ABC-003', true), { initialProps: { project: 'ABC' } })
      expect(result.current.ticket).toBeNull()
      expect(result.current.loading).toBe(true)
      act(() => result.current.refresh(true))
      expect(fetch).toHaveBeenCalledTimes(1)
      rerender({ project: 'DEF' })
      await act(async () => {
        next.resolve(ticket('ABC-003'))
      })
      expect(result.current.ticket?.code).toBe('ABC-003')
      await act(async () => {
        old.resolve(ticket('OLD-999'))
      })
      expect(result.current.ticket?.code).toBe('ABC-003')
      expect(fetch).toHaveBeenCalledTimes(2)
    }
    finally { fetch.mockRestore() }
  })

  it('retains the last good tree during a failed refresh, then permits retry', async () => {
    const fetch = spyOn(dataLayer, 'fetchTicket').mockResolvedValueOnce(ticket('ABC-003')).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce(ticket('ABC-003'))
    try {
      const { result } = renderHook(() => useReferenceTicketDocuments('ABC', 'ABC-003', true))
      await waitFor(() => expect(result.current.ticket?.code).toBe('ABC-003'))
      await act(async () => {
        result.current.refresh(true)
      })
      expect(result.current.ticket?.code).toBe('ABC-003')
      expect(result.current.error).toContain('Try again')
      await act(async () => {
        result.current.refresh(true)
      })
      expect(result.current.error).toBeNull()
      expect(fetch).toHaveBeenCalledTimes(3)
    }
    finally { fetch.mockRestore() }
  })
})
