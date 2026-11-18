import type { DocumentFile } from '../../types/document'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { useState } from 'react'
import * as persistence from '../../config/documentFavs'
import { useDocumentFavorites } from './useDocumentFavorites'

const initial: DocumentFile[] = [{ name: 'guide.md', path: 'guide.md', type: 'file' }, { name: 'other.md', path: 'other.md', type: 'file' }]
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((done, fail) => {
    resolve = done
    reject = fail
  })
  return { promise, resolve, reject }
}
function mount() {
  const onError = mock()
  const view = renderHook(({ projectId, canWrite }) => {
    const [files, setFiles] = useState(initial)
    return { ...useDocumentFavorites({ projectId, canWrite, files, setFiles, onError }), files }
  }, { initialProps: { projectId: 'A', canWrite: true } })
  return { ...view, onError }
}
afterEach(() => {
  cleanup()
  mock.restore()
})

describe('Document favorite command ownership', () => {
  it('serializes full-state writes and prevents an earlier response replacing newer intent', async () => {
    const first = deferred<persistence.DocumentFavState>()
    const second = deferred<persistence.DocumentFavState>()
    const save = spyOn(persistence, 'saveDocumentFavs').mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { result } = mount()
    act(() => {
      void result.current.toggleFavorite(initial[0])
    })
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    act(() => {
      void result.current.toggleFavorite(initial[1])
    })
    expect(save).toHaveBeenCalledTimes(1)
    await act(async () => {
      first.resolve({ favItems: [] })
      await first.promise
    })
    await waitFor(() => expect(save).toHaveBeenCalledTimes(2))
    expect(result.current.favoriteDocuments).toHaveLength(2)
    const last = save.mock.calls[1][0].favItems
    expect(last.map(item => item.path)).toEqual(['other.md', 'guide.md'])
    await act(async () => {
      second.resolve({ favItems: last })
      await second.promise
    })
    expect(result.current.favoriteDocuments).toHaveLength(2)
  })

  it('rolls back only the latest failed intent and permits retry after a rejected write', async () => {
    const save = spyOn(persistence, 'saveDocumentFavs').mockRejectedValueOnce(new Error('Disk unavailable')).mockImplementation(async request => ({ favItems: request.favItems }))
    const { result, onError } = mount()
    await act(async () => {
      await result.current.toggleFavorite(initial[0])
    })
    expect(onError).toHaveBeenCalledWith('Disk unavailable')
    expect(result.current.favoriteDocuments).toHaveLength(0)
    await act(async () => {
      await result.current.toggleFavorite(initial[1])
    })
    expect(save).toHaveBeenCalledTimes(2)
    expect(result.current.favoriteDocuments[0].path).toBe('other.md')
  })

  it.each(['project', 'access', 'unmount'])('ignores departed %s completion without changing the admitted request identity', async (departure) => {
    const pending = deferred<persistence.DocumentFavState>()
    const save = spyOn(persistence, 'saveDocumentFavs').mockReturnValue(pending.promise)
    const { result, rerender, unmount, onError } = mount()
    act(() => {
      void result.current.toggleFavorite(initial[0])
    })
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1))
    if (departure === 'unmount')
      unmount()
    else rerender({ projectId: departure === 'project' ? 'B' : 'A', canWrite: departure !== 'access' })
    await act(async () => {
      pending.reject(new Error('Departed failure'))
      await pending.promise.catch(() => undefined)
    })
    expect(save.mock.calls[0][0].projectId).toBe('A')
    expect(onError).not.toHaveBeenCalled()
  })

  it('does not write or optimistically mutate without capability', async () => {
    const save = spyOn(persistence, 'saveDocumentFavs')
    const { result, rerender } = mount()
    rerender({ projectId: 'A', canWrite: false })
    await act(async () => {
      await result.current.toggleFavorite(initial[0])
    })
    expect(save).not.toHaveBeenCalled()
    expect(result.current.favoriteDocuments).toHaveLength(0)
  })
})
