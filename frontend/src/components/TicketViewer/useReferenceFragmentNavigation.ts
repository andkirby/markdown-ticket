import type { MouseEvent } from 'react'
import { useCallback, useEffect, useRef } from 'react'

/** Reference fragments belong to the displayed source, never the main URL. */
export function useReferenceFragmentNavigation(sourceKey: string, enabled: boolean) {
  const frameRef = useRef(0)
  useEffect(() => () => cancelAnimationFrame(frameRef.current), [sourceKey, enabled])

  return useCallback((event: MouseEvent<HTMLDivElement>) => {
    if (!enabled || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey)
      return
    const root = event.currentTarget
    const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null
    const href = anchor?.getAttribute('href')
    if (!anchor || !root.contains(anchor) || !href?.startsWith('#') || anchor.hasAttribute('download'))
      return
    const target = anchor.getAttribute('target')
    if (target && target !== '_self')
      return

    // Even an unknown fragment must not fall through to an identically named
    // target in main. Retain href for native copying and modified activation.
    event.preventDefault()
    let id = href.slice(1)
    try {
      id = decodeURIComponent(id)
    }
    catch {
      // A malformed escape may still be a literal renderer-assigned ID.
    }
    const heading = Array.from(root.querySelectorAll<HTMLElement>('[id]')).find(element => element.id === id)
    if (id && !heading)
      return
    cancelAnimationFrame(frameRef.current)
    // Let focus scrolling and the reader's capture-phase scroll snapshots
    // finish before applying this explicit source-local navigation.
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = requestAnimationFrame(() => {
        if (!root.isConnected || (heading && !root.contains(heading)))
          return
        const inset = Number.parseFloat(getComputedStyle(root).scrollPaddingBlockStart) || 0
        const top = heading ? root.scrollTop + heading.getBoundingClientRect().top - root.getBoundingClientRect().top - inset : 0
        root.scrollTo({ top: Math.max(0, top), behavior: 'instant' })
      })
    })
  }, [enabled])
}
