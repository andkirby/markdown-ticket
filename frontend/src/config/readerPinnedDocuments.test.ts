import { afterEach, describe, expect, it, mock } from 'bun:test'
import {
  getReaderPinnedDocuments,
  getReaderPinsAccessGeneration,
  loadReaderPinnedDocuments,
  resetReaderPinnedDocuments,
  setReaderPinnedDocuments,
  subscribeReaderPinnedDocuments,
} from './readerPinnedDocuments'

const originalFetch = globalThis.fetch
afterEach(() => {
  globalThis.fetch = originalFetch
  resetReaderPinnedDocuments()
})

describe('effective reader pins', () => {
  it('loads once and publishes the same saved order to every subscriber', async () => {
    resetReaderPinnedDocuments()
    const fetch = mock(async () => Response.json({ readerOptions: { pinnedDocuments: [{ path: 'tasks.md', label: 'Work' }] } }))
    globalThis.fetch = fetch as unknown as typeof globalThis.fetch
    const first = mock(() => {})
    const second = mock(() => {})
    const unsubscribe = [subscribeReaderPinnedDocuments(first), subscribeReaderPinnedDocuments(second)]
    await Promise.all([loadReaderPinnedDocuments(), loadReaderPinnedDocuments()])
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(getReaderPinnedDocuments()).toEqual([{ path: 'tasks.md', label: 'Work' }])
    expect(first).toHaveBeenCalledTimes(1)
    expect(second).toHaveBeenCalledTimes(1)
    unsubscribe.forEach(stop => stop())
  })

  it('keeps the last good value on invalid or failed reads and accepts empty pins', async () => {
    resetReaderPinnedDocuments()
    setReaderPinnedDocuments([])
    const before = getReaderPinnedDocuments()
    globalThis.fetch = mock(async () => Response.json({ readerOptions: { pinnedDocuments: [{ path: '../bad.md' }] } })) as unknown as typeof globalThis.fetch
    await loadReaderPinnedDocuments()
    expect(getReaderPinnedDocuments()).toBe(before)
    expect(setReaderPinnedDocuments([{ path: '/bad.md' }])).toBe(false)
    expect(getReaderPinnedDocuments()).toEqual([])
  })

  it('does not let a late initial read overwrite a successful Settings save', async () => {
    resetReaderPinnedDocuments()
    let resolve!: (response: Response) => void
    globalThis.fetch = mock(() => new Promise<Response>((done) => {
      resolve = done
    })) as unknown as typeof globalThis.fetch
    const request = loadReaderPinnedDocuments()
    setReaderPinnedDocuments([{ path: 'uat.md' }])
    resolve(Response.json({ readerOptions: { pinnedDocuments: [{ path: 'tasks.md' }] } }))
    await request
    expect(getReaderPinnedDocuments()).toEqual([{ path: 'uat.md' }])
  })

  it('drops privileged values and invalidates pending reads on capability loss', async () => {
    resetReaderPinnedDocuments()
    let resolve!: (response: Response) => void
    globalThis.fetch = mock(() => new Promise<Response>((done) => {
      resolve = done
    })) as unknown as typeof globalThis.fetch
    const request = loadReaderPinnedDocuments()
    resetReaderPinnedDocuments()
    const defaults = getReaderPinnedDocuments()
    resolve(Response.json({ readerOptions: { pinnedDocuments: [] } }))
    await request
    expect(getReaderPinnedDocuments()).toBe(defaults)
    expect(defaults).toHaveLength(3)
    const saveAccess = getReaderPinsAccessGeneration()
    resetReaderPinnedDocuments()
    expect(setReaderPinnedDocuments([], saveAccess)).toBe(false)
  })
})
