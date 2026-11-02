/**
 * MDT-248 UAT r12 — TEST-reader-project-isolation (unit closure)
 *
 * Closes what the store tests cannot: project-qualified LIVE state.
 * - useSidePane partitions sessions by project (equal paths never leak,
 *   visibility is per project, A→B→A restores in memory).
 * - TicketSidePane caches and fetches by owning project; a stale response
 *   from a abandoned project can neither render into nor pollute the new
 *   project's context (C8/Edge-8).
 * - Host wiring probe mirrors TicketViewer's project-keyed persistence:
 *   legacy r7 snapshots are ignored (DROP), reopen restores hidden, discard
 *   clears only that project, and the 50-entry cap applies on save (Edge-5).
 *
 * @tags MDT-248
 */
import type { ReactNode } from 'react'
import type { SidePaneApi } from './useSidePane'
import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import { afterAll, afterEach, describe, expect, it, mock } from 'bun:test'
import { useEffect } from 'react'
import { MemoryRouter } from 'react-router-dom'
import {
  clearProjectReferenceSession,
  loadProjectReferenceSession,
  MAX_REFERENCE_HISTORY_ENTRIES,
  saveProjectReferenceSession,
} from '../../config/sidePaneSessions'
import * as realUseToastModuleNamespace from '../../hooks/useToast'
import { TicketSidePane } from './TicketSidePane'
import { useSidePane } from './useSidePane'

const toastMock = {
  success: mock(() => {}),
  error: mock(() => {}),
  warning: mock(() => {}),
  info: mock(() => {}),
  dismiss: mock(() => {}),
}
function toastHook() {
  return toastMock
}
const realUseToastModule = { ...realUseToastModuleNamespace }
mock.module('../../hooks/useToast', () => ({ useToast: toastHook }))
afterAll(() => {
  mock.module('../../hooks/useToast', () => realUseToastModule)
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  toastMock.error.mockClear()
})

const LEGACY_KEY = 'mdt-settings-ticket-side-pane-sessions'

/* ---------- live session partitioning (useSidePane) ---------- */

describe('useSidePane project partition', () => {
  function partitionedHook() {
    return renderHook(({ pid }) => useSidePane(pid), { initialProps: { pid: 'A' } })
  }

  it('gives each project its own history; equal relative paths never share state (C8)', () => {
    const { result, rerender } = partitionedHook()
    act(() => result.current.openDocument('docs/shared.md'))
    act(() => result.current.openDocument('docs/a-only.md'))
    act(() => result.current.recordTitle('docs/shared.md', 'A title'))

    rerender({ pid: 'B' })
    expect(result.current.hasSession).toBe(false)
    expect(result.current.currentPath).toBeNull()

    // the same relative path in B is a different document with its own entry
    act(() => result.current.openDocument('docs/shared.md'))
    act(() => result.current.recordTitle('docs/shared.md', 'B title'))
    expect(result.current.state.hist).toEqual(['docs/shared.md'])

    rerender({ pid: 'A' })
    expect(result.current.currentPath).toBe('docs/a-only.md')
    expect(result.current.state.hist).toEqual(['docs/shared.md', 'docs/a-only.md'])
    expect(result.current.state.titles['docs/shared.md']).toBe('A title')
  })

  it('keeps visibility per project: hiding B leaves A as it was', () => {
    const { result, rerender } = partitionedHook()
    act(() => result.current.openDocument('docs/a.md'))
    expect(result.current.paneVisible).toBe(true)

    rerender({ pid: 'B' })
    act(() => result.current.openDocument('docs/b.md'))
    act(() => result.current.hide())
    expect(result.current.paneVisible).toBe(false)
    expect(result.current.hasSession).toBe(true)

    rerender({ pid: 'A' })
    expect(result.current.paneVisible).toBe(true)
    rerender({ pid: 'B' })
    expect(result.current.paneVisible).toBe(false)
  })

  it('A→B→A keeps both in-memory sessions intact (BR-1.19)', () => {
    const { result, rerender } = partitionedHook()
    act(() => result.current.openDocument('docs/a1.md'))
    act(() => result.current.openDocument('docs/a2.md'))
    act(() => result.current.captureScroll(321))
    rerender({ pid: 'B' })
    act(() => result.current.openDocument('docs/b1.md'))
    rerender({ pid: 'A' })
    expect(result.current.currentPath).toBe('docs/a2.md')
    expect(result.current.state.scrolls['docs/a2.md']).toBe(321)
    expect(result.current.canBack).toBe(true)
    rerender({ pid: 'B' })
    expect(result.current.currentPath).toBe('docs/b1.md')
    expect(result.current.canBack).toBe(false)
  })

  it('discard drops only the active project', () => {
    const { result, rerender } = partitionedHook()
    act(() => result.current.openDocument('docs/a.md'))
    rerender({ pid: 'B' })
    act(() => result.current.openDocument('docs/b.md'))
    act(() => result.current.discard())
    expect(result.current.hasSession).toBe(false)
    rerender({ pid: 'A' })
    expect(result.current.hasSession).toBe(true)
    expect(result.current.currentPath).toBe('docs/a.md')
  })
})

