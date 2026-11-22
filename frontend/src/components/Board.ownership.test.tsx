import type { Project } from '@mdt/shared/models/Project'
import type { ComponentProps } from 'react'
import type { SortPreferences } from '../config/sorting'
import type { Ticket } from '../types'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { useState } from 'react'
import * as auth from '../auth/authFetch'
import { BoardLayoutMode } from '../config/boardLayoutMode'
import { getSortPreferences } from '../config/sorting'
import { useTicketOperations } from '../hooks/useTicketOperations'

const project = { id: 'alpha', project: { code: 'A', name: 'Alpha' } } as Project
function ticket(code: string, title = code, status = 'Proposed'): Ticket {
  return { code, title, status, type: 'Bug Fix', priority: 'Medium', content: '', filePath: `${code}.md`, relatedTickets: [], dependsOn: [], blocks: [] } as Ticket
}
const first = ticket('A-001', 'Zulu')
const second = ticket('A-002', 'Alpha')
const update = mock(async (code: string, updates: Partial<Ticket>) => ({ ...first, code, ...updates }))
const showError = mock()
const refreshTickets = mock(async () => {})
const selectProject = mock()
const manager = {
  selectedProject: project,
  tickets: [first, second],
  loading: false,
  projects: [project],
  error: null as Error | null,
  isBackendDown: false,
  updateTicket: update,
  updateTicketOptimistic: mock(async (code: string, updates: Partial<Ticket>) => update(code, updates)),
  refreshTickets,
  createTicket: mock(async () => first),
  setSelectedProject: selectProject,
  getTicketPosition: mock(() => undefined),
  clearTicketPosition: mock(),
  clearError: mock(),
}
const managerHook = mock(() => manager)
mock.module('../hooks/useProjectManager', () => ({ useProjectManager: managerHook }))
const toastApi = () => ({ error: showError })
mock.module('../hooks/useToast', () => ({ useToast: toastApi }))
const layoutApi = () => ({ isMobile: false, setActiveColumnIndex: mock(), shouldShowColumn: () => true })
mock.module('../hooks/useBoardLayout', () => ({ useBoardLayout: layoutApi }))

type ColumnProps = ComponentProps<typeof import('./Column').default>
const columns = new Map<string, ColumnProps>()
mock.module('./Column', () => ({
  default: (props: ColumnProps) => {
    columns.set(props.column.label, props)
    return (
      <section aria-label={props.column.label} data-sort={`${props.sortAttribute}:${props.sortDirection}`}>
        {props.tickets.map(item => <span key={item.code}>{item.code}</span>)}
      </section>
    )
  },
}))
let swimlaneSort: string
mock.module('./SwimlaneBoard', () => ({
  SwimlaneBoard: (props: { sortAttribute: string, sortDirection: string }) => {
    swimlaneSort = `${props.sortAttribute}:${props.sortDirection}`
    return <div>Swimlanes</div>
  },
}))
let changeSort: (value: SortPreferences) => void
mock.module('./SortControls', () => ({
  SortControls: (props: { onPreferencesChange: typeof changeSort }) => {
    changeSort = props.onPreferencesChange
    return null
  },
}))
const { default: Board } = await import('./Board')

const prefs = { selectedAttribute: 'code', selectedDirection: 'asc' } as const
function controlled(overrides: Partial<ComponentProps<typeof Board>> = {}) {
  return <Board selectedProject={project} tickets={[first, second]} loading={false} onTicketClick={mock()} onTicketUpdate={update} sortPreferences={prefs} {...overrides} />
}
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
async function drop(status: string, item = first) {
  await act(async () => {
    await columns.get('Backlog')!.onDrop(status, item, 1, 3)
  })
}

beforeEach(() => {
  localStorage.clear()
  columns.clear()
  managerHook.mockClear()
  update.mockReset().mockImplementation(async (code, updates) => ({ ...first, code, ...updates }))
  showError.mockClear()
  manager.selectedProject = project
  manager.loading = false
  manager.error = null
  manager.tickets = [first, second]
})
afterEach(cleanup)

