import type { CSSProperties, RefObject } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { clearStoredSplitPercent, getStoredSplitPercent, storeSplitPercent } from '../../config/sidePaneLayout'
import { SPLIT_COLUMN_MIN_WIDTH, SPLIT_DIVIDER_WIDTH } from './splitLayout'

/** Frame presentation only; main/reference histories and scroll owners stay outside. */
export function useReaderFrame(paneVisible: boolean, ticketColumnRef: RefObject<HTMLDivElement>, readScroll: () => number, restoreCurrent: (top: number) => void) {
  const splitBodyRef = useRef<HTMLDivElement | null>(null)
  const [readerBody, setReaderBody] = useState<HTMLDivElement | null>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const attachReaderBody = useCallback((body: HTMLDivElement | null) => {
    splitBodyRef.current = body
    setReaderBody(body)
  }, [])
  const toggleFullscreen = useCallback(() => {
    restoreCurrent(readScroll())
    setFullscreen(prev => !prev)
  }, [readScroll, restoreCurrent])
  const [splitTicketPercent, setSplitTicketPercent] = useState<number | null>(null)
  const splitPercentRef = useRef<number | null>(null)
  const measureSplitColumn = useCallback(
    () => ticketColumnRef.current?.getBoundingClientRect().width ?? 0,
    [ticketColumnRef],
  )
  const measureSplitBody = useCallback(() => splitBodyRef.current?.clientWidth ?? 0, [])
  const applySplitPercent = useCallback((percent: number | null) => {
    splitPercentRef.current = percent
    setSplitTicketPercent(percent)
  }, [])
  const handleSplitResize = useCallback((widthPx: number) => {
    const bodyWidth = splitBodyRef.current?.clientWidth ?? 0
    if (bodyWidth > 0)
      applySplitPercent(Math.round((widthPx / bodyWidth) * 100000) / 1000)
  }, [applySplitPercent])
  const commitSplitPercent = useCallback(() => {
    const percent = splitPercentRef.current
    if (percent != null)
      storeSplitPercent(percent)
  }, [])
  const resetSplitPercent = useCallback(() => {
    applySplitPercent(null)
    clearStoredSplitPercent()
  }, [applySplitPercent])
  const modalSplitStyle = useMemo(() => ({
    '--reader-column-min': `${SPLIT_COLUMN_MIN_WIDTH}px`,
    '--reader-divider-width': `${SPLIT_DIVIDER_WIDTH}px`,
    ...(splitTicketPercent != null ? { '--ticket-col-width': `${splitTicketPercent}%` } : {}),
  } as CSSProperties), [splitTicketPercent])

  useEffect(() => {
    if (!paneVisible || splitTicketPercent != null)
      return
    const stored = getStoredSplitPercent()
    if (stored != null)
      applySplitPercent(stored)
  }, [paneVisible, splitTicketPercent, applySplitPercent])

  return { readerBody, attachReaderBody, fullscreen, toggleFullscreen, modalSplitStyle, measureSplitColumn, measureSplitBody, handleSplitResize, commitSplitPercent, resetSplitPercent }
}