/* ---------- per-project content cache + fetch (TicketSidePane) ---------- */

describe('TicketSidePane project isolation', () => {
  const noop = () => {}

  function renderPaneAt(
    projectId: string,
    hist: string[],
    fetch: (path: string) => Promise<string>,
    rerenderPane?: ReturnType<typeof render> | null,
  ) {
    // The app always renders the pane inside a Router; SmartLink (used by
    // markdown prose with path-like strings) needs router context.
    const element: ReactNode = (
      <MemoryRouter>
        <TicketSidePane
          projectId={projectId}
          hist={hist}
          hi={hist.length - 1}
          visible
          scrolls={{}}
          titles={{}}
          fetchContent={fetch}
          onBack={noop}
          onForward={noop}
          onJump={noop}
          onDiscard={noop}
          onOpenInDocuments={noop}
          onScrollChange={noop}
        />
      </MemoryRouter>
    )
    return rerenderPane ? rerenderPane.rerender(element) : render(element)
  }

  it('serves equal paths from per-project caches without cross-project content', async () => {
    let serving = 'A'
    const fetchContent = mock((path: string) => Promise.resolve(`# Title ${serving}\n\nBody of ${path} for ${serving}.`))

    const view = renderPaneAt('A', ['docs/shared.md'], fetchContent as unknown as (path: string) => Promise<string>)
    await waitFor(() => expect(screen.getByTestId('ticket-side-pane-title').textContent).toBe('Title A'))

    serving = 'B'
    renderPaneAt('B', ['docs/shared.md'], fetchContent as unknown as (path: string) => Promise<string>, view)
    await waitFor(() => expect(screen.getByTestId('ticket-side-pane-title').textContent).toBe('Title B'))

    // back to A: cache hit for A's own content — no third fetch, no B leak
    serving = 'A'
    renderPaneAt('A', ['docs/shared.md'], fetchContent as unknown as (path: string) => Promise<string>, view)
    await waitFor(() => expect(screen.getByTestId('ticket-side-pane-title').textContent).toBe('Title A'))
    expect(fetchContent).toHaveBeenCalledTimes(2)
    await waitFor(() => expect(document.querySelector('.prose--document')?.textContent).toContain('for A.'))
  })

  it('a stale response from an abandoned project never renders or pollutes the new one (Edge-8)', async () => {
    const resolvers: Array<(value: string) => void> = []
    const fetchContent = mock((_path: string) => new Promise<string>(resolve => resolvers.push(resolve)))

    const view = renderPaneAt('A', ['docs/x.md'], fetchContent as unknown as (path: string) => Promise<string>)
    expect(resolvers).toHaveLength(1) // A's fetch is pending

    renderPaneAt('B', ['docs/y.md'], fetchContent as unknown as (path: string) => Promise<string>, view)
    expect(resolvers).toHaveLength(2) // B fetched under its own turn

    act(() => resolvers[1]('# Title B\n\nBody B.'))
    await waitFor(() => expect(screen.getByTestId('ticket-side-pane-title').textContent).toBe('Title B'))

    // A's response lands after the project switch: it must not display
    act(() => resolvers[0]('# Title A STALE\n\nBody A.'))
    await waitFor(() => expect(screen.getByTestId('ticket-side-pane-title').textContent).toBe('Title B'))
    await waitFor(() => expect(document.querySelector('.prose--document')?.textContent).not.toContain('STALE'))

    // returning to A refetches under A (the cancelled response was discarded)
    renderPaneAt('A', ['docs/x.md'], fetchContent as unknown as (path: string) => Promise<string>, view)
    expect(resolvers).toHaveLength(3)
    act(() => resolvers[2]('# Title A fresh\n\nBody A.'))
    await waitFor(() => expect(screen.getByTestId('ticket-side-pane-title').textContent).toBe('Title A fresh'))
    await waitFor(() => expect(document.querySelector('.prose--document')?.textContent).toContain('Body A.'))
  })
})

