import type { TicketCardBadgeId } from '../config/ticketCardBadges'
import type { Ticket } from '../types'
import { useEffect, useState } from 'react'
import {
  getVisibleTicketCardBadges,
  TICKET_CARD_BADGES_CHANGED_EVENT,
  TicketCardBadge,
} from '../config/ticketCardBadges'
import {
  ContextBadge,
  RelationshipBadge,
  StatusBadge,
  TypeBadge,
} from './Badge'
import { ExternalReferenceBadges } from './Badge/ExternalReferenceBadges'
import { PriorityBadge } from './Badge/PriorityBadge'

interface TicketAttributeTagsProps {
  ticket: Ticket
  className?: string
  isInvalidStatus?: boolean // Status is invalid - highlight badge
  /**
   * MDT-247: drop the STATUS tag from the row — the desktop list renders the
   * StatusBadge in its own column, so the Attributes cell must not repeat it
   * (one badge per row). Board/swimlane cards and the mobile list keep the
   * default (the lead status tag IS the mobile status column).
   */
  excludeStatus?: boolean
  preview?: boolean
}

const TicketAttributeTags: React.FC<TicketAttributeTagsProps> = ({
  ticket,
  className = '',
  isInvalidStatus = false,
  excludeStatus = false,
  preview = false,
}) => {
  const [visibleBadgeIds, setVisibleBadgeIds] = useState(
    getVisibleTicketCardBadges,
  )

  useEffect(() => {
    const handleBadgePreferenceChange = (event: Event) => {
      const badgeIds = (
        event as CustomEvent<{ badgeIds?: TicketCardBadgeId[] }>
      ).detail?.badgeIds
      setVisibleBadgeIds(badgeIds ?? getVisibleTicketCardBadges())
    }

    window.addEventListener(
      TICKET_CARD_BADGES_CHANGED_EVENT,
      handleBadgePreferenceChange,
    )
    return () =>
      window.removeEventListener(
        TICKET_CARD_BADGES_CHANGED_EVENT,
        handleBadgePreferenceChange,
      )
  }, [])

  const isVisible = (badgeId: TicketCardBadgeId) =>
    visibleBadgeIds.includes(badgeId)
  const relationshipPresentation = {
    interactive: !preview,
    projectCode: preview ? ticket.code.replace(/-\d+$/u, '') : undefined,
  }

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {isVisible(TicketCardBadge.STATUS) && !excludeStatus && (
        <StatusBadge status={ticket.status} isInvalid={isInvalidStatus} />
      )}
      {isVisible(TicketCardBadge.PRIORITY) && ticket.priority && (
        <PriorityBadge priority={ticket.priority} />
      )}
      {isVisible(TicketCardBadge.TYPE) && (
        <TypeBadge type={ticket.type || 'Unknown'} />
      )}
      {isVisible(TicketCardBadge.PHASE) && ticket.phaseEpic && (
        <ContextBadge variant="phase" value={ticket.phaseEpic} interactive={!preview} />
      )}
      {isVisible(TicketCardBadge.RELATED)
        && ticket.relatedTickets
        && ticket.relatedTickets.length > 0 && (
        <RelationshipBadge
          variant="related"
          links={ticket.relatedTickets}
          displayMode="compact"
          {...relationshipPresentation}
        />
      )}
      {isVisible(TicketCardBadge.DEPENDS)
        && ticket.dependsOn
        && ticket.dependsOn.length > 0 && (
        <RelationshipBadge
          variant="depends"
          links={ticket.dependsOn}
          displayMode="compact"
          {...relationshipPresentation}
        />
      )}
      {isVisible(TicketCardBadge.BLOCKS)
        && ticket.blocks
        && ticket.blocks.length > 0 && (
        <RelationshipBadge
          variant="blocks"
          links={ticket.blocks}
          displayMode="compact"
          {...relationshipPresentation}
        />
      )}
      {isVisible(TicketCardBadge.EXTERNAL_REFS) && (
        <ExternalReferenceBadges refs={ticket.refs} externalRefs={ticket.externalRefs} interactive={!preview} />
      )}
      {isVisible(TicketCardBadge.WORKTREE) && ticket.inWorktree === true && (
        <ContextBadge
          variant="worktree"
          worktreePath={ticket.worktreePath}
          data-testid="worktree-badge"
        />
      )}
    </div>
  )
}

export default TicketAttributeTags
