import type { ReactNode } from 'react'
import type { Ticket } from '../../types'
import { useTicketKeyOptions } from '../../config/ticketKeyConfig'
import { ContextBadge, PriorityBadge, RelationshipBadge, StatusBadge, TypeBadge } from '../Badge'
import { ExternalReferenceBadges } from '../Badge/ExternalReferenceBadges'
import { StatusIcon } from '../Badge/StatusIcon'
import { TicketCode } from '../TicketCode'

interface CompactTicketHeaderProps {
  ticket: Ticket
  className?: string
  /** Viewer actions (Epic board, Trace) — rendered at the header's trailing edge */
  action?: ReactNode
  /** Viewer-level controls appended after `action` (Fullscreen/Restore) */
  viewerAction?: ReactNode
  /** BR-1.16 — badge row visibility behind the details disclosure */
  detailsExpanded: boolean
  onDetailsToggle: () => void
}

function countExternalRefs(ticket: Ticket): number {
  return (ticket.externalRefs?.length ?? 0)
}

/**
 * Shared reader identity header (UAT r12, TASK-12b): one H1 for the main
 * ticket, a details disclosure at the trailing edge (compact status/reference
 * glyphs; hover/focus shows a tooltip, never a dropdown), then the viewer
 * actions. The badge row is the disclosure's target — collapsed by default,
 * remembered device-wide by the host (config/readerPreferences.ts).
 */
export function CompactTicketHeader({
  ticket,
  className = '',
  action,
  viewerAction,
  detailsExpanded,
  onDetailsToggle,
}: CompactTicketHeaderProps) {
  // MDT-244 suppression precedence: when the key line already carries the type
  // glyph, the header omits the type badge (no duplicate type encoding).
  const { typeIconNearKey } = useTicketKeyOptions()
  const externalRefCount = countExternalRefs(ticket)
  return (
    <div className={className} data-testid="ticket-detail-header">
      <div className="modal__section compact-ticket-header__title-section">
        <h1 className="modal__headline compact-ticket-header__headline" data-testid="ticket-title" title={`${ticket.code} • ${ticket.title}`}>
          <TicketCode code={ticket.code} ticket={ticket} />
          <span className="compact-ticket-header__divider">•</span>
          <span className="compact-ticket-header__title">{ticket.title}</span>
        </h1>

        <div className="compact-ticket-header__controls">
          <button
            type="button"
            className={cnDetails(detailsExpanded)}
            data-testid="reader-details-toggle"
            aria-expanded={detailsExpanded}
            aria-controls="reader-details-row"
            title={detailsExpanded ? 'Hide ticket details' : 'Show ticket details'}
            onClick={onDetailsToggle}
          >
            <StatusGlyph ticket={ticket} />
            {externalRefCount > 0 && (
              <span className="compact-ticket-header__ref-count" data-testid="reader-details-ref-count">{externalRefCount}</span>
            )}
            <svg className="compact-ticket-header__chevron" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d={detailsExpanded ? 'M18 15l-6-6-6 6' : 'M6 9l6 6 6-6'} />
            </svg>
          </button>
          {action}
          {viewerAction}
        </div>
      </div>

      {detailsExpanded && (
        <div className="modal__section--sm" id="reader-details-row" data-testid="reader-details-row">
          <div className="compact-ticket-header__badges">
            <StatusBadge status={ticket.status} data-testid="ticket-status" />
            <PriorityBadge priority={ticket.priority} data-testid="ticket-priority" />
            {!typeIconNearKey && <TypeBadge type={ticket.type} data-testid="ticket-type" />}
            {ticket.phaseEpic && (
              <ContextBadge variant="phase" value={ticket.phaseEpic} detail />
            )}
            {ticket.assignee && (
              <ContextBadge variant="assignee" value={ticket.assignee} data-testid="ticket-assignee" />
            )}
            {ticket.inWorktree === true && (
              <ContextBadge variant="worktree" worktreePath={ticket.worktreePath} data-testid="worktree-badge" />
            )}
            {(ticket.relatedTickets?.length || 0) > 0 && (
              <RelationshipBadge variant="related" links={ticket.relatedTickets} />
            )}
            {(ticket.dependsOn?.length || 0) > 0 && (
              <RelationshipBadge variant="depends" links={ticket.dependsOn} />
            )}
            {(ticket.blocks?.length || 0) > 0 && (
              <RelationshipBadge variant="blocks" links={ticket.blocks} />
            )}
            <ExternalReferenceBadges refs={ticket.refs} externalRefs={ticket.externalRefs} />
          </div>
        </div>
      )}
    </div>
  )
}

/** Compact status glyph inside the details control (reflects the main ticket). */
function StatusGlyph({ ticket }: { ticket: Ticket }) {
  return (
    <span className="compact-ticket-header__status-glyph" data-testid="reader-details-status">
      <StatusIcon status={ticket.status} className="compact-ticket-header__status-icon" />
    </span>
  )
}

function cnDetails(expanded: boolean): string {
  return expanded
    ? 'compact-ticket-header__details-toggle is-expanded'
    : 'compact-ticket-header__details-toggle'
}

export default CompactTicketHeader
