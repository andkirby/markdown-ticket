import type { KeyboardEventHandler, RefObject } from 'react'
import { useEffect } from 'react'

function isVisibleTarget(element: HTMLElement) {
  if (element.closest('[inert], [hidden]'))
    return false
  for (let ancestor: HTMLElement | null = element; ancestor; ancestor = ancestor.parentElement) {
    const style = getComputedStyle(ancestor)
    if (style.display === 'none' || style.visibility === 'hidden' || style.visibility === 'collapse')
      return false
  }
  return true
}

export function trapTab(event: React.KeyboardEvent, root: HTMLElement | null) {
  const targets = Array.from(
    root?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
    ) ?? [],
  ).filter(isVisibleTarget)
  const first = targets[0]
  const last = targets[targets.length - 1]
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last?.focus()
  }
  else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first?.focus()
  }
}

export function useModalFocus(
  open: boolean,
  enabled: boolean,
  ref: RefObject<HTMLDivElement>,
  onKeyDown?: KeyboardEventHandler<HTMLDivElement>,
): KeyboardEventHandler<HTMLDivElement> | undefined {
  useEffect(() => {
    if (!open || !enabled)
      return
    const dialog = ref.current
    const field = dialog?.querySelector<HTMLElement>('input:not(:disabled), select:not(:disabled), textarea:not(:disabled)')
    const button = dialog?.querySelector<HTMLElement>('button:not(:disabled)')
    const target = field ?? button ?? dialog
    target?.focus()
  }, [open, enabled, ref])

  if (!enabled)
    return onKeyDown

  return (event) => {
    onKeyDown?.(event)
    if (event.key === 'Tab' && !event.defaultPrevented)
      trapTab(event, ref.current)
  }
}
