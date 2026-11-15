import type { Ticket } from '../../types'
import { TicketSchema } from '@mdt/domain-contracts'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { loadProjectReferenceSession, MAX_REFERENCE_HISTORY_ENTRIES, saveProjectReferenceSession } from '../../config/sidePaneSessions'
import { dataLayer } from '../../services/dataLayer'
import * as paneDocs from './sidePaneDocs'
import { docLocationOf, mainLocationOf } from './useMainPaneHistory'
import { useReaderSourceSession } from './useReaderSourceSession'

type SessionOptions = Parameters<typeof useReaderSourceSession>[0]

function ticket(code = 'ABC-001', content = '# Ticket\n\nBody'): Ticket {
  return TicketSchema.parse({
    code,
    title: code,
    content,
    status: 'Approved',
    type: 'Feature Enhancement',
    priority: 'Medium',
    filePath: `docs/CRs/${code}.md`,
    dateCreated: null,
    lastModified: null,
    relatedTickets: [],
    dependsOn: [],
    blocks: [],
  })
}

const options: SessionOptions = { ticket: ticket(), isOpen: true, projectCode: 'ABC', routeTicketKey: 'ABC-001' }
const repository: SessionOptions = { ticket: null, isOpen: false, projectCode: 'ABC', readerDocPath: 'docs/first.md' }

function renderSession(overrides: Partial<SessionOptions> = {}) {
  return renderHook((props: SessionOptions) => useReaderSourceSession(props), { initialProps: { ...options, ...overrides } })
}

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}

afterEach(() => {
  cleanup()
  mock.restore()
  localStorage.clear()
})

describe('Reader source qualification', () => {
  it('waits for route-matching metadata without fetching the preceding ticket', () => {
    const fetch = spyOn(dataLayer, 'fetchTicket')
    const { result, rerender } = renderSession({ routeTicketKey: 'ABC-002' })
    expect(result.current.currentTicket).toBeNull()
    expect(fetch).not.toHaveBeenCalled()
    rerender({ ...options, routeTicketKey: 'ABC-002', ticket: ticket('ABC-002') })
    expect(result.current.currentTicket?.code).toBe('ABC-002')
  })

  it('keeps reference readiness through same-project metadata gaps, then waits for a new project', () => {
    const { result, rerender } = renderSession()
    rerender({ ...options, routeTicketKey: 'ABC-002', ticket: null })
    expect(result.current.referenceSourceReady).toBe(true)
    rerender({ ...options, projectCode: 'XYZ', routeTicketKey: 'XYZ-001', ticket: null })
    expect(result.current.referenceSourceReady).toBe(false)
    rerender({ ...options, projectCode: 'XYZ', routeTicketKey: 'XYZ-001', ticket: ticket('XYZ-001') })
    expect(result.current.referenceSourceReady).toBe(true)
  })

  it('ignores a delayed ticket read after switching to another project', async () => {
    const pending = deferred<Ticket | null>()
    spyOn(dataLayer, 'fetchTicket').mockReturnValue(pending.promise)
    const { result, rerender } = renderSession({ ticket: ticket('ABC-001', '') })
    rerender({ ...options, projectCode: 'XYZ', routeTicketKey: 'XYZ-001', ticket: ticket('XYZ-001') })
    await act(async () => pending.resolve(ticket('ABC-001', 'Old response')))
    expect(result.current.currentTicket?.code).toBe('XYZ-001')
    expect(result.current.currentTicket?.content).not.toBe('Old response')
  })

  it('returns no stale refresh result after the reader unmounts', async () => {
    const pending = deferred<Ticket | null>()
    spyOn(dataLayer, 'fetchTicket').mockReturnValue(pending.promise)
    const { result, unmount } = renderSession()
    const refresh = result.current.refreshTicket()
    unmount()
    pending.resolve(ticket())
    expect(await refresh).toBeNull()
  })
})

describe('Repository main acquisition', () => {
  it.each([
    { name: 'another document', projectCode: 'ABC', readerDocPath: 'docs/second.md' },
    { name: 'the same path in another project', projectCode: 'XYZ', readerDocPath: 'docs/first.md' },
  ])('ignores an older response after selecting $name', async ({ projectCode, readerDocPath }) => {
    const older = deferred<string>()
    const newer = deferred<string>()
    const fetch = spyOn(paneDocs, 'defaultFetchContent').mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
    const { result, rerender } = renderSession(repository)
    expect(result.current.docLoading).toBe(true)
    rerender({ ...repository, projectCode, readerDocPath })
    await act(async () => newer.resolve('# Current\n\nNew source'))
    expect(result.current.docContent).toMatchObject({ path: readerDocPath, title: 'Current', body: 'New source' })
    await act(async () => older.resolve('# Previous\n\nOld source'))
    expect(result.current.docContent?.title).toBe('Current')
    expect(result.current.docLoading).toBe(false)
    expect(fetch.mock.calls).toEqual([['ABC', 'docs/first.md'], [projectCode, readerDocPath]])
  })

  it('does not clear a newer document when an abandoned read fails', async () => {
    const older = deferred<string>()
    spyOn(paneDocs, 'defaultFetchContent').mockReturnValueOnce(older.promise).mockResolvedValueOnce('# Current')
    const { result, rerender } = renderSession(repository)
    rerender({ ...repository, readerDocPath: 'docs/second.md' })
    await waitFor(() => expect(result.current.docContent?.title).toBe('Current'))
    await act(async () => older.reject(new Error('Abandoned source')))
    expect(result.current.docContent?.title).toBe('Current')
    expect(result.current.docLoading).toBe(false)
  })

  it('clears repository content and ignores its pending read when returning to a ticket', async () => {
    const pending = deferred<string>()
    spyOn(paneDocs, 'defaultFetchContent').mockReturnValue(pending.promise)
    const { result, rerender } = renderSession(repository)
    rerender(options)
    await act(async () => pending.resolve('# Abandoned'))
    expect(result.current.docModeActive).toBe(false)
    expect(result.current.docContent).toBeNull()
    expect(result.current.docLoading).toBe(false)
    expect(result.current.currentTicket?.code).toBe('ABC-001')
  })

  it('settles the current failed load without inventing a replacement document', async () => {
    spyOn(paneDocs, 'defaultFetchContent').mockRejectedValue(new Error('Missing source'))
    const { result } = renderSession(repository)
    await waitFor(() => expect(result.current.docLoading).toBe(false))
    expect(result.current.docContent).toBeNull()
  })
})

