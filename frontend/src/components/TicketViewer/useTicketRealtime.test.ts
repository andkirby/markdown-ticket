import type { Ticket } from '../../types'
import { act, renderHook } from '@testing-library/react'
import { expect, it, spyOn } from 'bun:test'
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
