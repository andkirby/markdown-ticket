import type { RefObject } from 'react'
import type { ReaderShortcut } from './readerDocumentShortcuts'
import { useEffect, useRef, useState } from 'react'
import { useReaderNavigator } from './readerNavigatorContext'

/** One transient collection in the existing pane navigator, no new history. */
export function useReaderPinCollection(pane: 'main' | 'reference', source: string, shortcuts: ReaderShortcut[], rootRef: RefObject<HTMLElement>) {
  const { open, setOpen } = useReaderNavigator(pane)
  const [key, setKey] = useState<string | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const restoreFallbackRef = useRef(false)
  const collection = shortcuts.find(item => item.relativePath === key)
  useEffect(() => {
    setKey(null)
  }, [source])
  useEffect(() => {
    if (key && !collection) {
      restoreFallbackRef.current = open
      setOpen(false)
      setKey(null)
    }
  }, [key, collection, open, setOpen])
  useEffect(() => {
    if (open || !restoreFallbackRef.current)
      return
    restoreFallbackRef.current = false
    const frame = requestAnimationFrame(() => {
      const root = rootRef.current
      const target = root?.querySelector<HTMLButtonElement>('.ticket-doc-picker__trigger') ?? root
      target?.focus()
    })
    return () => cancelAnimationFrame(frame)
  }, [open, rootRef])
  return {
    collection,
    open,
    triggerRef,
    show(item: ReaderShortcut, target: HTMLElement | null) {
      triggerRef.current = target
      setKey(item.relativePath)
      setOpen(true)
    },
    showAll() {
      setKey(null)
      triggerRef.current = null
    },
  }
}
