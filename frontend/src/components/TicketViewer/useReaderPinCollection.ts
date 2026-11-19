import type { RefObject } from 'react'
import type { ReaderShortcut } from './readerDocumentShortcuts'
import { useContext, useEffect, useRef, useState } from 'react'
import { ReaderNavigatorContext } from './readerNavigatorContext'

/** The full navigator scopes its own list without opening a second floating layer. */
export function useReaderNavigatorCollection(shortcuts: ReaderShortcut[], open: boolean, close: () => void) {
  const [collectionKey, setCollectionKey] = useState<string | null>(null)
  const collection = shortcuts.find(item => item.relativePath === collectionKey)
  useEffect(() => {
    if (collectionKey && !collection) {
      setCollectionKey(null)
      if (open)
        close()
    }
  }, [collectionKey, collection, open, close])
  return { collection, setCollectionKey }
}

/** A local non-modal family menu; only All documents locks the reader. */
export function useReaderPinCollection(source: string, shortcuts: ReaderShortcut[], rootRef: RefObject<HTMLElement>) {
  const navigator = useContext(ReaderNavigatorContext)
  const [open, setOpen] = useState(false)
  const [key, setKey] = useState<string | null>(null)
  const triggerRef = useRef<HTMLElement | null>(null)
  const restoreFocusRef = useRef(true)
  const collection = shortcuts.find(item => item.relativePath === key)
  useEffect(() => {
    restoreFocusRef.current = false
    setOpen(false)
    setKey(null)
  }, [source])
  useEffect(() => {
    if (navigator?.activePane) {
      restoreFocusRef.current = false
      setOpen(false)
    }
  }, [navigator?.activePane])
  useEffect(() => {
    if (key && !collection)
      setOpen(false)
  }, [key, collection])
  return {
    collection,
    open: open && Boolean(collection),
    setOpen,
    triggerRef,
    restoreFocusRef,
    restoreFocus() {
      if (!restoreFocusRef.current)
        return
      const root = rootRef.current
      const target = triggerRef.current?.isConnected ? triggerRef.current : root?.querySelector<HTMLButtonElement>('.ticket-doc-picker__trigger') ?? root
      target?.focus({ preventScroll: true })
    },
    show(item: ReaderShortcut, target: HTMLElement | null) {
      restoreFocusRef.current = true
      triggerRef.current = target
      setKey(item.relativePath)
      setOpen(previous => item.relativePath !== key || !previous)
    },
  }
}
