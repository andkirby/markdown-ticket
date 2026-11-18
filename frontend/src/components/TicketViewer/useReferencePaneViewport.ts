import { useCallback, useEffect, useRef } from 'react'
import { useReferenceFragmentNavigation } from './useReferenceFragmentNavigation'

interface ReferenceViewportOptions {
  projectId: string
  currentPath: string | null
  displayedProjectId?: string
  displayedPath?: string
  visible: boolean
  scrolls: Record<string, number>
  getScrolls?: () => Record<string, number>
  onLiveScroll?: (path: string, top: number) => void
}

/** Reference timing stays independent of main's apply-and-hold restoration. */
export function useReferencePaneViewport({ projectId, currentPath, displayedProjectId, displayedPath, visible, scrolls, getScrolls, onLiveScroll }: ReferenceViewportOptions) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const getOutlineScroll = useCallback(() => scrollRef.current, [])
  const handleFragmentClick = useReferenceFragmentNavigation(`${projectId}:${displayedPath}`, visible)
  useEffect(() => {
    if (!visible || !currentPath || displayedProjectId !== projectId || displayedPath !== currentPath)
      return
    const frame = requestAnimationFrame(() => {
      const el = scrollRef.current
      if (el)
        el.scrollTop = getScrolls?.()[currentPath] ?? scrolls[currentPath] ?? 0
    })
    return () => cancelAnimationFrame(frame)
  }, [visible, currentPath, displayedProjectId, displayedPath, projectId, scrolls, getScrolls])

  const handleLiveScroll = useCallback(() => {
    const el = scrollRef.current
    if (el && currentPath)
      onLiveScroll?.(currentPath, el.scrollTop)
  }, [currentPath, onLiveScroll])
  useEffect(() => {
    if (visible)
      headerRef.current?.focus()
  }, [visible])
  return { scrollRef, headerRef, getOutlineScroll, handleFragmentClick, handleLiveScroll }
}
