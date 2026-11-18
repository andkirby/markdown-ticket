import type { MainPaneLocation } from './useMainPaneHistory'
import { useCallback, useEffect, useRef, useState } from 'react'
import { readerTargetKey } from './readerTargets'

interface MainPaneViewportOptions {
  active: boolean
  target: MainPaneLocation | null
  contentReady: boolean
  paneVisible: boolean
  fullscreen: boolean
}

interface RestoreRequest {
  top: number
  targetKey: string
  originKey: string
  projectCode: string
}

/** Source-qualified main scroller and its apply-and-hold frame lifetime. */
export function useMainPaneViewport(target: MainPaneLocation | null) {
  const columnRef = useRef<HTMLDivElement>(null)
  const lastScrollRef = useRef(0)
  const pendingRef = useRef<RestoreRequest | null>(null)
  const generationRef = useRef(0)
  const [version, setVersion] = useState(0)
  const targetRef = useRef(target)
  targetRef.current = target
  const targetKey = readerTargetKey(target)

  const getContainer = useCallback(() => columnRef.current?.querySelector<HTMLElement>('[data-testid="subdoc-content"]') ?? null, [])
  const readScroll = useCallback(() => getContainer()?.scrollTop ?? 0, [getContainer])
  const readCapturedScroll = useCallback(() => lastScrollRef.current, [])
  const capture = useCallback(() => {
    lastScrollRef.current = readScroll()
  }, [readScroll])
  const restore = useCallback((top: number, destination: MainPaneLocation) => {
    pendingRef.current = { top, targetKey: readerTargetKey(destination), originKey: readerTargetKey(targetRef.current), projectCode: destination.projectCode }
    lastScrollRef.current = top
    generationRef.current += 1
    setVersion(generationRef.current)
  }, [])

  return { columnRef, getContainer, readScroll, readCapturedScroll, capture, restore, pendingRef, generationRef, version, targetKey }
}

/** Runs after the existing content owner; URL visits can commit before readiness. */
export function useMainPaneRestoration(viewport: ReturnType<typeof useMainPaneViewport>, { active, target, contentReady, paneVisible, fullscreen }: MainPaneViewportOptions) {
  const { pendingRef, generationRef, version, targetKey, getContainer } = viewport
  useEffect(() => {
    const pending = pendingRef.current
    if (!active || (pending && target && target.projectCode !== pending.projectCode)) {
      pendingRef.current = null
      generationRef.current += 1
      return
    }
    if (!pending)
      return
    if (targetKey !== pending.targetKey) {
      if (targetKey !== pending.originKey) {
        pendingRef.current = null
        generationRef.current += 1
      }
      return
    }
    if (!contentReady)
      return
    const generation = generationRef.current
    let attempts = 0
    let heldFrames = 0
    let frame = 0
    const apply = () => {
      if (generation !== generationRef.current)
        return
      const el = getContainer()
      if (!el) {
        frame = requestAnimationFrame(apply)
        return
      }
      if (el.scrollHeight <= pending.top + 10 && attempts < 300) {
        attempts += 1
        frame = requestAnimationFrame(apply)
        return
      }
      if (el.scrollTop !== pending.top) {
        el.scrollTop = pending.top
        heldFrames = 0
      }
      else {
        heldFrames += 1
      }
      if (heldFrames < 5)
        frame = requestAnimationFrame(apply)
      else
        pendingRef.current = null
    }
    frame = requestAnimationFrame(apply)
    return () => {
      cancelAnimationFrame(frame)
      generationRef.current += 1
    }
  }, [active, targetKey, target?.projectCode, contentReady, paneVisible, fullscreen, version, getContainer, generationRef, pendingRef, target])
}
