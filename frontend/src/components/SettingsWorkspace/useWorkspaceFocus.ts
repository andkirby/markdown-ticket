import type { SettingEntry, SettingsCategory } from './catalog'
import { useEffect, useRef } from 'react'

export function useWorkspaceFocus(
  open: boolean,
  editorOpen: boolean,
  target: string | null,
  category: SettingsCategory,
  entries: SettingEntry[],
  restoreOnClose = true,
) {
  const surfaceRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!open)
      return
    triggerRef.current = document.activeElement as HTMLElement
    surfaceRef.current
      ?.querySelector<HTMLElement>('[data-testid="settings-search"]')
      ?.focus()
    return () => {
      if (!restoreOnClose)
        return
      const trigger = triggerRef.current
      requestAnimationFrame(() => {
        if (trigger?.isConnected)
          trigger.focus()
      })
    }
  }, [open, restoreOnClose])
  useEffect(() => {
    if (surfaceRef.current)
      surfaceRef.current.inert = editorOpen
  }, [editorOpen])
  useEffect(() => {
    if (!target || !open || editorOpen)
      return
    const row = Array.from(
      contentRef.current?.querySelectorAll<HTMLElement>('[data-setting-key]')
      ?? [],
    ).find(element => element.dataset.settingKey === target)
    row?.scrollIntoView?.({ block: 'center' })
    const control
      = row?.querySelector<HTMLElement>('input, select, button') ?? row
    control?.focus()
    const timer = setTimeout(
      () => row?.removeAttribute('data-highlighted'),
      1800,
    )
    return () => clearTimeout(timer)
  }, [target, open, editorOpen, category, entries])
  return { surfaceRef, contentRef }
}
