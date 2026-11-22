/**
 * ProjectSelectorCard Component (MDT-129)
 *
 * Displays a project as a card in the project selector.
 * Shows project code, title, description, and favorite indicator.
 * Used for both active project display (larger) and inactive projects.
 *
 * Behavior Requirements:
 * - BR-1.1: Active project shown as larger card with code and title
 * - BR-1.2: Favorite indicator on active project card
 */

import type { ProjectWithSelectorState } from './types'
import * as React from 'react'
import { cn } from '@/lib/utils'
// eslint-disable-next-line no-restricted-imports
import { Icon } from '../shared/Icon'
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from '../ui/hover-card'
import { getAccentStyle } from './useAccentStyle'

interface ProjectSelectorCardProps {
  /** Project with selector state to display */
  project: ProjectWithSelectorState
  /** Whether this is the currently active project */
  isActive: boolean
  /** Callback when selected. Leave unset for a static preview. */
  onSelect?: (projectKey: string) => void
  /** Whether to show project description (for panel view or active card) */
  showDescription?: boolean
  /** Callback when favorite star is clicked */
  onFavoriteToggle?: (projectKey: string, e: React.MouseEvent) => void
  /** Whether to apply rail width constraints (only for rail active card) */
  useRailWidthConstraints?: boolean
  /** Override test ID prefix (default: "project-selector-card") */
  testIdPrefix?: string
  /** Whether this card is the active-descendant highlight in a composite list (project browser) */
  highlighted?: boolean
  /** Whether accent coloring is enabled */
  accentEnabled?: boolean
  accentStyle?: 'gradient' | 'flat' | 'plate'
  autocolor?: boolean
  hasAccent?: boolean
}

/**
 * ProjectSelectorCard component
 *
 * Displays a project as a clickable card with:
 * - Project code (prominent display)
 * - Project title (full name)
 * - Project description (optional, when showDescription=true or isActive=true)
 * - Favorite indicator (star when favorited, clickable to toggle)
 *
 * @testid project-selector-card — Card container
 * @testid project-selector-card-{code} — Card for specific project (e.g., project-selector-card-MDT)
 * @testid project-browser-card-{code} — Card in browser panel when testIdPrefix="project-browser-card"
 */
const ProjectSelectorCard: React.FC<ProjectSelectorCardProps> = ({
  project,
  isActive,
  onSelect,
  showDescription = false,
  onFavoriteToggle,
  useRailWidthConstraints = false,
  testIdPrefix,
  highlighted = false,
  accentEnabled = true,
  accentStyle = 'gradient',
  autocolor = true,
  hasAccent = false,
}) => {
  // Active cards always show description
  const shouldShowDescription = showDescription || isActive

  const handleCardClick = () => {
    onSelect?.(project.project.code || project.id)
  }

  const handleCardKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ')
      return

    e.preventDefault()
    handleCardClick()
  }

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation() // Prevent card selection
    if (onFavoriteToggle) {
      onFavoriteToggle(project.project.code || project.id, e)
    }
  }

  const handleFavoriteKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    e.stopPropagation()
  }

  const isProjectBrowserCard = testIdPrefix === 'project-browser-card'

  const { style: cardStyle, accentBrightness } = getAccentStyle({
    project,
    accentEnabled,
    accentStyle,
    autocolor,
    hasAccent,
  })

  const cardClasses = cn(
    'project-card',
    onSelect && 'project-lift group',
    useRailWidthConstraints && 'project-card--rail',
  )

  const cardContent = (
    <div
      className={cardClasses}
      onClick={onSelect ? handleCardClick : undefined}
      onKeyDown={onSelect && !isProjectBrowserCard ? handleCardKeyDown : undefined}
      style={cardStyle}
      role={onSelect && (isProjectBrowserCard ? 'option' : 'button')}
      tabIndex={onSelect && (isProjectBrowserCard ? -1 : 0)}
      aria-label={onSelect && `Select project ${project.project.name || project.project.code || project.id}`}
      aria-selected={isProjectBrowserCard ? highlighted : undefined}
      data-testid={`${testIdPrefix ?? 'project-selector-card'}-${project.project.code || project.id}`}
      data-project-key={project.project.code || project.id}
      data-active={isActive ? 'true' : undefined}
      data-selected={isProjectBrowserCard && highlighted ? 'true' : undefined}
      data-accent-enabled={accentEnabled}
      data-accent-style={accentStyle}
      data-autocolor={autocolor}
      {...(hasAccent && { 'data-has-accent': '' })}
      {...(accentBrightness && { 'data-accent-brightness': accentBrightness })}
      data-project-browser-card={isProjectBrowserCard ? 'true' : undefined}
    >
      {/* Favorite indicator - overlay star */}
      {onFavoriteToggle && (
        <button
          className={cn(
            'fav-star-btn fav-star-btn--card',
          )}
          tabIndex={isProjectBrowserCard ? -1 : 0}
          data-favorited={project.favorite ? 'true' : undefined}
          onClick={handleFavoriteClick}
          onKeyDown={handleFavoriteKeyDown}
          title={project.favorite ? 'Click to unfavorite' : 'Click to favorite'}
          aria-label="Toggle favorite"
        >
          <Icon
            name="fav-star"
            className={cn('fav-star fav-star--card', project.favorite && 'active')}
          />
        </button>
      )}

      <div className="project-card__surface" aria-hidden="true">
        <div className="project-card__identity" />
      </div>

      <div className="project-card__content">
        <div className="project-card__code">
          {project.project.code || project.id}
        </div>
        <div className="project-card__text">
          <div className="project-card__title">
            {project.project.name}
          </div>
          {shouldShowDescription && project.project.description && (
            <div className="project-card__desc">
              {project.project.description}
            </div>
          )}
        </div>
      </div>
    </div>
  )

  // Only add hover card if not showing description inline
  if (onSelect && !shouldShowDescription) {
    return (
      <HoverCard>
        <HoverCardTrigger asChild>
          {cardContent}
        </HoverCardTrigger>
        <HoverCardContent className="project-hovercard">
          <div className="project-hovercard__heading">
            <div className="project-hovercard__code">
              {project.project.code || project.id}
            </div>
            <div className="project-hovercard__name">
              {project.project.name}
            </div>
          </div>
          {project.project.description && (
            <div className="project-hovercard__desc">
              {project.project.description}
            </div>
          )}
        </HoverCardContent>
      </HoverCard>
    )
  }

  return cardContent
}

export default ProjectSelectorCard
export { ProjectSelectorCard, type ProjectSelectorCardProps }
