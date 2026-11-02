import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'bun:test'
import { docLocationOf, mainLocationOf, useMainPaneHistory } from './useMainPaneHistory'

afterEach(cleanup)

describe('Main reader visit history', () => {
  it('records a resolved destination before paint without overwriting offsets on duplicate renders', () => {
    const { result } = renderHook(() => useMainPaneHistory())
    act(() => {
      result.current.commit(mainLocationOf('ABC', 'ABC-001', 'architecture'), 0)
    })
    act(() => {
      result.current.commit(mainLocationOf('ABC', 'ABC-002', 'notes/plan'), 300)
    })
    act(() => {
      result.current.commit(mainLocationOf('ABC', 'ABC-002', 'notes/plan'), 300)
    })
    expect(result.current.currentEntry()?.scroll).toBe(0)
    let target
    act(() => {
      target = result.current.back()
    })
    expect(target).toMatchObject({ ticketCode: 'ABC-001', path: 'architecture', scroll: 300 })
    act(() => {
      result.current.commit(mainLocationOf('ABC', 'ABC-001', 'architecture'), 0)
    })
    act(() => {
      result.current.commit(mainLocationOf('ABC', 'ABC-001', 'architecture'), 0)
    })
    expect(result.current.currentEntry()?.scroll).toBe(300)
  })

  it('keeps identical repository paths in different projects as separate visits', () => {
    const { result } = renderHook(() => useMainPaneHistory())
    act(() => {
      result.current.commit(docLocationOf('ABC', 'docs/guide.md'), 0)
    })
    act(() => {
      result.current.commit(docLocationOf('XYZ', 'docs/guide.md'), 400)
    })
    expect(result.current.hist).toHaveLength(2)
    let target
    act(() => {
      target = result.current.back()
    })
    expect(target).toMatchObject({ projectCode: 'ABC', docPath: 'docs/guide.md', scroll: 400 })
  })

  it('starts a fresh history after the viewer closes', () => {
    const { result, rerender } = renderHook(({ active }) => useMainPaneHistory(active), { initialProps: { active: true } })
    act(() => {
      result.current.commit(mainLocationOf('ABC', 'ABC-001', 'main'), 0)
    })
    act(() => {
      result.current.commit(mainLocationOf('ABC', 'ABC-001', 'architecture'), 20)
    })
    expect(result.current.canBack).toBe(true)
    rerender({ active: false })
    expect(result.current.hist).toHaveLength(0)
    expect(result.current.applying()).toBeNull()
    rerender({ active: true })
    act(() => {
      result.current.commit(mainLocationOf('ABC', 'ABC-002', 'main'), 0)
    })
    expect(result.current.canBack).toBe(false)
    expect(result.current.canFwd).toBe(false)
  })
})
