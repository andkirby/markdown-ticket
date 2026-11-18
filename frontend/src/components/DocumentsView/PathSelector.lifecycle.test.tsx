import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test'
import * as transport from '../../auth/authFetch'
import PathSelector from './PathSelector'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function tree(path: string) {
  return [{ name: path, path, type: 'file' }]
}

function config(path: string) {
  return { config: { project: { ticketsPath: 'tickets', document: { paths: [path], maxDepth: 7, excludeFolders: ['tickets', 'dist'] } } } }
}

afterEach(() => {
  cleanup()
  mock.restore()
})

describe('Path selection acquisition and draft lifetime', () => {
  it('waits for both acquisition sources before accepting a draft edit', async () => {
    const configuration = deferred<Response>()
    spyOn(transport, 'authFetch').mockImplementation(async input => String(input).includes('/config') ? configuration.promise : Response.json(tree('guide.md')))
    const save = mock()
    render(<PathSelector projectId="A" onPathsSelected={save} onCancel={mock()} />)
    expect((screen.getByTestId('path-selector-max-depth-input') as HTMLInputElement).disabled).toBe(true)
    await act(async () => {
      configuration.resolve(Response.json(config('guide.md')))
      await configuration.promise
    })
    await waitFor(() => expect((screen.getByTestId('path-selector-max-depth-input') as HTMLInputElement).disabled).toBe(false))
    fireEvent.change(screen.getByTestId('path-selector-max-depth-input'), { target: { value: '8' } })
    fireEvent.click(screen.getByTestId('path-selector-save'))
    expect(save).toHaveBeenCalledWith({ paths: ['guide.md'], maxDepth: 8, excludeFolders: ['dist'] })
  })

  it('keeps the new project draft when departed tree and config requests finish late', async () => {
    const oldTree = deferred<Response>()
    const oldConfig = deferred<Response>()
    spyOn(transport, 'authFetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('projectId=A'))
        return oldTree.promise
      if (url.includes('/A/config'))
        return oldConfig.promise
      return Response.json(url.includes('/config') ? config('B.md') : tree('B.md'))
    })
    const props = { onPathsSelected: mock(), onCancel: mock() }
    const view = render(<PathSelector projectId="A" {...props} />)
    view.rerender(<PathSelector projectId="B" {...props} />)
    await waitFor(() => expect((screen.getByTestId('path-checkbox-B.md') as HTMLInputElement).checked).toBe(true))
    await act(async () => {
      oldTree.resolve(Response.json(tree('A.md')))
      oldConfig.resolve(Response.json(config('A.md')))
      await Promise.all([oldTree.promise, oldConfig.promise])
    })
    expect(screen.queryByTestId('path-checkbox-A.md') === null).toBe(true)
    expect((screen.getByTestId('path-checkbox-B.md') as HTMLInputElement).checked).toBe(true)
  })

  it('stages configured fields and excludes only the automatic ticket paths on save', async () => {
    spyOn(transport, 'authFetch').mockImplementation(async input => Response.json(String(input).includes('/config') ? config('guide.md') : tree('guide.md')))
    const save = mock()
    render(<PathSelector projectId="A" onPathsSelected={save} onCancel={mock()} />)
    await waitFor(() => expect((screen.getByTestId('path-checkbox-guide.md') as HTMLInputElement).checked).toBe(true))
    fireEvent.change(screen.getByTestId('path-selector-exclude-folders-input'), { target: { value: 'dist, build node_modules' } })
    fireEvent.click(screen.getByTestId('path-selector-save'))
    expect(save).toHaveBeenCalledWith({ paths: ['guide.md'], maxDepth: 7, excludeFolders: ['dist', 'build', 'node_modules'] })
  })

  it('keeps the selectable-path error separate from a successful configuration load', async () => {
    spyOn(transport, 'authFetch').mockImplementation(async input => String(input).includes('/config') ? Response.json(config('guide.md')) : new Response('', { status: 403 }))
    render(<PathSelector projectId="A" onPathsSelected={mock()} onCancel={mock()} />)
    await waitFor(() => expect(screen.getByText('Failed to load selectable paths (403)').isConnected).toBe(true))
    expect((screen.getByTestId('path-selector-max-depth-input') as HTMLInputElement).value).toBe('7')
  })
})
