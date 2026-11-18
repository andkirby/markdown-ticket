import { act, cleanup, fireEvent, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, mock } from 'bun:test'
import { useReaderNavigatorController } from './readerNavigatorContext'
import { useReaderChrome } from './useReaderChrome'

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('Reader chrome boundaries', () => {
  it('keeps Settings inert/navigator suppression and Escape priority with the existing contract', () => {
    const root = document.createElement('div')
    root.className = 'ticket-detail-modal'
    const body = document.createElement('div')
    root.append(body)
    const hideSidePane = mock(() => {})
    const discardSidePane = mock(() => {})
    const { result, rerender } = renderHook(({ settingsOpen, trace }) => {
      const navigator = useReaderNavigatorController()
      const chrome = useReaderChrome({ readerBody: body, navigator, isOpen: true, docModeActive: false, settingsOpen, isTraceGraphOpen: trace, paneVisible: true, hasSidePaneSession: true, sidePaneTitle: 'Guide', hideSidePane, discardSidePane })
      return { navigator, chrome }
    }, { initialProps: { settingsOpen: false, trace: false } })
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(hideSidePane).toHaveBeenCalledTimes(1)
    act(() => result.current.navigator.setActivePane('reference'))
    expect(root.inert).toBe(true)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(hideSidePane).toHaveBeenCalledTimes(1)
    rerender({ settingsOpen: true, trace: false })
    expect(result.current.navigator.activePane).toBeNull()
    expect(root.inert).toBe(true)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(hideSidePane).toHaveBeenCalledTimes(1)
    rerender({ settingsOpen: false, trace: true })
    expect(root.inert).toBe(false)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(hideSidePane).toHaveBeenCalledTimes(1)
    act(() => result.current.chrome.handlePaneDiscard())
    expect(discardSidePane).toHaveBeenCalledTimes(1)
    expect(result.current.chrome.sidePaneAnnouncement).toBe('Reading session closed')
  })

  it('tucks the existing session on viewer close without discarding it', () => {
    const hideSidePane = mock(() => {})
    const discardSidePane = mock(() => {})
    const { rerender } = renderHook(({ open }) => useReaderChrome({ readerBody: null, navigator: useReaderNavigatorController(), isOpen: open, docModeActive: false, settingsOpen: false, isTraceGraphOpen: false, paneVisible: true, hasSidePaneSession: true, sidePaneTitle: 'Guide', hideSidePane, discardSidePane }), { initialProps: { open: true } })
    rerender({ open: false })
    expect(hideSidePane).toHaveBeenCalledTimes(1)
    expect(discardSidePane).not.toHaveBeenCalled()
  })
})
