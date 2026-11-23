import type { RefObject } from 'react'
import type { ReaderShortcut, ShortcutWidths } from './readerDocumentShortcuts'
import { useLayoutEffect, useState } from 'react'
import { fitReaderShortcuts, selectedReaderShortcut } from './readerDocumentShortcuts'

/** Measure the actual slot and typography after reserving the labelled navigator. */
export function useReaderShortcutLayout(shortcuts: ReaderShortcut[], selectedPath: string | null, railRef: RefObject<HTMLElement>, measureRef: RefObject<HTMLElement>, treeKnown: boolean) {
  const [layout, setLayout] = useState(() => ({ visible: [selectedReaderShortcut(shortcuts, selectedPath)], compact: true }))
  useLayoutEffect(() => {
    const rail = railRef.current
    const measurements = measureRef.current
    if (!treeKnown || !rail || !measurements)
      return
    const measure = () => {
      const gap = Number.parseFloat(getComputedStyle(rail).columnGap) || 0
      const widths = new Map<string, ShortcutWidths>()
      measurements.querySelectorAll<HTMLElement>('[data-measure-path]').forEach((node) => {
        const path = node.dataset.measurePath!
        const value = widths.get(path) ?? { expanded: 0, compact: 0 }
        value[node.dataset.mode === 'compact' ? 'compact' : 'expanded'] = node.getBoundingClientRect().width
        widths.set(path, value)
      })
      const next = fitReaderShortcuts(shortcuts, selectedPath, rail.clientWidth, widths, gap)
      setLayout(previous => previous.compact === next.compact && previous.visible.length === next.visible.length
        && previous.visible.every((item, index) => item === next.visible[index])
        ? previous
        : next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(rail)
    return () => observer.disconnect()
  }, [shortcuts, selectedPath, railRef, measureRef, treeKnown])
  return layout
}
