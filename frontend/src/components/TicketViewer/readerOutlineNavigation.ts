import type { KeyboardEvent } from 'react'

export function navigateReaderOutline(event: KeyboardEvent<HTMLDivElement>, search: HTMLInputElement | null) {
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key))
    return
  const input = event.target === search
  if (input && ['Home', 'End'].includes(event.key))
    return
  const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[data-testid="reader-outline-heading"]'))
  const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1 : event.key === 'ArrowDown' ? Math.min(index + 1, buttons.length - 1) : index < 0 ? buttons.length - 1 : Math.max(0, index - 1)
  event.preventDefault()
  buttons[next]?.focus()
}
