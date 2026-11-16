import { act, cleanup, configure, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { SELECTOR_PREFS_SYNC_EVENT, SELECTOR_STATE_SYNC_EVENT } from './selectorEvents'
import { useSelectorData } from './useSelectorData'

configure({ asyncUtilTimeout: 20000 })

const fetchMock = mock<(input: RequestInfo | URL, init?: RequestInit) => Promise<Response>>()
const entry = { favorite: false, count: 2, lastUsedAt: null }
const reply = (visibleCount = 7) => new Response(JSON.stringify({ preferences: { visibleCount }, selectorState: { MDT: entry } }))
const tick = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

function pendingReply() {
  let resolve!: (value: Response) => void
  const promise = new Promise<Response>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function refreshPreferences() {
  act(() => window.dispatchEvent(new CustomEvent(SELECTOR_PREFS_SYNC_EVENT)))
}

beforeEach(() => {
  localStorage.clear()
  fetchMock.mockReset()
  fetchMock.mockImplementation(async () => reply())
  globalThis.fetch = fetchMock as unknown as typeof fetch
})

afterEach(() => {
  cleanup()
  mock.restore()
  localStorage.clear()
})

describe('selector acquisition and write lifetimes', () => {
  it('keeps initial failure distinct from refresh failure, including browser overrides', async () => {
    spyOn(console, 'error').mockImplementation(() => {})
    localStorage.setItem('mdt-selector-preferences', JSON.stringify({ accentEnabled: false }))
    fetchMock.mockResolvedValueOnce(new Response('', { status: 503, statusText: 'Unavailable' }))
    const first = renderHook(() => useSelectorData())
    await waitFor(() => expect(first.result.current.loaded).toBe(true))
    expect(first.result.current.preferences.accentEnabled).toBe(true)
    expect(first.result.current.selectorState).toEqual({})
    expect(first.result.current.error).toBe('HTTP 503: Unavailable')
    first.unmount()

    fetchMock.mockResolvedValueOnce(reply(12))
    const second = renderHook(() => useSelectorData())
    await waitFor(() => expect(second.result.current.loaded).toBe(true))
    fetchMock.mockRejectedValueOnce(new Error('offline'))
    localStorage.setItem('mdt-selector-preferences', JSON.stringify({ autocolor: true }))
    await act(async () => refreshPreferences())
    expect(second.result.current.preferences.visibleCount).toBe(12)
    expect(second.result.current.preferences.autocolor).toBe(true)
    expect(second.result.current.selectorState.MDT).toEqual(entry)
    expect(second.result.current.error).toBeUndefined()
  })

  it('coalesces rapid writes into the latest snapshot and broadcasts the same state', async () => {
    const events: unknown[] = []
    const record = (event: Event) => events.push((event as CustomEvent).detail)
    window.addEventListener(SELECTOR_STATE_SYNC_EVENT, record)
    try {
      const { result } = renderHook(() => useSelectorData())
      await waitFor(() => expect(result.current.loaded).toBe(true))
      act(() => {
        result.current.toggleFavorite('MDT')
        result.current.trackProjectUsage('MDT')
      })
      expect(events[events.length - 1]).toEqual(result.current.selectorState)
      expect(fetchMock).toHaveBeenCalledTimes(1)
      await act(async () => {
        await tick(350)
      })
      expect(fetchMock).toHaveBeenCalledTimes(2)
      const options = fetchMock.mock.calls[1][1]
      expect(options?.method).toBe('POST')
      expect(JSON.parse(String(options?.body))).toEqual(result.current.selectorState)
      expect(result.current.selectorState.MDT.favorite).toBe(true)
      expect(result.current.selectorState.MDT.count).toBe(3)
    }
    finally {
      window.removeEventListener(SELECTOR_STATE_SYNC_EVENT, record)
    }
  })

  it('cancels pending writes and unsubscribes on unmount', async () => {
    const view = renderHook(() => useSelectorData())
    await waitFor(() => expect(view.result.current.loaded).toBe(true))
    act(() => view.result.current.toggleFavorite('MDT'))
    view.unmount()
    refreshPreferences()
    await act(async () => {
      await tick(350)
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does not issue a queued owner write after access is disabled', async () => {
    const view = renderHook(({ owner }) => useSelectorData({ loadOwnerState: owner }), { initialProps: { owner: true } })
    await waitFor(() => expect(view.result.current.loaded).toBe(true))
    act(() => view.result.current.toggleFavorite('MDT'))
    view.rerender({ owner: false })
    refreshPreferences()
    await act(async () => {
      await tick(350)
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(view.result.current.selectorState).toEqual({})
  })

  it('ignores initial-load completion after owner access is disabled', async () => {
    const pending = pendingReply()
    fetchMock.mockReturnValueOnce(pending.promise)
    const view = renderHook(({ owner }) => useSelectorData({ loadOwnerState: owner }), { initialProps: { owner: true } })
    view.rerender({ owner: false })
    await act(async () => pending.resolve(reply(99)))
    expect(view.result.current.preferences.visibleCount).toBe(7)
    expect(view.result.current.selectorState).toEqual({})
  })

  it('ignores preference-refresh completion after owner access is disabled', async () => {
    const pending = pendingReply()
    const view = renderHook(({ owner }) => useSelectorData({ loadOwnerState: owner }), { initialProps: { owner: true } })
    await waitFor(() => expect(view.result.current.loaded).toBe(true))
    fetchMock.mockReturnValueOnce(pending.promise)
    refreshPreferences()
    view.rerender({ owner: false })
    await act(async () => pending.resolve(reply(99)))
    expect(view.result.current.preferences.visibleCount).toBe(7)
    expect(view.result.current.selectorState).toEqual({})
  })

  it('does not revive an earlier refresh after access is disabled and re-enabled', async () => {
    const pending = pendingReply()
    const view = renderHook(({ owner }) => useSelectorData({ loadOwnerState: owner }), { initialProps: { owner: true } })
    await waitFor(() => expect(view.result.current.loaded).toBe(true))
    fetchMock.mockReturnValueOnce(pending.promise)
    refreshPreferences()
    view.rerender({ owner: false })
    fetchMock.mockResolvedValueOnce(reply(12))
    view.rerender({ owner: true })
    await waitFor(() => expect(view.result.current.preferences.visibleCount).toBe(12))
    await act(async () => pending.resolve(reply(99)))
    expect(view.result.current.preferences.visibleCount).toBe(12)
  })
})
