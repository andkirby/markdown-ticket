import { useLayoutEffect, useRef, useState } from 'react'

function clippingSurfaces(reference: HTMLElement): HTMLElement[] {
  const surfaces: HTMLElement[] = []
  for (let parent = reference.parentElement; parent; parent = parent.parentElement) {
    const style = getComputedStyle(parent)
    if (style.overflowX !== 'visible' || style.overflowY !== 'visible')
      surfaces.push(parent)
  }
  return surfaces
}

function clippingBounds(surfaces: HTMLElement[]) {
  let start = 0
  let end = document.documentElement.clientWidth
  let top = 0
  let bottom = document.documentElement.clientHeight
  for (const surface of surfaces) {
    const bounds = surface.getBoundingClientRect()
    const style = getComputedStyle(surface)
    if (style.overflowX !== 'visible') {
      start = Math.max(start, bounds.left + surface.clientLeft)
      end = Math.min(end, bounds.left + surface.clientLeft + surface.clientWidth)
    }
    if (style.overflowY !== 'visible') {
      top = Math.max(top, bounds.top + surface.clientTop)
      bottom = Math.min(bottom, bounds.top + surface.clientTop + surface.clientHeight)
    }
  }
  return { start, end, top, bottom }
}

/**
 * Keep the labelled action above its link without taking sentence width.
 * Clamp to clipping surfaces and flip below when pinned chrome leaves no room.
 */
export function useReferenceChipPlacement(enabled: boolean) {
  const referenceRef = useRef<HTMLSpanElement>(null)
  const chipRef = useRef<HTMLButtonElement>(null)
  const [position, setPosition] = useState<{ x: number, y: number | null, maxWidth: number | null, side: 'top' | 'bottom' }>({ x: 0, y: null, maxWidth: null, side: 'top' })

  useLayoutEffect(() => {
    const reference = referenceRef.current
    const chip = chipRef.current
    if (!enabled || !reference || !chip)
      return
    const surfaces = clippingSurfaces(reference)
    const measure = () => {
      const { start, end, top, bottom } = clippingBounds(surfaces)
      const bounds = reference.getBoundingClientRect()
      const gap = Number.parseFloat(getComputedStyle(chip).columnGap) || 0
      const width = chip.offsetWidth
      const height = chip.offsetHeight
      const rtl = getComputedStyle(reference).direction === 'rtl'
      const base = rtl ? bounds.right - width : bounds.left
      const visible = bounds.right > start && bounds.left < end && bounds.bottom > top && bounds.top < bottom
      const side = visible && bounds.top - height - gap < top ? 'bottom' : 'top'
      const targetTop = side === 'bottom' ? bounds.bottom + gap : bounds.top - height - gap
      const offset = visible ? Math.min(Math.max(base, start), Math.max(start, end - width)) - base : 0
      const next = {
        x: rtl ? -offset : offset,
        y: (visible ? Math.min(Math.max(targetTop, top), Math.max(top, bottom - height)) : targetTop) - bounds.top,
        maxWidth: Math.max(0, end - start),
        side,
      } as const
      setPosition(prev => prev.x === next.x && prev.y === next.y && prev.maxWidth === next.maxWidth && prev.side === next.side ? prev : next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    for (const element of [reference, chip, ...surfaces])
      observer.observe(element)
    for (const surface of surfaces)
      surface.addEventListener('scroll', measure, { passive: true })
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, { passive: true })
    return () => {
      observer.disconnect()
      for (const surface of surfaces)
        surface.removeEventListener('scroll', measure)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure)
    }
  }, [enabled])

  return { referenceRef, chipRef, position }
}