describe('Board characterization', () => {
  it('uses supplied tickets and explicit null rather than selecting a fallback project', () => {
    const view = render(controlled({ tickets: [second] }))
    expect(screen.getByLabelText('Backlog').textContent).toBe('A-002')
    view.rerender(controlled({ selectedProject: null, tickets: [] }))
    expect(screen.getByText('No Project Selected')).toBeTruthy()
    expect(screen.queryByLabelText('Backlog')).toBeNull()
  })

  it('invokes the supplied mutation exactly once and presents a pending move', async () => {
    const pending = deferred<Ticket>()
    update.mockImplementation(() => pending.promise)
    const view = render(controlled())
    let completion: void | Promise<void>
    act(() => {
      completion = columns.get('Backlog')!.onDrop('In Progress', first, 1, 3)
    })
    expect(update).toHaveBeenCalledTimes(1)
    expect(update).toHaveBeenCalledWith('A-001', { status: 'In Progress' })
    expect(screen.getByLabelText('In Progress').textContent).toBe('A-001')
    await act(async () => {
      pending.resolve({ ...first, status: 'In Progress' })
      await completion
    })
    view.rerender(controlled({ tickets: [{ ...first, status: 'In Progress' }, second] }))
    expect(screen.getByLabelText('In Progress').textContent).toBe('A-001')
  })

  it('rolls back a rejected callback and reports the backend error', async () => {
    update.mockRejectedValue(new Error('Write denied'))
    render(controlled())
    await drop('In Progress')
    expect(screen.getByLabelText('Backlog').textContent).toBe('A-001A-002')
    expect(screen.getByLabelText('In Progress').textContent).toBe('')
    expect(showError).toHaveBeenCalledWith('Write denied', { description: '' })
  })

  it('keeps both cards on the board when the real PATCH handler rejects a move', async () => {
    const fetch = spyOn(auth, 'authFetch').mockResolvedValue(Response.json({
      error: 'Conflict',
      code: 'ticket_key_ambiguous',
      paths: ['docs/A-001.md', 'worktree-1/docs/A-001.md'],
    }, { status: 409 }))
    function LiveBoard() {
      const [tickets, setTickets] = useState([first, second])
      const operations = useTicketOperations(project, setTickets, () => ({ isCurrent: () => true, finish: () => {} }))
      return controlled({ tickets, error: operations.error, onTicketUpdate: operations.updateTicket })
    }
    try {
      render(<LiveBoard />)
      await drop('In Progress')
      expect(screen.getByLabelText('Backlog').textContent).toBe('A-001A-002')
      expect(screen.getByLabelText('In Progress').textContent).toBe('')
      expect(screen.queryByText('Error loading tickets')).toBeNull()
      expect(showError).toHaveBeenCalledWith('Couldn\'t move A-001', { description: expect.stringContaining('worktree-1/docs/A-001.md') })
    }
    finally {
      fetch.mockRestore()
    }
  })

  it('does not mutate unchanged tickets or read-only boards', async () => {
    const view = render(controlled())
    await drop('Proposed')
    view.rerender(controlled({ canWrite: false }))
    await drop('In Progress')
    expect(update).not.toHaveBeenCalled()
  })

  it('retains standalone loading, error and refresh states', async () => {
    manager.loading = true
    const view = render(<Board onTicketClick={mock()} />)
    expect(view.container.querySelector('.board-container--loading')).not.toBeNull()
    manager.loading = false
    manager.error = new Error('Could not load')
    view.rerender(<Board onTicketClick={mock()} />)
    expect(screen.getByText('Could not load')).toBeTruthy()
    await act(async () => {
      screen.getByRole('button', { name: 'Refresh' }).click()
    })
    expect(refreshTickets).toHaveBeenCalled()
  })

  it('persists standalone sort changes and restores them after remount', () => {
    const view = render(<Board onTicketClick={mock()} />)
    act(() => changeSort({ selectedAttribute: 'title', selectedDirection: 'asc' }))
    expect(screen.getByLabelText('Backlog').textContent).toBe('A-002A-001')
    expect(getSortPreferences('board')).toEqual({ selectedAttribute: 'title', selectedDirection: 'asc' })
    view.unmount()
    render(<Board onTicketClick={mock()} />)
    expect(screen.getByLabelText('Backlog').textContent).toBe('A-002A-001')
  })
})

