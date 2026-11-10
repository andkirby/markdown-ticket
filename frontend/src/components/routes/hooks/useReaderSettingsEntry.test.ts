import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'bun:test'
import { useState } from 'react'
import { useReaderSettingsEntry } from './useReaderSettingsEntry'

afterEach(() => {
  cleanup()
  document.querySelectorAll('[data-focus-fixture]').forEach(element => element.remove())
})

function trigger(testid: string) {
  const button = document.createElement('button')
  button.dataset.testid = testid
  button.dataset.focusFixture = 'true'
  document.body.append(button)
  return button
}

function useFixture() {
  const [showSettings, setShowSettings] = useState(false)
  return { showSettings, ...useReaderSettingsEntry(showSettings, setShowSettings) }
}

describe('focused reader settings entry', () => {
  it('opens the reader section and returns focus to the originating pane', async () => {
    const origin = trigger('ref-doc-picker-trigger')
    const { result } = renderHook(useFixture)
    act(() => result.current.openReaderSettings(origin))
    expect(result.current.showSettings).toBe(true)
    expect(result.current.settingsSection).toBe('reader')
    act(() => result.current.closeSettings())
    expect(result.current.showSettings).toBe(false)
    await waitFor(() => expect(document.activeElement).toBe(origin))
    expect(result.current.settingsSection).toBeUndefined()
  })

  it('finds the same pane trigger after the source component has changed', async () => {
    trigger('main-doc-picker-trigger')
    const origin = trigger('ref-doc-picker-trigger')
    const { result } = renderHook(useFixture)
    act(() => result.current.openReaderSettings(origin))
    origin.remove()
    const replacement = trigger('ref-doc-picker-trigger')
    act(() => result.current.closeSettings())
    await waitFor(() => expect(document.activeElement).toBe(replacement))
  })
})
