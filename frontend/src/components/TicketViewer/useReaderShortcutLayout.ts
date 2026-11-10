import type { RefObject } from 'react'
import type { ReaderShortcut, ShortcutWidths } from './readerDocumentShortcuts'
import { useLayoutEffect, useState } from 'react'
import { fitReaderShortcuts, selectedReaderShortcut } from './readerDocumentShortcuts'

/** Measure the actual slot and typography after reserving the labelled navigator. */
export function useReaderShortcutLayout(shortcuts: ReaderShortcut[], selectedPath: string | null, rootRef: RefObject<HTMLElement>, measureRef: RefObject<HTMLElement>) {
  const [layout, setLayout] = useState(() => ({ visible: [selectedReaderShortcut(shortcuts, selectedPath)], compact: true }))
  useLayoutEffect(() => {
    const root = rootRef.current
    const measurements = measureRef.current
    if (!root || !measurements)
      return
    const measure = () => {
      const navigator = root.querySelector<HTMLElement>('.ticket-doc-picker__trigger')
      const gap = Number.parseFloat(getComputedStyle(root).columnGap) || 0
      const widths = new Map<string, ShortcutWidths>()
      measurements.querySelectorAll<HTMLElement>('[data-measure-path]').forEach((node) => {
        const path = node.dataset.measurePath!
        const value = widths.get(path) ?? { expanded: 0, compact: 0 }
        value[node.dataset.mode === 'compact' ? 'compact' : 'expanded'] = node.getBoundingClientRect().width
        widths.set(path, value)
      })
      const available = root.clientWidth - (navigator?.getBoundingClientRect().width ?? 0) - gap
      const next = fitReaderShortcuts(shortcuts, selectedPath, Math.max(0, available), widths, gap)
      setLayout(previous => previous.compact === next.compact && previous.visible.length === next.visible.length
        && previous.visible.every((item, index) => item === next.visible[index])
        ? previous
        : next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(root)
    const navigator = root.querySelector<HTMLElement>('.ticket-doc-picker__trigger')
    if (navigator)
      observer.observe(navigator)
    return () => observer.disconnect()
  }, [shortcuts, selectedPath, rootRef, measureRef])
  return layout
}