describe('Board ownership targets', () => {
  it('never starts a local manager for supplied data, including null/empty and rerenders', () => {
    const view = render(controlled())
    view.rerender(controlled({ selectedProject: null, tickets: [] }))
    view.rerender(controlled())
    expect(managerHook).not.toHaveBeenCalled()
  })

  it('uses controlled sort changes immediately in columns and swimlanes without writing storage', () => {
    const view = render(controlled())
    const changed = { selectedAttribute: 'title', selectedDirection: 'asc' } as const
    const stored = localStorage.getItem('markdown-ticket-sort-preferences')
    view.rerender(controlled({ sortPreferences: changed }))
    expect(screen.getByLabelText('Backlog').textContent).toBe('A-002A-001')
    expect(screen.getByLabelText('Backlog').getAttribute('data-sort')).toBe('title:asc')
    view.rerender(controlled({ sortPreferences: changed, boardLayoutMode: BoardLayoutMode.SWIMLANES }))
    expect(swimlaneSort).toBe('title:asc')
    expect(localStorage.getItem('markdown-ticket-sort-preferences')).toBe(stored)
  })

  it('sends controlled sort interactions upstream without writing a second preference', () => {
    const onChange = mock()
    render(controlled({ onSortPreferencesChange: onChange }))
    const next = { selectedAttribute: 'title', selectedDirection: 'asc' } as const
    act(() => changeSort(next))
    expect(onChange).toHaveBeenCalledWith(next)
    expect(localStorage.getItem('markdown-ticket-sort-preferences')).toBeNull()
    expect(screen.getByLabelText('Backlog').textContent).toBe('A-001A-002')
  })

  it('keeps hold/rejected positions as interaction state and clears them only after a successful return', async () => {
    render(controlled())
    await drop('On Hold')
    const position = columns.get('In Progress')!.getTicketPosition('A-001')
    expect(position).toMatchObject({ columnIndex: 1, ticketIndex: 3 })
    await drop('Rejected', { ...first, status: 'On Hold' })
    update.mockRejectedValueOnce(new Error('Retry later'))
    await drop('Approved', { ...first, status: 'Rejected' })
    expect(columns.get('In Progress')!.getTicketPosition('A-001')).toEqual(position)
    await drop('Approved', { ...first, status: 'Rejected' })
    expect(columns.get('In Progress')!.getTicketPosition('A-001')).toBeUndefined()
  })

  it('clears failed hold intent and awaits the standalone owner mutation', async () => {
    update.mockRejectedValueOnce(new Error('Standalone write failed'))
    render(<Board onTicketClick={mock()} />)
    await drop('On Hold')
    expect(update).toHaveBeenCalledTimes(1)
    expect(columns.get('In Progress')!.getTicketPosition('A-001')).toBeUndefined()
    expect(screen.getByLabelText('Backlog').textContent).toBe('A-002A-001')
    expect(showError).toHaveBeenCalledWith('Standalone write failed', { description: '' })
  })

  it('settles confirmed presentation against the owner snapshot rather than retaining a second ticket state', async () => {
    const view = render(controlled())
    await drop('In Progress')
    view.rerender(controlled({ tickets: [{ ...first, status: 'In Progress' }, second] }))
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 5))
    })
    view.rerender(controlled({ tickets: [{ ...first, status: 'Approved' }, second] }))
    expect(screen.getByLabelText('In Progress').textContent).toBe('')
    expect(screen.getByLabelText('Open').textContent).toBe('A-001')
  })

  it('does not roll back a newer intent when an older callback rejects', async () => {
    const older = deferred<Ticket>()
    const newer = deferred<Ticket>()
    update.mockImplementationOnce(() => older.promise).mockImplementationOnce(() => newer.promise)
    render(controlled())
    let oldCompletion: void | Promise<void>
    let newCompletion: void | Promise<void>
    act(() => {
      oldCompletion = columns.get('Backlog')!.onDrop('In Progress', first)
    })
    act(() => {
      newCompletion = columns.get('Backlog')!.onDrop('Approved', { ...first, status: 'In Progress' })
    })
    await act(async () => {
      older.reject(new Error('Outdated failure'))
      await oldCompletion
      newer.resolve({ ...first, status: 'Approved' })
      await newCompletion
    })
    expect(screen.getByLabelText('Open').textContent).toBe('A-001')
    expect(showError).not.toHaveBeenCalled()
  })

  it('isolates pending moves and late failure presentation across project A/B/A', async () => {
    const pending = deferred<Ticket>()
    update.mockImplementation(() => pending.promise)
    const view = render(controlled())
    let completion: void | Promise<void>
    act(() => {
      completion = columns.get('Backlog')!.onDrop('In Progress', first)
    })
    view.rerender(controlled({ selectedProject: { ...project, id: 'beta' }, tickets: [ticket('B-001')] }))
    view.rerender(controlled())
    expect(screen.getByLabelText('Backlog').textContent).toBe('A-001A-002')
    await act(async () => {
      pending.reject(new Error('Old project failure'))
      await completion
    })
    expect(showError).not.toHaveBeenCalled()
    expect(screen.getByLabelText('Backlog').textContent).toBe('A-001A-002')
  })
})
