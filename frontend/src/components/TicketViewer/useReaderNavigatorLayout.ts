import type { CSSProperties, RefObject } from 'react'
import { useLayoutEffect, useState } from 'react'

/** Anchor to the invoking pane's trigger and keep the picker inside the reader. */
export function useReaderNavigatorLayout(open: boolean, triggerRef: RefObject<HTMLElement>) {
  const [layout, setLayout] = useState<{ sheet: boolean, style: CSSProperties }>({ sheet: false, style: {} })
  useLayoutEffect(() => {
    if (!open)
      return
    const trigger = triggerRef.current
    if (!trigger)
      return
    const reader = trigger.closest<HTMLElement>('.ticket-detail-modal, [data-reader-surface]')
    const measure = () => {
      const bounds = reader?.getBoundingClientRect()
      const valid = bounds && bounds.width > 0 && bounds.height > 0
      const left = valid ? Math.max(0, bounds.left) : 0
      const top = valid ? Math.max(0, bounds.top) : 0
      const right = valid ? Math.min(window.innerWidth, bounds.right) : window.innerWidth
      const bottom = valid ? Math.min(window.innerHeight, bounds.bottom) : window.innerHeight
      const width = Math.max(0, right - left)
      const height = Math.max(0, bottom - top)
      const anchor = trigger.getBoundingClientRect()
      const dropdownTop = Math.max(top + 16, anchor.bottom + 4)
      const roomBelow = bottom - dropdownTop - 16
      const sheet = width < 592 || height < 512 || roomBelow < 320
      const inlineSize = sheet ? width : Math.min(640, width - 32)
      const blockSize = sheet ? height : Math.min(640, roomBelow)
      const dropdownLeft = Math.max(left + 16, Math.min(anchor.right - inlineSize, right - inlineSize - 16))
      setLayout({ sheet, style: {
        '--navigator-x': `${sheet ? left : dropdownLeft}px`,
        '--navigator-y': `${sheet ? top : dropdownTop}px`,
        '--navigator-width': `${inlineSize}px`,
        '--navigator-height': `${blockSize}px`,
      } as CSSProperties })
    }
    measure()
    const observer = new ResizeObserver(measure)
    if (reader)
      observer.observe(reader)
    observer.observe(trigger)
    window.addEventListener('resize', measure)
    window.visualViewport?.addEventListener('resize', measure)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', measure)
      window.visualViewport?.removeEventListener('resize', measure)
    }
  }, [open, triggerRef])
  return layout
}
