import type { Project } from '@mdt/shared/models/Project'
import type { ComponentProps } from 'react'
import type { Ticket } from '../types'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'
import { StrictMode } from 'react'
import { eventBus } from '../services/eventBus'

const alpha = { id: 'alpha', project: { code: 'A', name: 'Alpha' } } as Project
const beta = { id: 'beta', project: { code: 'B', name: 'Beta' } } as Project
const auth = {
  accessMode: 'owner',
  markBackendDown: mock(),
  markProjectListLoaded: mock(),
}
const authSession = () => auth
mock.module('../auth/AuthSessionContext', () => ({ useAuthSession: authSession }))
type ColumnProps = ComponentProps<typeof import('./Column').default>
let column: ColumnProps | null = null
mock.module('./Column', () => ({
  default: (props: ColumnProps) => {
    column = props
    return <div>Column</div>
  },
}))
mock.module('./SwimlaneBoard', () => ({ SwimlaneBoard: () => null }))
mock.module('./SortControls', () => ({ SortControls: () => null }))
mock.module('./HamburgerMenu', () => ({ HamburgerMenu: () => null }))
const layout = () => ({ isMobile: false, setActiveColumnIndex: mock(), shouldShowColumn: () => true })
mock.module('../hooks/useBoardLayout', () => ({ useBoardLayout: layout }))

const requests: string[] = []
let storedStatus = 'In Progress'
let pendingPatch: Promise<Response> | null = null
const request = mock(async (url: string, options?: RequestInit) => {
  requests.push(url)
  if (url === '/api/projects')
    return Response.json([alpha, beta])
  if (url.endsWith('/config'))
    return Response.json({ config: {} })
  if (url.endsWith('/tickets/unified')) {
    const code = url.includes('/beta/') ? 'B-001' : 'A-001'
    return Response.json([{ code, title: 'Ticket', status: storedStatus, type: 'Bug Fix', priority: 'Medium' }])
  }
  if (options?.method === 'PATCH') {
    storedStatus = JSON.parse(options.body as string).status
    return pendingPatch ?? Response.json({ code: 'A-001', status: storedStatus })
  }
  throw new Error(`Unexpected request: ${url}`)
})
mock.module('../auth/authFetch', () => ({ authFetch: request, isBackendDownError: () => false }))
const { default: Board } = await import('./Board')
const { useProjectManager } = await import('../hooks/useProjectManager')

function ControlledProject() {
  const data = useProjectManager({ handleSSEEvents: true })
  return (
    <>
      <button type="button" onClick={() => data.setSelectedProject(beta)}>Switch project</button>
      <Board selectedProject={data.selectedProject} tickets={data.tickets} loading={data.loading} onTicketUpdate={data.updateTicket} onTicketClick={mock()} />
    </>
  )
}

beforeEach(() => {
  localStorage.clear()
  requests.length = 0
  column = null
  storedStatus = 'In Progress'
  pendingPatch = null
  eventBus.removeAllListeners()
})
afterEach(() => {
  cleanup()
  eventBus.removeAllListeners()
})

describe('Board data lifecycle', () => {
  it('performs no project reads or event subscriptions in controlled Strict Mode, rerenders or reconnect', async () => {
    const view = render(
      <StrictMode>
        <Board selectedProject={alpha} tickets={[]} onTicketUpdate={mock()} onTicketClick={mock()} />
      </StrictMode>,
    )
    expect(eventBus.getStats().totalListeners).toBe(0)
    view.rerender(<Board selectedProject={null} tickets={[]} onTicketUpdate={mock()} onTicketClick={mock()} />)
    await act(async () => {
      eventBus.emit('sse:reconnected', {})
      await Promise.resolve()
    })
    expect(requests).toEqual([])
    expect(eventBus.getStats().totalListeners).toBe(0)
    expect(screen.getByText('No Project Selected')).toBeTruthy()
    view.unmount()
    expect(eventBus.getStats().totalListeners).toBe(0)
  })

  it('uses one standalone manager lifecycle for selection and reconnect and releases its subscriptions', async () => {
    const view = render(<Board onTicketClick={mock()} />)
    await waitFor(() => expect(screen.getByRole('button', { name: 'alpha' })).toBeTruthy())
    expect(requests.filter(url => url === '/api/projects')).toHaveLength(1)
    expect(requests.filter(url => url === '/api/projects/alpha/config')).toHaveLength(1)
    expect(requests.filter(url => url === '/api/projects/alpha/tickets/unified')).toHaveLength(1)
    expect(eventBus.getListenerCount('ticket:updated')).toBe(1)
    expect(eventBus.getListenerCount('sse:reconnected')).toBe(1)
    await act(async () => {
      screen.getByRole('button', { name: 'beta' }).click()
    })
    await waitFor(() => expect(requests).toContain('/api/projects/beta/tickets/unified'))
    await act(async () => {
      eventBus.emit('sse:reconnected', {})
    })
    await waitFor(() => expect(requests.filter(url => url === '/api/projects')).toHaveLength(2))
    expect(eventBus.getListenerCount('ticket:updated')).toBe(1)
    view.unmount()
    expect(eventBus.getStats().totalListeners).toBe(0)
  })

  it('preserves standalone hold position store/restore/clear using the existing manager mutation flow', async () => {
    render(<Board onTicketClick={mock()} />)
    await waitFor(() => expect(requests).toContain('/api/projects/alpha/tickets/unified'))
    const item = { code: 'A-001', status: 'In Progress', filePath: 'A-001.md' } as Ticket
    await act(async () => {
      await column!.onDrop('On Hold', item, 2, 4)
    })
    expect(column!.getTicketPosition('A-001')).toMatchObject({ columnIndex: 2, ticketIndex: 4 })
    await act(async () => {
      await column!.onDrop('In Progress', { ...item, status: 'On Hold' })
    })
    expect(column!.getTicketPosition('A-001')).toBeUndefined()
    expect(requests.filter(url => url.endsWith('/crs/A-001'))).toHaveLength(2)
  })

  it('keeps an old project PATCH response out of the new controlled snapshot and reconciliation lifecycle', async () => {
    let settle!: (response: Response) => void
    pendingPatch = new Promise((resolve) => {
      settle = resolve
    })
    render(<ControlledProject />)
    await waitFor(() => expect(column?.allTickets.map(item => item.code)).toEqual(['A-001']))
    let completion: void | Promise<void>
    act(() => {
      completion = column!.onDrop('Approved', column!.allTickets[0] as Ticket)
    })
    await act(async () => {
      screen.getByRole('button', { name: 'Switch project' }).click()
    })
    await waitFor(() => expect(column?.allTickets.map(item => item.code)).toEqual(['B-001']))
    await act(async () => {
      settle(Response.json({ code: 'A-001', status: 'Approved' }))
      await completion
    })
    expect(column?.allTickets.map(item => item.code)).toEqual(['B-001'])
    expect(requests.filter(url => url.endsWith('/alpha/tickets/unified'))).toHaveLength(1)
    expect(requests.filter(url => url.endsWith('/alpha/crs/A-001'))).toHaveLength(1)
    expect(eventBus.getListenerCount('ticket:updated')).toBe(1)
  })
})
