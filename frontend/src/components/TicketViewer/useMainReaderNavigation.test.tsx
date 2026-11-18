import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, mock } from 'bun:test'
import { readerTargetFromFile, readerTargetFromRoute } from './readerTargets'
import { useMainPaneHistory } from './useMainPaneHistory'
import { useMainReaderNavigation, useReaderRouteVisits } from './useMainReaderNavigation'

afterEach(cleanup)

describe('Main commands with the real visit owner', () => {
  it('captures outgoing scroll before stepping and navigating to a repository target', () => {
    const events: string[] = []
    const restore = mock(() => events.push('restore'))
    const navigate = mock((href: string) => events.push(href))
    const { result } = renderHook(() => {
      const history = useMainPaneHistory()
      const commands = useMainReaderNavigation({ projectCode: 'MDT', ticketsPath: '.tickets', history, readScroll: () => {
        events.push('capture')
        return 321
      }, restore, navigate, activateMain: () => {} })
      return { history, commands }
    })
    act(() => {
      result.current.history.commit(readerTargetFromFile('MDT', 'docs/a.md'), 0)
      result.current.history.commit(readerTargetFromFile('MDT', '.tickets/MDT-287.md', '.tickets'), 81)
    })
    act(() => result.current.commands.back())
    expect(events).toEqual(['capture', 'restore', '/prj/MDT/read?doc=docs%2Fa.md'])
    expect(result.current.history.hist[1].scroll).toBe(321)
    expect(restore).toHaveBeenCalledWith(81, expect.objectContaining({ docPath: 'docs/a.md' }))
  })

  it('records a committed visit while display readiness is outside this owner and absorbs repeats', () => {
    const captured = () => 44
    const restore = mock(() => {})
    const { result, rerender } = renderHook(({ path }) => {
      const history = useMainPaneHistory()
      const target = readerTargetFromRoute('MDT', path.includes('287') ? 'MDT-287' : 'MDT-288', null, path, '')
      useReaderRouteVisits(true, target, history, captured, restore)
      return history
    }, { initialProps: { path: '/prj/MDT/ticket/MDT-287' } })
    rerender({ path: '/prj/MDT/ticket/MDT-288/notes.md' })
    expect(result.current.hist.map(entry => [entry.ticketCode, entry.path])).toEqual([['MDT-287', 'main'], ['MDT-288', 'notes']])
    rerender({ path: '/prj/MDT/ticket/MDT-288/notes.md' })
    expect(result.current.hist).toHaveLength(2)
    expect(result.current.hist[0].scroll).toBe(44)
  })

  it('dispatches promotion through the source project and restores before navigation', () => {
    const events: string[] = []
    const { result } = renderHook(() => useMainReaderNavigation({ projectCode: 'MDT', ticketsPath: '.tickets', history: useMainPaneHistory(), readScroll: () => 0, restore: (top, target) => events.push(`${top}:${target.projectCode}`), navigate: href => events.push(href), activateMain: () => {} }))
    act(() => result.current.promote('.tickets/ABC-123/preview.html', 90, 'ABC'))
    expect(events).toEqual(['90:ABC', '/prj/ABC/ticket/ABC-123/preview.html'])
  })
})
