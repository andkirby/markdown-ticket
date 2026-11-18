import type { LinkContext, NormalizedLink } from '../../utils/linkNormalization'
import type { ParsedLink } from '../../utils/linkProcessor'

import { ExternalLink, File, FileCode, FileText, Hash } from 'lucide-react'
import * as React from 'react'
import { ensureGlobalLinkConfig, getLinkConfig, subscribeGlobalLinkConfig } from '../../config/linkConfig'
import { cn } from '../../lib/utils'
import { ensureDocumentIndex, getCachedDocumentIndex, subscribeDocumentIndex } from '../../utils/documentExistenceCache'
import { classifyAndNormalizeLink, createLinkContextFromProject, LinkType } from '../../utils/linkProcessor'
import { documentHrefStatus } from '../../utils/linkTargetPolicy'
import { ReferenceLink } from './ReferenceLink'
import { TicketReferenceLink } from './TicketReferenceLink'
import { useSmartLinkDelivery } from './useSmartLinkDelivery'

interface SmartLinkProps {
  link: ParsedLink
  currentProject: string
  children: React.ReactNode
  className?: string
  showIcon?: boolean
  /** Optional link context for enhanced normalization */
  linkContext?: Partial<LinkContext>
  /** Original href before normalization */
  originalHref?: string
  /** Optional accessible name override (e.g. "Open epic MDT-012", MDT-246) */
  ariaLabel?: string
}

