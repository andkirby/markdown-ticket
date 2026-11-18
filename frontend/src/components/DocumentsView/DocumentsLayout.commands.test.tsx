import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import * as transport from '../../auth/authFetch'
import * as configClient from '../../config/configApiClient'
import * as treeHooks from '../../hooks/useDocumentTree'
import DocumentsLayout from './DocumentsLayout'
import { useDocumentConfiguration } from './useDocumentConfiguration'

mock.module('./PathSelector', () => ({ default: ({ onPathsSelected }: { onPathsSelected: (patch: { paths: string[], maxDepth: number }) => void }) => <button type="button" onClick={() => onPathsSelected({ paths: ['docs'], maxDepth: 7 })}>Apply test paths</button> }))

const refresh = mock(async () => [])

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

beforeEach(() => {
  localStorage.clear()
  refresh.mockClear()
  window.history.replaceState({}, '', '/prj/A/documents')
  spyOn(treeHooks, 'useDocumentTree').mockReturnValue({ files: [{ name: 'guide.md', path: 'docs/guide.md', type: 'file' }], status: 'ready', error: null, refresh, setFiles: mock() })
  spyOn(transport, 'authFetch').mockResolvedValue(Response.json({}))
})
afterEach(() => {
  cleanup()
  mock.restore()
  localStorage.clear()
})

describe('Document workspace configuration commands', () => {
  it('reports a rejected extra configuration field without refreshing as a success', async () => {
    spyOn(configClient, 'applyConfig').mockResolvedValue({ ok: false, error: { selector: 'project.document.maxDepth', message: 'Depth rejected' } })
    render(<BrowserRouter><Routes><Route path="/prj/:projectCode/documents" element={<DocumentsLayout projectId="A" />} /></Routes></BrowserRouter>)
    fireEvent.click(screen.getByRole('button', { name: 'Configure document paths' }))
    fireEvent.click(screen.getByRole('button', { name: 'Apply test paths' }))
    await waitFor(() => expect(screen.getByText('Depth rejected').isConnected).toBe(true))
    expect(refresh).not.toHaveBeenCalled()
  })

  it('saves roots, optional fields and refreshes in order before acknowledging success', async () => {
    const order: string[] = []
    spyOn(transport, 'authFetch').mockImplementation(async () => {
      order.push('roots')
      return Response.json({})
    })
    spyOn(configClient, 'applyConfig').mockImplementation(async (selector, value) => {
      order.push(selector)
      return { ok: true, selector, effective: value, filePath: '' }
    })
    const { result } = renderHook(() => useDocumentConfiguration({ projectId: 'A', canWrite: true, refresh: async () => {
      order.push('refresh')
    }, onSaved: () => {
      order.push('saved')
    }, onError: mock() }))
    await act(async () => {
      await result.current({ paths: ['docs'], excludeFolders: ['dist'], maxDepth: 7 })
    })
    expect(order).toEqual(['roots', 'project.document.excludeFolders', 'project.document.maxDepth', 'refresh', 'saved'])
    expect(configClient.applyConfig).toHaveBeenCalledWith('project.document.maxDepth', 7, 'A')
  })

  it.each(['project', 'access', 'unmount'])('does not continue or report a departed %s save', async (departure) => {
    const pending = deferred<Response>()
    spyOn(transport, 'authFetch').mockReturnValue(pending.promise)
    const apply = spyOn(configClient, 'applyConfig')
    const onSaved = mock()
    const onError = mock()
    const { result, rerender, unmount } = renderHook(({ projectId, canWrite }) => useDocumentConfiguration({ projectId, canWrite, refresh, onSaved, onError }), { initialProps: { projectId: 'A', canWrite: true } })
    let command!: Promise<void>
    act(() => {
      command = result.current({ paths: ['docs'], maxDepth: 7 })
    })
    if (departure === 'unmount')
      unmount()
    else rerender({ projectId: departure === 'project' ? 'B' : 'A', canWrite: departure !== 'access' })
    await act(async () => {
      pending.resolve(Response.json({}))
      await command
    })
    expect(apply).not.toHaveBeenCalled()
    expect(refresh).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
    expect(onError).not.toHaveBeenCalled()
  })

  it('lets only the newest save finish the live picker command', async () => {
    const older = deferred<Response>()
    const newer = deferred<Response>()
    spyOn(transport, 'authFetch').mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
    const onSaved = mock()
    const { result } = renderHook(() => useDocumentConfiguration({ projectId: 'A', canWrite: true, refresh, onSaved, onError: mock() }))
    let oldCommand!: Promise<void>
    let newCommand!: Promise<void>
    act(() => {
      oldCommand = result.current({ paths: ['old'] })
    })
    act(() => {
      newCommand = result.current({ paths: ['new'] })
    })
    await act(async () => {
      older.resolve(Response.json({}))
      await oldCommand
    })
    expect(onSaved).not.toHaveBeenCalled()
    await act(async () => {
      newer.resolve(Response.json({}))
      await newCommand
    })
    expect(onSaved).toHaveBeenCalledTimes(1)
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('cannot close a newly reopened picker when a cancelled command completes', async () => {
    const pending = deferred<Response>()
    spyOn(transport, 'authFetch').mockReturnValue(pending.promise)
    const onSaved = mock()
    const { result, rerender } = renderHook(({ active }) => useDocumentConfiguration({ projectId: 'A', canWrite: true, active, refresh, onSaved, onError: mock() }), { initialProps: { active: true } })
    let command!: Promise<void>
    act(() => {
      command = result.current({ paths: ['docs'] })
    })
    rerender({ active: false })
    rerender({ active: true })
    await act(async () => {
      pending.resolve(Response.json({}))
      await command
    })
    expect(refresh).not.toHaveBeenCalled()
    expect(onSaved).not.toHaveBeenCalled()
  })
})
