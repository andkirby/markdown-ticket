import type { CSSProperties, ReactNode } from 'react'
import type { LinkProps } from 'react-router-dom'
import { ArrowLeftToLine, ArrowRightToLine } from 'lucide-react'
import { Link } from 'react-router-dom'
import { cn } from '../../lib/utils'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '../ui/context-menu'
import { useReferenceChipPlacement } from './useReferenceChipPlacement'

interface ReferenceLinkProps extends LinkProps {
  children: ReactNode
  ticketKey?: string
  referenceLabel?: string
  sourcePath?: string
  onOpenBeside?: () => void
  pane?: 'main' | 'reference'
}

/**
 * Native navigation plus a separate viewer-scoped opposite-pane action.
 * @testid ticket-reference-beside — open this referenced ticket in the opposite pane
 * @testid document-reference-beside — open this repository document in the opposite pane
 */
export function ReferenceLink({ children, ticketKey, referenceLabel, sourcePath, onOpenBeside, pane = 'main', ...props }: ReferenceLinkProps) {
  const { referenceRef, chipRef, position } = useReferenceChipPlacement(Boolean(onOpenBeside))
  const TransferIcon = pane === 'reference' ? ArrowLeftToLine : ArrowRightToLine
  const link = <Link {...props}>{children}</Link>
  if (!onOpenBeside)
    return link
  const label = referenceLabel ?? (ticketKey ? `Open ${ticketKey} beside` : 'Open beside')
  const actionStyle = {
    '--reference-action-x': `${position.x}px`,
    '--reference-action-y': position.y == null ? undefined : `${position.y}px`,
    '--reference-action-max-width': position.maxWidth == null ? undefined : `${position.maxWidth}px`,
  } as CSSProperties
  return (
    <span className={cn('reader-reference', ticketKey && 'ticket-reference')} ref={referenceRef} data-action-side={position.side} style={actionStyle}>
      <ContextMenu>
        <ContextMenuTrigger asChild>{link}</ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onSelect={onOpenBeside}>
            <TransferIcon className="smart-link__icon" aria-hidden="true" />
            {label}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      <button
        ref={chipRef}
        type="button"
        className="reader-reference__beside"
        data-testid={ticketKey ? 'ticket-reference-beside' : 'document-reference-beside'}
        data-ticket-key={ticketKey}
        data-document-path={sourcePath}
        title={label}
        aria-label={label}
        onClick={(event) => {
          event.stopPropagation()
          onOpenBeside()
        }}
      >
        {pane === 'reference' && <TransferIcon aria-hidden="true" />}
        <span className="reader-reference__beside-label">Open beside</span>
        {pane === 'main' && <TransferIcon aria-hidden="true" />}
      </button>
    </span>
  )
}
