import { useCallback, useEffect, useRef } from 'react'

/** A floating layer gets the first outside gesture, even after Radix unmounts it. */
export function useModalLayerDismissal(isOpen: boolean, onClose: () => void) {
  const floatingGestureRef = useRef(false)
  useEffect(() => {
    floatingGestureRef.current = false
    if (!isOpen)
      return
    const capture = (event: PointerEvent) => {
      const target = event.target as HTMLElement
      // Ignore hover-only tooltips; interactive popovers/menus own dismissal.
      const layer = document.querySelector('[data-radix-popper-content-wrapper] :is([role="dialog"], [role="menu"], [role="listbox"])')
      floatingGestureRef.current = Boolean(layer && !target.closest('[data-radix-popper-content-wrapper]'))
    }
    document.addEventListener('pointerdown', capture, true)
    return () => document.removeEventListener('pointerdown', capture, true)
  }, [isOpen])
  return useCallback(() => {
    if (!floatingGestureRef.current)
      onClose()
  }, [onClose])
}
