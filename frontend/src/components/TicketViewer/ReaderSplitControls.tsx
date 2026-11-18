import type * as React from 'react'
import { useRef } from 'react'
import { clampTicketColumnWidth } from './splitLayout'

interface SidePanePillProps {
  title: string
  onReveal: () => void
}

export const SidePanePill: React.FC<SidePanePillProps> = ({ title, onReveal }) => (
  <button
    type="button"
    className="ticket-side-pane__pill"
    data-testid="ticket-side-pane-pill"
    aria-label={`Show ${title} side pane`}
    onClick={onReveal}
  >
    <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M14 2v6h6" />
    </svg>
    <span className="ticket-side-pane__pill-label">Reading</span>
    <span className="ticket-side-pane__pill-title">{title}</span>
    <span className="ticket-side-pane__pill-show">Show&nbsp;›</span>
  </button>
)

interface SplitDividerProps {
  /** Measured ticket-column width, read at drag/keyboard start */
  measureColumn: () => number
  /** Split body (row) width, for clamping */
  measureBody: () => number
  onResize: (widthPx: number) => void
  /** Persistence commit point: drag end and each arrow nudge */
  onCommit: () => void
  onReset: () => void
}

/**
 * The draggable wall between the ticket column and the pane. Pointer drag,
 * ArrowLeft/ArrowRight (±32px), double-click resets to the CSS default.
 * The host persists the wall position at commit points (config/sidePaneLayout).
 */
export const SplitDivider: React.FC<SplitDividerProps> = ({ measureColumn, measureBody, onResize, onCommit, onReset }) => {
  const dragRef = useRef<{ pointerId: number, startX: number, startWidth: number } | null>(null)

  const beginDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0)
      return
    const startWidth = measureColumn()
    if (!startWidth)
      return
    dragRef.current = { pointerId: event.pointerId, startX: event.clientX, startWidth }
    event.currentTarget.setPointerCapture(event.pointerId)
    event.currentTarget.classList.add('is-dragging')
    document.body.classList.add('ticket-side-pane--resizing')
  }

  const moveDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId)
      return
    onResize(clampTicketColumnWidth(drag.startWidth + event.clientX - drag.startX, measureBody()))
  }

  const endDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current)
      return
    dragRef.current = null
    event.currentTarget.classList.remove('is-dragging')
    document.body.classList.remove('ticket-side-pane--resizing')
    onCommit()
  }

  const nudge = (delta: number) => () => {
    onResize(clampTicketColumnWidth(measureColumn() + delta, measureBody()))
    onCommit()
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize ticket and document columns"
      tabIndex={0}
      className="ticket-side-pane__divider"
      data-testid="ticket-side-pane-divider"
      title="Drag to resize · double-click to reset"
      onPointerDown={beginDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onDoubleClick={onReset}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') {
          event.preventDefault()
          nudge(-32)()
        }
        else if (event.key === 'ArrowRight') {
          event.preventDefault()
          nudge(32)()
        }
      }}
    />
  )
}
