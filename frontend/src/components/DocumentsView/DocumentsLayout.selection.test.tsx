import type { ReactNode } from 'react'
import type { DocumentFile } from '../../types/document'
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock, spyOn } from 'bun:test'
import { BrowserRouter, Route, Routes, useNavigate, useParams } from 'react-router-dom'
import { getDocumentNavigationPreferences } from '../../config/documentNavigation'
import * as treeHooks from '../../hooks/useDocumentTree'
import { eventBus } from '../../services/eventBus'
import DocumentsLayout from './DocumentsLayout'

configure({ asyncUtilTimeout: 20000 })

// Exercise the real host, router, event subscription and storage. Presentation
// seams avoid content-network and panel-geometry dependencies in transition tests.
mock.module('../ui/resizable', () => ({
  ResizablePanelGroup: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ResizablePanel: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  ResizableHandle: () => null,
}))
mock.module('./MarkdownViewer', () => ({
  default: ({ projectId, filePath, fileDeleted, refreshToken, updateState }: {
    projectId: string
    filePath: string
    fileDeleted: boolean
    refreshToken: number
    updateState: string
  }) => <article data-testid="selection-preview" data-project={projectId} data-path={filePath} data-deleted={String(fileDeleted)} data-refresh={refreshToken} data-update={updateState} />,
}))

const files: DocumentFile[] = [
  { name: 'guide.md', path: 'docs/guide.md', type: 'file', kind: 'markdown' },
  { name: 'guide.en.md', path: 'docs/guide.en.md', type: 'file', kind: 'markdown' },
  { name: 'other.md', path: 'docs/other.md', type: 'file', kind: 'markdown' },
]
const refresh = mock(async () => files)

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((done) => {
    resolve = done
  })
  return { promise, resolve }
}

function emitDocument(eventType: 'change' | 'unlink', filePath = 'docs/guide.en.md', projectId = 'A') {
  act(() => eventBus.emit('document:file:changed', { projectId, filePath, eventType, timestamp: 1 }, 'sse'))
}

function Host({ canWrite }: { canWrite: boolean }) {
  const { projectCode } = useParams()
  const navigate = useNavigate()
  return (
    <>
      <button type="button" onClick={() => navigate('/prj/B/documents?file=docs/other.md')}>Project B</button>
      <button type="button" onClick={() => navigate('/prj/A/documents?file=docs/other.md')}>Other route</button>
      <button type="button" onClick={() => navigate(-1)}>Browser back</button>
      <DocumentsLayout projectId={projectCode ?? ''} canWrite={canWrite} />
    </>
  )
}

function mount(initial = '/prj/A/documents?file=docs/guide.en.md', canWrite = true) {
  window.history.replaceState({}, '', initial)
  return render(<BrowserRouter><Routes><Route path="/prj/:projectCode/documents/*" element={<Host canWrite={canWrite} />} /></Routes></BrowserRouter>)
}

async function expectPath(path: string, project = 'A') {
  await waitFor(() => {
    expect(screen.getByTestId('selection-preview').getAttribute('data-path')).toBe(path)
    expect(screen.getByTestId('selection-preview').getAttribute('data-project')).toBe(project)
  })
}

beforeEach(() => {
  localStorage.clear()
  refresh.mockReset()
  refresh.mockResolvedValue(files)
  spyOn(treeHooks, 'useDocumentTree').mockReturnValue({ files, status: 'ready', error: null, refresh, setFiles: mock(() => {}) })
})

afterEach(() => {
  cleanup()
  mock.restore()
  localStorage.clear()
})