/* ---------- host persistence wiring (TicketViewer lifecycle contract) ---------- */

describe('project-keyed persistence wiring', () => {
  let latest: SidePaneApi | null = null

  function HostProbe({ projectId, isOpen }: { projectId: string, isOpen: boolean }) {
    const sidePane = useSidePane(projectId)
    latest = sidePane
    const { state, paneVisible, hasSession, hide, restore, openDocument, discard } = sidePane

    // mirror of TicketViewer's three persistence effects (r12)
    useEffect(() => {
      if (!isOpen || !projectId || hasSession)
        return
      const record = loadProjectReferenceSession(projectId)
      if (record)
        restore(record)
    }, [isOpen, projectId, hasSession, restore])

    useEffect(() => {
      if (!hasSession || !projectId)
        return
      saveProjectReferenceSession(projectId, {
        hist: state.hist,
        hi: state.hi,
        scrolls: state.scrolls,
        titles: state.titles,
        updatedAt: Date.now(),
      })
    }, [hasSession, projectId, state])

    useEffect(() => {
      if (!isOpen && paneVisible)
        hide()
    }, [isOpen, paneVisible, hide])

    return (
      <>
        <button
          type="button"
          data-testid="probe-open"
          onClick={() => openDocument(`docs/doc-${state.hist.length}.md`)}
        />
        <button
          type="button"
          data-testid="probe-discard"
          onClick={() => {
            clearProjectReferenceSession(projectId)
            discard()
          }}
        />
      </>
    )
  }

  it('ignores legacy r7 snapshots on first r12 use (DROP policy)', () => {
    localStorage.setItem(LEGACY_KEY, JSON.stringify([{
      projectId: 'A',
      ticketKey: 'MDT-248',
      hist: ['docs/legacy.md'],
      hi: 0,
      scrolls: { 'docs/legacy.md': 10 },
      titles: { 'docs/legacy.md': 'Legacy' },
      updatedAt: 1,
    }]))
    render(<HostProbe projectId="A" isOpen />)
    expect(latest?.hasSession).toBe(false)
    expect(latest?.currentPath).toBeNull()
  })

  it('persists per project, reopens hidden, and keeps projects isolated (Edge-5)', () => {
    const first = render(<HostProbe projectId="A" isOpen />)
    act(() => screen.getByTestId('probe-open').click())
    expect(latest?.paneVisible).toBe(true)

    // viewer closes: pane tucks, session persisted under A
    first.rerender(<HostProbe projectId="A" isOpen={false} />)
    expect(latest?.paneVisible).toBe(false)
    expect(loadProjectReferenceSession('A')?.hist).toEqual(['docs/doc-0.md'])

    // reopen project A: restored hidden (pill affordance), same document
    const second = render(<HostProbe projectId="B" isOpen />)
    expect(latest?.hasSession).toBe(false) // B has nothing of its own
    second.rerender(<HostProbe projectId="A" isOpen />)
    expect(latest?.hasSession).toBe(true)
    expect(latest?.paneVisible).toBe(false)
    expect(latest?.currentPath).toBe('docs/doc-0.md')
  })

  it('discard clears exactly this project\u2019s persisted session', () => {
    const view = render(<HostProbe projectId="A" isOpen />)
    act(() => screen.getByTestId('probe-open').click())
    expect(loadProjectReferenceSession('A')).not.toBeNull()
    act(() => screen.getByTestId('probe-discard').click())
    expect(latest?.hasSession).toBe(false)
    expect(loadProjectReferenceSession('A')).toBeNull()
    // reopen does not resurrect the discarded session
    view.rerender(<HostProbe projectId="A" isOpen={false} />)
    view.rerender(<HostProbe projectId="A" isOpen />)
    expect(latest?.hasSession).toBe(false)
  })

  it('caps a project\u2019s persisted history at 50 entries, oldest evicted, index valid', () => {
    render(<HostProbe projectId="A" isOpen />)
    for (let i = 0; i <= MAX_REFERENCE_HISTORY_ENTRIES; i++)
      act(() => screen.getByTestId('probe-open').click())
    const stored = loadProjectReferenceSession('A')
    expect(stored?.hist).toHaveLength(MAX_REFERENCE_HISTORY_ENTRIES)
    expect(stored?.hist[0]).toBe('docs/doc-1.md') // doc-0 evicted
    expect(stored?.hi).toBe(MAX_REFERENCE_HISTORY_ENTRIES - 1)
    expect(stored?.hist.at(-1)).toBe(`docs/doc-${MAX_REFERENCE_HISTORY_ENTRIES}.md`)
  })
})
