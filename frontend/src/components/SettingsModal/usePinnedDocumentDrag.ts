import type { DragEvent } from 'react'
import type { DraftRow } from './PinnedDocumentsEditor'
import { useState } from 'react'

const DRAG_TYPE = 'application/x-mdt-reader-pin'

/** Native preview transaction; only a successful drop stages an editor move. */
export function usePinnedDocumentDrag(rows: DraftRow[], onMove: (id: number, target: number) => void) {
  const [drag, setDrag] = useState<{ id: number, target: number } | null>(null)
  const ordered = [...rows]
  if (drag) {
    const from = ordered.findIndex(row => row.id === drag.id)
    if (from >= 0)
      ordered.splice(drag.target, 0, ...ordered.splice(from, 1))
  }

  function start(id: number, event: DragEvent<HTMLButtonElement>) {
    const row = event.currentTarget.closest('li')
    if (!row)
      return
    event.dataTransfer.setData(DRAG_TYPE, String(id))
    // Keep the native transaction compatible with the board's HTML5 backend.
    event.dataTransfer.setData('text/plain', String(id))
    event.dataTransfer.effectAllowed = 'move'
    const bounds = row.getBoundingClientRect()
    event.dataTransfer.setDragImage?.(row, event.clientX - bounds.left, event.clientY - bounds.top)
    setDrag({ id, target: rows.findIndex(item => item.id === id) })
  }

  function enter(event: DragEvent<HTMLLIElement>) {
    if (!drag || !event.dataTransfer.types.includes(DRAG_TYPE))
      return false
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    return true
  }

  function over(id: number, event: DragEvent<HTMLLIElement>) {
    if (!enter(event) || !drag)
      return
    const target = ordered.findIndex(row => row.id === id)
    if (target < 0 || target === drag.target)
      return
    const bounds = event.currentTarget.getBoundingClientRect()
    const midpoint = bounds.top + bounds.height / 2
    // Native DragEvent coordinates are integer CSS pixels; admit the pixel
    // containing a half-pixel midpoint (for example 275 at midpoint 275.5).
    if ((target > drag.target && event.clientY < Math.floor(midpoint)) || (target < drag.target && event.clientY > Math.ceil(midpoint)))
      return
    setDrag({ id: drag.id, target })
  }

  function drop(event: DragEvent<HTMLLIElement>) {
    if (!drag || !event.dataTransfer.types.includes(DRAG_TYPE))
      return
    event.preventDefault()
    onMove(drag.id, drag.target)
    setDrag(null)
  }

  return { rows: ordered, activeId: drag?.id, start, enter, over, drop, cancel: () => setDrag(null) }
}
