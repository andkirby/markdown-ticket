import type { KeyboardEvent } from 'react'

interface PickerNavigationContext {
  panel: HTMLDivElement | null
  open: boolean
  needle: string
  close: () => void
}

/** Tab reaches separate comparison actions but remains in the active layer. */
export function trapDocumentPickerTab(event: KeyboardEvent, panel: HTMLDivElement | null): boolean {
  if (event.key !== 'Tab')
    return false
  const controls = Array.from(panel?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)') ?? [])
  const next = event.shiftKey ? controls[controls.length - 1] : controls[0]
  const edge = event.shiftKey ? controls[0] : controls[controls.length - 1]
  if (document.activeElement === edge) {
    event.preventDefault()
    next?.focus()
  }
  return true
}

export function navigateDocumentPicker(event: KeyboardEvent, { panel, open, needle, close }: PickerNavigationContext) {
  if (event.key === 'Escape') {
    event.stopPropagation()
    close()
    return
  }
  if (!open || !['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key))
    return
  const controls = Array.from(panel?.querySelectorAll<HTMLButtonElement>('[role="treeitem"]') ?? [])
  if (!controls.length)
    return
  const index = controls.indexOf(event.target as HTMLButtonElement)
  if (index < 0 && event.key !== 'ArrowDown' && event.key !== 'ArrowUp')
    return
  event.preventDefault()
  event.stopPropagation()
  const current = controls[index]
  const toggle = () => {
    const disclosure = current?.closest('li')?.querySelector<HTMLButtonElement>('.ticket-doc-picker__folder')
    ;(disclosure ?? current)?.click()
  }
  const currentDepth = Number(current?.getAttribute('aria-level') ?? 1)
  if (event.key === 'ArrowDown') {
    controls[Math.min(index + 1, controls.length - 1)]?.focus()
  }
  else if (event.key === 'ArrowUp') {
    controls[index < 0 ? controls.length - 1 : Math.max(0, index - 1)]?.focus()
  }
  else if (event.key === 'Home') {
    controls[0]?.focus()
  }
  else if (event.key === 'End') {
    controls[controls.length - 1]?.focus()
  }
  else if (event.key === 'ArrowRight') {
    if (current?.getAttribute('aria-expanded') === 'false')
      toggle()
    else if (Number(controls[index + 1]?.getAttribute('aria-level')) > currentDepth)
      controls[index + 1]?.focus()
  }
  else if (current?.getAttribute('aria-expanded') === 'true' && !needle.trim()) {
    toggle()
  }
  else {
    controls.slice(0, index).reverse().find(control => Number(control.getAttribute('aria-level')) < currentDepth)?.focus()
  }
}