const SmartLink: React.FC<SmartLinkProps> = ({
  link,
  currentProject,
  children,
  className = '',
  showIcon = true,
  linkContext,
  originalHref,
  ariaLabel,
}) => {
  const baseClassName = cn(showIcon ? 'smart-link--with-icon' : 'smart-link--text-only', className)

  const linkConfig = getLinkConfig()

  // MDT-237 follow-up: re-render when global config.toml link defaults arrive
  const [, setLinkConfigTick] = React.useState(0)
  React.useEffect(() => {
    ensureGlobalLinkConfig()
    return subscribeGlobalLinkConfig(() => setLinkConfigTick(t => t + 1))
  }, [])

  // Normalization is pure derived data; config/index subscriptions retain I/O.
  const normalizedLink: NormalizedLink | undefined = linkContext && originalHref
    ? classifyAndNormalizeLink(originalHref, currentProject, createLinkContextFromProject(
      currentProject,
      linkContext.sourcePath || '',
      linkContext.projectConfig,
    )).normalized
    : undefined

  // Use normalized href for document/file links, but keep original for ticket links
  // This prevents overriding correctly built ticket URLs
  const shouldUseNormalizedHref = normalizedLink
    && link.type !== LinkType.TICKET
    && link.type !== LinkType.CROSS_PROJECT

  const effectiveHref = shouldUseNormalizedHref ? normalizedLink.webHref : link.href
  const effectiveLink = shouldUseNormalizedHref ? { ...link, href: effectiveHref } : link

  // MDT-237 (BR-2.1): visibly flag document links whose target is known to be
  // missing. One document-index fetch per project (C5); unknown index (loading,
  // unconfigured paths, or failure) renders the normal link — no signal, no flag.
  const [, setIndexTick] = React.useState(0)
  React.useEffect(() => {
    if (link.type !== LinkType.DOCUMENT) {
      return
    }
    ensureDocumentIndex(currentProject)
    return subscribeDocumentIndex(currentProject, () => setIndexTick(t => t + 1))
  }, [link.type, currentProject])

  const documentMissing = effectiveLink.type === LinkType.DOCUMENT
    && documentHrefStatus(effectiveLink.href, getCachedDocumentIndex(currentProject)) === 'missing'
  const delivery = useSmartLinkDelivery(effectiveLink, currentProject, documentMissing, normalizedLink)

  // If auto-linking is disabled, render as plain text
  if (!linkConfig.enableAutoLinking) {
    return <span className={className}>{children}</span>
  }

  // Check specific link type configurations
  if (effectiveLink.type === LinkType.TICKET && !linkConfig.enableTicketLinks) {
    return <span className={className}>{children}</span>
  }

  if (effectiveLink.type === LinkType.DOCUMENT && !linkConfig.enableDocumentLinks) {
    return <span className={className}>{children}</span>
  }

  // Show error state if normalization failed
  if (normalizedLink && !normalizedLink.isValid) {
    return (
      <span className={`${baseClassName} smart-link`} data-link-type="broken" title={normalizedLink.error}>
        {children}
      </span>
    )
  }

  // MDT-237 (BR-2.1): known-missing document target — visibly flagged, not clickable
  if (documentMissing) {
    return (
      <span className={`${baseClassName} smart-link`} data-link-type="broken" title="Document not found">
        {children}
      </span>
    )
  }

  switch (effectiveLink.type) {
    case LinkType.EXTERNAL:
      return (
        <a
          href={effectiveLink.href}
          target="_blank"
          rel="noopener noreferrer"
          className={`${baseClassName} smart-link`}
          data-link-type="external"
          aria-label={ariaLabel}
        >
          {children}
          {showIcon && <ExternalLink className="smart-link__icon" />}
        </a>
      )

    case LinkType.TICKET:
      return (
        <TicketReferenceLink
          to={delivery.href}
          ticketKey={delivery.ticketKey}
          pane={delivery.pane}
          onOpenBeside={delivery.onOpenTicketBeside}
          onClick={delivery.onTicketFollow}
          className={`${baseClassName} smart-link`}
          data-link-type="ticket"
          aria-label={ariaLabel}
        >
          {showIcon && <FileText className="smart-link__icon" />}
          {children}
        </TicketReferenceLink>
      )

    case LinkType.DOCUMENT:
      return (
        <ReferenceLink
          to={delivery.href}
          ticketKey={delivery.ticketKey}
          pane={delivery.pane}
          sourcePath={delivery.referenceDocument ?? undefined}
          referenceLabel={delivery.referenceDocument ? `Open ${effectiveLink.text || delivery.referenceDocument} beside` : undefined}
          onOpenBeside={delivery.onOpenDocumentBeside}
          onClick={delivery.onDocumentFollow}
          className={`${baseClassName} smart-link`}
          data-link-type="document"
          aria-label={ariaLabel}
        >
          {showIcon && <FileCode className="smart-link__icon" />}
          {children}
        </ReferenceLink>
      )

    case LinkType.ANCHOR:
      return (
        <a
          href={effectiveLink.href}
          className={`${baseClassName} smart-link`}
          data-link-type="anchor"
          aria-label={ariaLabel}
        >
          {showIcon && <Hash className="smart-link__icon" />}
          {children}
        </a>
      )

    case LinkType.FILE:
      return (
        <a
          href={effectiveLink.href}
          target="_blank"
          rel="noopener noreferrer"
          className={`${baseClassName} smart-link`}
          data-link-type="file"
          aria-label={ariaLabel}
        >
          {showIcon && <File className="smart-link__icon" />}
          {children}
        </a>
      )

    case LinkType.CROSS_PROJECT:
      return (
        <TicketReferenceLink
          to={delivery.href}
          ticketKey={delivery.ticketKey}
          pane={delivery.pane}
          onOpenBeside={delivery.onOpenTicketBeside}
          onClick={delivery.onTicketFollow}
          className={`${baseClassName} smart-link`}
          data-link-type="cross-project"
          aria-label={ariaLabel}
        >
          {showIcon && <FileText className="smart-link__icon" />}
          {children}
          <span className="smart-link__project-badge">
            {effectiveLink.projectCode || normalizedLink?.targetProject}
          </span>
        </TicketReferenceLink>
      )

    case LinkType.UNKNOWN:
    default:
      return (
        <span className={`${baseClassName} smart-link`} data-link-type="broken">
          {children}
        </span>
      )
  }
}

export default SmartLink
