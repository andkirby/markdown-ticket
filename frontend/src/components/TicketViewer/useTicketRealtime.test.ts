import type { Ticket } from '../../types'
import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, it, spyOn } from 'bun:test'
import * as auth from '../../auth/authFetch'
import { dataLayer } from '../../services/dataLayer'
import { useTicketRealtime } from './useTicketRealtime'

const header = (code: string, content?: string) => ({ code, title: code, content }) as unknown as Ticket

it('never exposes the previous ticket in a render for the next source', () => {
  const renders: string[] = []
  const { rerender } = renderHook(({ project, ticket }) => {
    const reader = useTicketRealtime(ticket, true, project)
    renders.push(`${project}:${reader.currentTicket?.code}`)
  }, { initialProps: { project: 'ABC', ticket: header('ABC-003', 'A') } })
  rerender({ project: 'DEF', ticket: header('DEF-004', 'B') })
  expect(renders).not.toContain('DEF:ABC-003')
})

it('retains the header and reports a typed detail conflict only for the active source', async () => {
  const fetch = spyOn(auth, 'authFetch').mockResolvedValue(Response.json({
    error: 'Conflict',
    code: 'ticket_key_ambiguous',
    paths: ['docs/ABC-003.md', 'worktree-1/docs/ABC-003.md'],
  }, { status: 409 }))
  try {
    const { result, rerender } = renderHook(({ ticket }) => useTicketRealtime(ticket, true, 'ABC'), { initialProps: { ticket: header('ABC-003') } })
    await waitFor(() => expect(result.current.ticketLoadError).toContain('worktree-1/docs/ABC-003.md'))
    expect(result.current.currentTicket?.title).toBe('ABC-003')
    rerender({ ticket: header('ABC-004', 'Loaded body') })
    expect(result.current.ticketLoadError).toBeNull()
    expect(result.current.currentTicket?.content).toBe('Loaded body')
  }
  finally { fetch.mockRestore() }
})

it('does not merge cached content across projects with the same ticket key', async () => {
  const fetch = spyOn(dataLayer, 'fetchTicket').mockImplementation(() => new Promise(() => {}))
  try {
    const { result, rerender } = renderHook(({ project, ticket }) => useTicketRealtime(ticket, true, project), { initialProps: { project: 'alpha', ticket: header('ABC-003', 'Alpha cached content') } })
    await act(async () => {
      rerender({ project: 'beta', ticket: header('ABC-003') })
    })
    expect(result.current.currentTicket?.content).toBeUndefined()
    expect(fetch).toHaveBeenCalledWith('beta', 'ABC-003')
  }
  finally { fetch.mockRestore() }
})
