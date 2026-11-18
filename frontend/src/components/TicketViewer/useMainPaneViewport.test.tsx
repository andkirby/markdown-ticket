import type { MainPaneLocation } from './useMainPaneHistory'
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { readerTargetFromFile } from './readerTargets'
import { useMainPaneRestoration, useMainPaneViewport } from './useMainPaneViewport'

const realRequest = globalThis.requestAnimationFrame
const realCancel = globalThis.cancelAnimationFrame
let frames: Map<number, FrameRequestCallback>
let sequence = 0
let viewport!: ReturnType<typeof useMainPaneViewport>

beforeEach(() => {
  frames = new Map()
  globalThis.requestAnimationFrame = (callback) => {
    frames.set(++sequence, callback)
    return sequence
  }
  globalThis.cancelAnimationFrame = (id) => {
    frames.delete(id)
  }
})
afterEach(() => {
  cleanup()
  globalThis.requestAnimationFrame = realRequest
  globalThis.cancelAnimationFrame = realCancel
})

function flush(count = 6) {
  act(() => {
    for (let turn = 0; turn < count; turn++) {
      const pending = [...frames]
      frames.clear()
      pending.forEach(([, callback]) => callback(turn))
    }
  })
}

function Probe({ target, ready = true, active = true }: { target: MainPaneLocation, ready?: boolean, active?: boolean }) {
  viewport = useMainPaneViewport(target)
  useMainPaneRestoration(viewport, { target, contentReady: ready, active, paneVisible: false, fullscreen: false })
  return <div ref={viewport.columnRef}><div data-testid="subdoc-content" /></div>
}

describe('Source-qualified main viewport', () => {
  const a = readerTargetFromFile('MDT', 'docs/a.md')
  const b = readerTargetFromFile('MDT', 'docs/b.md')

  it('waits for the matching committed target and content before applying and holding', () => {
    const { rerender } = render(<Probe target={a} />)
    const scroller = screen.getByTestId('subdoc-content')
    Object.defineProperty(scroller, 'scrollHeight', { value: 2000 })
    act(() => viewport.restore(150, b))
    flush()
    expect(scroller.scrollTop).toBe(0)
    rerender(<Probe target={b} ready={false} />)
    flush()
    expect(scroller.scrollTop).toBe(0)
    rerender(<Probe target={b} />)
    flush()
    expect(scroller.scrollTop).toBe(150)
    expect(frames.size).toBe(0)
  })

  it.each(['close', 'project', 'supersede'] as const)('cancels pending browser work on %s', (reason) => {
    const { rerender } = render(<Probe target={a} />)
    const scroller = screen.getByTestId('subdoc-content')
    Object.defineProperty(scroller, 'scrollHeight', { value: 2000 })
    act(() => viewport.restore(120, a))
    const departed = [...frames.values()]
    if (reason === 'close')
      rerender(<Probe target={a} active={false} />)
    else if (reason === 'project')
      rerender(<Probe target={readerTargetFromFile('ABC', 'docs/a.md')} />)
    else
      act(() => viewport.restore(45, a))
    act(() => departed.forEach(callback => callback(0)))
    expect(scroller.scrollTop).toBe(0)
    flush()
    expect(scroller.scrollTop).toBe(reason === 'supersede' ? 45 : 0)
  })
})