describe('Documents selection through the real host', () => {
  it('prefers the path route over its query and normalizes repeated slashes', async () => {
    mount('/prj/A/documents/docs//guide.md?file=docs/other.md')
    await expectPath('docs/guide.md')
    expect(getDocumentNavigationPreferences('A').recentDocuments).toEqual([])
    expect(screen.getByRole('button', { name: 'Configure document paths' }).isConnected).toBe(true)
  })

  it('uses one physical file for tab activation, URL and recents, including repeated activation', async () => {
    mount()
    await expectPath('docs/guide.en.md')
    const main = screen.getByRole('tab', { name: 'main' })
    fireEvent.click(main)
    await expectPath('docs/guide.md')
    expect(window.location.search).toBe('?file=docs/guide.md')
    fireEvent.click(main)
    expect(getDocumentNavigationPreferences('A').recentDocuments).toEqual(['docs/guide.md'])
    expect(refresh).not.toHaveBeenCalled()
  })

  it('selects the router destination and restores the preceding file on browser Back', async () => {
    mount()
    await expectPath('docs/guide.en.md')
    fireEvent.click(screen.getByRole('button', { name: 'Other route' }))
    await expectPath('docs/other.md')
    fireEvent.click(screen.getByRole('button', { name: 'Browser back' }))
    await expectPath('docs/guide.en.md')
  })

  it.each(['../private.md', '/private.md', '%252e%252e/private.md'])('rejects invalid query selection %s', async (path) => {
    mount(`/prj/A/documents?file=${encodeURIComponent(path)}`)
    await waitFor(() => expect(screen.getByText('Invalid file path').isConnected).toBe(true))
    expect(screen.queryByTestId('selection-preview')).toBeNull()
  })

  it('selects grouped fallback once and marks an ungrouped missing file deleted', async () => {
    refresh.mockResolvedValue([files[0], files[2]])
    mount()
    await expectPath('docs/guide.en.md')
    emitDocument('unlink')
    await expectPath('docs/guide.md')
    expect(getDocumentNavigationPreferences('A').recentDocuments).toEqual(['docs/guide.md'])
    expect(screen.getByTestId('selection-preview').getAttribute('data-deleted')).toBe('false')
    refresh.mockResolvedValue([files[2]])
    emitDocument('unlink', 'docs/guide.md')
    await waitFor(() => expect(screen.getByTestId('selection-preview').getAttribute('data-deleted')).toBe('true'))
    expect(window.location.search).toBe('?file=docs/guide.md')
  })

  it('refreshes only the selected preview and ignores other projects', async () => {
    mount()
    await expectPath('docs/guide.en.md')
    emitDocument('change', 'docs/other.md')
    expect(screen.getByTestId('selection-preview').getAttribute('data-refresh')).toBe('0')
    emitDocument('change', 'docs/guide.en.md', 'B')
    expect(refresh).toHaveBeenCalledTimes(1)
    emitDocument('change')
    expect(screen.getByTestId('selection-preview').getAttribute('data-refresh')).toBe('1')
    expect(screen.getByTestId('selection-preview').getAttribute('data-update')).toBe('updated')
  })

  it('keeps file activation available without write/configuration controls in read-only mode', async () => {
    mount(undefined, false)
    await expectPath('docs/guide.en.md')
    expect(screen.queryByRole('button', { name: 'Configure document paths' })).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: 'main' }))
    await expectPath('docs/guide.md')
  })

  it('ignores deletion fallback after another file is selected', async () => {
    const pending = deferred<DocumentFile[]>()
    refresh.mockReturnValue(pending.promise)
    mount()
    await expectPath('docs/guide.en.md')
    emitDocument('unlink')
    fireEvent.click(screen.getByRole('button', { name: 'Other route' }))
    await expectPath('docs/other.md')
    await act(async () => pending.resolve([files[0], files[2]]))
    expect(screen.getByTestId('selection-preview').getAttribute('data-path')).toBe('docs/other.md')
    expect(window.location.search).toBe('?file=docs/other.md')
  })

  it('ignores a departed project deletion fallback and leaves its recents unchanged', async () => {
    const pending = deferred<DocumentFile[]>()
    refresh.mockReturnValue(pending.promise)
    mount()
    await expectPath('docs/guide.en.md')
    emitDocument('unlink')
    fireEvent.click(screen.getByRole('button', { name: 'Project B' }))
    await expectPath('docs/other.md', 'B')
    await act(async () => pending.resolve([files[0]]))
    expect(screen.getByTestId('selection-preview').getAttribute('data-path')).toBe('docs/other.md')
    expect(window.location.pathname + window.location.search).toBe('/prj/B/documents?file=docs/other.md')
    expect(getDocumentNavigationPreferences('A').recentDocuments).toEqual([])
  })

  it('does not write URL or recents when deletion refresh completes after unmount', async () => {
    const pending = deferred<DocumentFile[]>()
    refresh.mockReturnValue(pending.promise)
    const view = mount()
    await expectPath('docs/guide.en.md')
    emitDocument('unlink')
    view.unmount()
    window.history.replaceState({}, '', '/prj/B')
    await act(async () => pending.resolve([files[0]]))
    expect(window.location.pathname).toBe('/prj/B')
    expect(getDocumentNavigationPreferences('A').recentDocuments).toEqual([])
  })

  it('does not revive a prior deletion intent after A → B → A', async () => {
    const pending = deferred<DocumentFile[]>()
    refresh.mockReturnValue(pending.promise)
    mount()
    await expectPath('docs/guide.en.md')
    emitDocument('unlink')
    fireEvent.click(screen.getByRole('button', { name: 'Project B' }))
    await expectPath('docs/other.md', 'B')
    fireEvent.click(screen.getByRole('button', { name: 'Browser back' }))
    await expectPath('docs/guide.en.md')
    await act(async () => pending.resolve([files[0]]))
    expect(screen.getByTestId('selection-preview').getAttribute('data-path')).toBe('docs/guide.en.md')
    expect(getDocumentNavigationPreferences('A').recentDocuments).toEqual([])
  })

  it('does not mark a newer selection deleted when an older refresh has no fallback', async () => {
    const pending = deferred<DocumentFile[]>()
    refresh.mockReturnValue(pending.promise)
    mount()
    await expectPath('docs/guide.en.md')
    emitDocument('unlink')
    fireEvent.click(screen.getByRole('button', { name: 'Other route' }))
    await expectPath('docs/other.md')
    await act(async () => pending.resolve([]))
    expect(screen.getByTestId('selection-preview').getAttribute('data-deleted')).toBe('false')
  })
})
