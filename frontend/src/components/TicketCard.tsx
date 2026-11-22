import type { CRStatus } from '@mdt/shared/models/Types'
import type { Ticket } from '../types'
import * as React from 'react'
import { VALID_STATUSES } from '../utils/ticketStatus'
import { formatDataAttr } from './Badge/utils'
import { RelativeTimestamp } from './shared/RelativeTimestamp'
import TicketAttributeTags from './TicketAttributeTags'
import { TicketCode } from './TicketCode'

type TicketCardProps = {
  ticket: Ticket
  onMove?: (newStatus: string) => void // Used by DraggableTicketCard wrapper
  onClick?: () => void // Used for testing
  onDragStart?: (e: React.DragEvent) => void // Used for testing
  canEdit?: boolean
  showBadges?: boolean
} & ({ preview?: false, onEdit: () => void } | { preview: true, onEdit?: never })

/**
 * @testid ticket-card — Ticket card container
 * @testid ticket-{code} — Ticket card by code (e.g., ticket-MDT-001)
 */
const TicketCard: React.FC<TicketCardProps> = ({ ticket, onMove: _onMove, onClick: _onClick, onDragStart: _onDragStart, onEdit, showBadges = true, preview = false }) => {
  const hasInvalidStatus = !VALID_STATUSES.includes(ticket.status as CRStatus)

  return (
    <div
      className={`group ticket-card ${
        hasInvalidStatus ? 'ticket-card--invalid' : ''
      }`}
      onClick={preview ? undefined : onEdit}
      data-testid={preview ? undefined : `ticket-card ticket-${ticket.code}`}
      data-preview={preview || undefined}
      data-ticket-key={ticket.code}
      data-priority={ticket.priority ? formatDataAttr(ticket.priority) : undefined}
      data-invalid={hasInvalidStatus ? 'true' : undefined}
      title={hasInvalidStatus ? `Invalid status: "${ticket.status}"` : undefined}
    >
      {/* Row 1: code (left) + timestamp (right) */}
      <div className="ticket-card__row">
        <span className="ticket-card__code">
          <TicketCode code={ticket.code} ticket={ticket} />
        </span>
        <RelativeTimestamp createdAt={ticket.dateCreated} updatedAt={ticket.lastModified} className="ticket-card__time" fixed={preview} />
      </div>

      {/* Row 2: title */}
      <h4 className="ticket-card__title">{ticket.title}</h4>

      {showBadges && (
        <div className="ticket-card__row--top">
          <div className="ticket-card__body">
            <TicketAttributeTags ticket={ticket} isInvalidStatus={hasInvalidStatus} preview={preview} />
          </div>
        </div>
      )}

    </div>
  )
}

export default TicketCard
export { TicketCard }
