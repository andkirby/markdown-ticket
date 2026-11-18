import { act, cleanup, render, renderHook, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, mock } from 'bun:test'
import { useReferenceDocumentResource } from './useReferenceDocumentResource'
import { useReferencePaneViewport } from './useReferencePaneViewport'

afterEach(cleanup)

describe('Reference content owner', () => {
  it('settles loading when a cached entry supersedes a pending request', async () => {
    let finish!: (value: string) => void
    const fetchContent = mock((path: string) => path === 'docs/a.md'
      ? Promise.resolve('# A\n\nBody A.')
      : new Promise<string>((resolve) => {
          finish = resolve
        }))
    const { result, rerender } = renderHook(({ currentPath }) => useReferenceDocumentResource({ projectId: 'MDT', currentPath, fetchContent }), { initialProps: { currentPath: 'docs/a.md' } })
    await waitFor(() => expect(result.current.doc?.title).toBe('A'))
    rerender({ currentPath: 'docs/b.md' })
    expect(result.current.loading).toBe(true)
    rerender({ currentPath: 'docs/a.md' })
    expect(result.current.loading).toBe(false)
    expect(result.current.errorPath).toBeNull()
    await act(async () => finish('# Cancelled B'))
    expect(result.current.doc?.title).toBe('A')
    expect(fetchContent).toHaveBeenCalledTimes(2)
  })

  it('retains the previous displayed document when the current request fails', async () => {
    const fetchContent = mock(async (path: string) => {
      if (path === 'docs/b.md')
        throw new Error('unavailable')
      return '# A\n\nBody A.'
    })
    const { result, rerender } = renderHook(({ currentPath }) => useReferenceDocumentResource({ projectId: 'MDT', currentPath, fetchContent }), { initialProps: { currentPath: 'docs/a.md' } })
    await waitFor(() => expect(result.current.doc?.title).toBe('A'))
    rerender({ currentPath: 'docs/b.md' })
    await waitFor(() => expect(result.current.loading).toBe(false))
    expect(result.current.requestedPath).toBe('docs/b.md')
    expect(result.current.doc?.path).toBe('docs/a.md')
    expect(result.current.errorPath).toBe('docs/b.md')
    expect(result.current.displayedProjectId).toBe('MDT')
  })

  it('gates same-path A→B viewport restoration on the displayed project while B loads', async () => {
    const oldRequest = globalThis.requestAnimationFrame
    const oldCancel = globalThis.cancelAnimationFrame
    const frames = new Map<number, FrameRequestCallback>()
    let sequence = 0
    globalThis.requestAnimationFrame = (callback) => {
      frames.set(++sequence, callback)
      return sequence
    }
    globalThis.cancelAnimationFrame = (id) => {
      frames.delete(id)
    }
    let finishB!: (value: string) => void
    const fetchA = mock(async () => '# A')
    const fetchB = mock(() => new Promise<string>((resolve) => {
      finishB = resolve
    }))
    const flush = () => act(() => {
      const pending = [...frames.values()]
      frames.clear()
      pending.forEach(callback => callback(0))
    })
    function Probe({ projectId }: { projectId: string }) {
      const resource = useReferenceDocumentResource({ projectId, currentPath: 'docs/shared.md', fetchContent: projectId === 'A' ? fetchA : fetchB })
      const viewport = useReferencePaneViewport({ projectId, currentPath: 'docs/shared.md', displayedProjectId: resource.displayedProjectId, displayedPath: resource.doc?.path, visible: true, scrolls: { 'docs/shared.md': projectId === 'A' ? 12 : 99 } })
      return <div ref={viewport.scrollRef} data-testid="reference-scroll" data-displayed-project={resource.displayedProjectId} />
    }
    try {
      const { rerender } = render(<Probe projectId="A" />)
      const scroller = screen.getByTestId('reference-scroll')
      await waitFor(() => expect(scroller.getAttribute('data-displayed-project')).toBe('A'))
      flush()
      expect(scroller.scrollTop).toBe(12)
      scroller.scrollTop = 55
      rerender(<Probe projectId="B" />)
      expect(scroller.getAttribute('data-displayed-project')).toBe('A')
      flush()
      expect(scroller.scrollTop).toBe(55)
      await act(async () => finishB('# B'))
      flush()
      expect(scroller.getAttribute('data-displayed-project')).toBe('B')
      expect(scroller.scrollTop).toBe(99)
    }
    finally {
      cleanup()
      globalThis.requestAnimationFrame = oldRequest
      globalThis.cancelAnimationFrame = oldCancel
    }
  })
})