describe('Independent reader lifetimes', () => {
  it('preserves main visits through repository promotion and clears only main history on close', async () => {
    spyOn(paneDocs, 'defaultFetchContent').mockResolvedValue('# Repository')
    const { result, rerender } = renderSession()
    act(() => {
      result.current.mainHistory.commit(mainLocationOf('ABC', 'ABC-001', 'main'), 0)
      result.current.sidePane.openDocument('docs/reference.md')
    })
    rerender(repository)
    act(() => result.current.mainHistory.commit(docLocationOf('ABC', 'docs/first.md'), 120))
    expect(result.current.mainHistory.canBack).toBe(true)
    expect(result.current.sidePane.currentPath).toBe('docs/reference.md')
    rerender({ ...repository, readerDocPath: null })
    expect(result.current.mainHistory.hist).toEqual([])
    expect(result.current.mainHistory.applying()).toBeNull()
    expect(loadProjectReferenceSession('ABC')?.hist).toEqual(['docs/reference.md'])
    rerender(options)
    act(() => result.current.mainHistory.commit(mainLocationOf('ABC', 'ABC-001', 'main'), 0))
    expect(result.current.mainHistory.canBack).toBe(false)
  })

  it('persists reference paths, titles and offsets separately for A → B → A', () => {
    const { result, rerender } = renderSession()
    act(() => result.current.sidePane.openDocument('docs/shared.md'))
    act(() => {
      result.current.sidePane.recordTitle('docs/shared.md', 'A title')
      result.current.sidePane.captureScroll(123)
    })
    rerender({ ...options, projectCode: 'XYZ', ticket: ticket('XYZ-001'), routeTicketKey: 'XYZ-001' })
    expect(result.current.sidePane.hasSession).toBe(false)
    act(() => result.current.sidePane.openDocument('docs/shared.md'))
    act(() => result.current.sidePane.recordTitle('docs/shared.md', 'B title'))
    rerender(options)
    expect(result.current.sidePane.state.titles['docs/shared.md']).toBe('A title')
    expect(result.current.sidePane.state.scrolls['docs/shared.md']).toBe(123)
    expect(loadProjectReferenceSession('XYZ')?.titles['docs/shared.md']).toBe('B title')
  })

  it('rehydrates a reference hidden in a new viewer without restoring main visits', () => {
    const first = renderSession()
    act(() => first.result.current.sidePane.openDocument('docs/reference.md'))
    act(() => first.result.current.mainHistory.commit(mainLocationOf('ABC', 'ABC-001', 'main'), 0))
    first.unmount()
    const second = renderSession()
    expect(second.result.current.sidePane.currentPath).toBe('docs/reference.md')
    expect(second.result.current.sidePane.paneVisible).toBe(false)
    expect(second.result.current.mainHistory.hist).toEqual([])
  })

  it('does not attach a saved reference on fresh repository-route entry', async () => {
    saveProjectReferenceSession('ABC', { hist: ['docs/saved.md'], hi: 0, titles: {}, scrolls: {}, updatedAt: 1 })
    spyOn(paneDocs, 'defaultFetchContent').mockResolvedValue('# Repository')
    const { result } = renderSession(repository)
    await waitFor(() => expect(result.current.docLoading).toBe(false))
    expect(result.current.readerActive).toBe(true)
    expect(result.current.sidePane.hasSession).toBe(false)
    expect(loadProjectReferenceSession('ABC')?.hist).toEqual(['docs/saved.md'])
  })

  it('discards both live and stored reference state for only the active project', () => {
    saveProjectReferenceSession('XYZ', { hist: ['docs/other.md'], hi: 0, titles: {}, scrolls: {}, updatedAt: 1 })
    const { result, rerender } = renderSession()
    act(() => result.current.sidePane.openDocument('docs/reference.md'))
    act(() => result.current.sidePane.discard())
    expect(result.current.sidePane.hasSession).toBe(false)
    expect(loadProjectReferenceSession('ABC')).toBeNull()
    expect(loadProjectReferenceSession('XYZ')?.hist).toEqual(['docs/other.md'])
    rerender({ ...options, isOpen: false, routeTicketKey: undefined })
    rerender(options)
    expect(result.current.sidePane.hasSession).toBe(false)
  })

  it('uses the existing bounded store when saving a longer live reference history', () => {
    const { result } = renderSession()
    for (let index = 0; index <= MAX_REFERENCE_HISTORY_ENTRIES; index++)
      act(() => result.current.sidePane.openDocument(`docs/${index}.md`))
    const stored = loadProjectReferenceSession('ABC')
    expect(stored?.hist).toHaveLength(MAX_REFERENCE_HISTORY_ENTRIES)
    expect(stored?.hist[0]).toBe('docs/1.md')
    expect(stored?.hi).toBe(MAX_REFERENCE_HISTORY_ENTRIES - 1)
  })
})
