import type { Dispatch, SetStateAction } from 'react'
import { useCallback, useEffect, useRef, useState } from 'react'

/** Focus/section intent only; the project shell retains Settings visibility. */
export function useReaderSettingsEntry(showSettings: boolean, setShowSettings: Dispatch<SetStateAction<boolean>>) {
  const [settingsSection, setSettingsSection] = useState<'reader' | undefined>()
  const returnTargetRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!showSettings) {
      setSettingsSection(undefined)
      returnTargetRef.current = null
    }
  }, [showSettings])

  const openReaderSettings = useCallback((returnTarget: HTMLElement | null) => {
    returnTargetRef.current = returnTarget
    setSettingsSection('reader')
    setShowSettings(true)
  }, [setShowSettings])

  const closeSettings = useCallback(() => {
    const returnTarget = returnTargetRef.current
    setShowSettings(false)
    if (!returnTarget)
      return
    requestAnimationFrame(() => {
      const replacement = Array.from(document.querySelectorAll<HTMLElement>('[data-testid]'))
        .find(element => element.dataset.testid === returnTarget.dataset.testid)
      const target = returnTarget.isConnected
        ? returnTarget
        : replacement
          ?? document.querySelector<HTMLElement>('[data-testid="main-doc-picker-trigger"], [data-testid="ref-doc-picker-trigger"]')
      target?.focus()
    })
  }, [setShowSettings])

  return { settingsSection, openReaderSettings, closeSettings }
}
