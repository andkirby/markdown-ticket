import { useCallback, useEffect, useLayoutEffect, useState } from 'react'
import { SPLIT_MIN_BODY_WIDTH } from './splitLayout'

/**
 * Measure the reader surface rather than assuming browser width equals
 * available comparison space. Only presentation changes; sessions stay put.
 */
export function useReaderPaneLayout(body: HTMLDivElement | null, open: boolean, referenceOpen: boolean, mainLocation: string) {
  const [compact, setCompact] = useState(false)
  const [activePane, setActivePane] = useState<'main' | 'reference'>('main')
  useLayoutEffect(() => {
    if (!open || !referenceOpen || !body)
      return
    const measure = () => {
      if (body.isConnected && body.clientWidth > 0)
        setCompact(body.clientWidth < SPLIT_MIN_BODY_WIDTH)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(body)
    return () => observer.disconnect()
  }, [body, open, referenceOpen])
  useEffect(() => {
    setActivePane('main')
  }, [mainLocation])
  useEffect(() => {
    setActivePane(referenceOpen ? 'reference' : 'main')
  }, [referenceOpen])
  const activateMain = useCallback(() => setActivePane('main'), [])
  const activateReference = useCallback(() => setActivePane('reference'), [])
  return { compact, activePane, activateMain, activateReference }
}
