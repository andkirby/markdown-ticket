import type { KeyboardEvent } from 'react'
import type { SettingEntry, SettingsCategory } from './catalog'
import { useEffect, useRef } from 'react'
import { trapTab } from '../ui/modalFocus'

function focusSearch(surface: HTMLElement | null) {
  surface?.querySelector<HTMLElement>('[data-testid="settings-search"]')?.focus()
}

export function useWorkspaceFocus(
  open: boolean,
  editorOpen: boolean,
  target: string | null,
  category: SettingsCategory,
  entries: SettingEntry[],
  onDismiss: () => void,
  restoreOnClose = true,
) {
  const surfaceRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLElement>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const editorTriggerRef = useRef<HTMLElement | null>(null)
  useEffect(() => {
    if (!open)
      return
    triggerRef.current = document.activeElement as HTMLElement
    focusSearch(surfaceRef.current)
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
    if (!editorOpen || !open) {
      const trigger = editorTriggerRef.current
      editorTriggerRef.current = null
      if (open && trigger?.isConnected)
        trigger.focus()
    }
  }, [editorOpen, open])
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
  function handleKeyDown(event: KeyboardEvent) {
    if (editorOpen || event.defaultPrevented)
      return
    if (event.key === 'Escape') {
      event.stopPropagation()
      onDismiss()
    }
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      event.stopPropagation()
      focusSearch(surfaceRef.current)
    }
    if (event.key === 'Tab')
      trapTab(event, surfaceRef.current)
  }
  return { surfaceRef, contentRef, editorTriggerRef, handleKeyDown }
}
