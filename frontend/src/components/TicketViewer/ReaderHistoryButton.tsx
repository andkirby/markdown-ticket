import type * as React from 'react'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '../ui/context-menu'
import { humanizePaneTitle } from './sidePaneDocs'

interface HistoryNavButtonProps {
  direction: 'back' | 'forward'
  hist: string[]
  hi: number
  titles: Record<string, string>
  disabled: boolean
  onClick: () => void
  /** Menu jump with the caller's scroll capture; the stack is kept intact */
  onJumpEntry: (index: number) => void
}

/**
 * One history control in the floating chip. Right-click opens the stack menu
 * for that direction (back = past entries nearest first, forward = future
 * entries in order); rows follow the documents nav-tree format — title over
 * mono file path. Left-click stays a single step.
 */
export const ReaderHistoryButton: React.FC<HistoryNavButtonProps> = ({
  direction,
  hist,
  hi,
  titles,
  disabled,
  onClick,
  onJumpEntry,
}) => {
  const past = direction === 'back'
  const indices = past
    ? Array.from({ length: hi }, (_, k) => hi - 1 - k)
    : Array.from({ length: hist.length - 1 - hi }, (_, k) => hi + 1 + k)
  const testid = past ? 'ticket-side-pane-back' : 'ticket-side-pane-forward'
  const button = (
    <button
      type="button"
      className="reader-pane-toolbar__button"
      data-testid={testid}
      aria-label={past ? 'Back' : 'Forward'}
      title={indices.length > 0 ? `${past ? 'Back' : 'Forward'} — right-click for history` : past ? 'Back' : 'Forward'}
      disabled={disabled}
      onClick={onClick}
    >
      <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d={past ? 'M15 18l-6-6 6-6' : 'M9 6l6 6-6 6'} />
      </svg>
    </button>
  )
  if (indices.length === 0)
    return button
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        {button}
      </ContextMenuTrigger>
      <ContextMenuContent
        data-testid="ticket-side-pane-menu"
        // The menu's Escape closes the menu ONLY: stop the key from reaching
        // the document-level Esc chain (which would tuck the pane too).
        onEscapeKeyDown={event => event.stopPropagation()}
      >
        {indices.map(index => (
          <ContextMenuItem
            key={hist[index]}
            className="ticket-side-pane__menu-item"
            data-testid="ticket-side-pane-menu-item"
            onSelect={() => onJumpEntry(index)}
          >
            <span className="ticket-side-pane__menu-title">{titles[hist[index]] ?? humanizePaneTitle(hist[index])}</span>
            <span className="ticket-side-pane__menu-path">{hist[index]}</span>
          </ContextMenuItem>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  )
}
