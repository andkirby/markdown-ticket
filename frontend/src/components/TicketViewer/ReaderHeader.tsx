import type { Ticket } from '../../types'
import { Maximize2, Minimize2, Network } from 'lucide-react'
import { isEpicTicket } from '../../utils/ticketLevels'
import { CompactTicketHeader } from './CompactTicketHeader'
import { EpicBoardAction } from './EpicBoardAction'

interface ReaderHeaderProps {
  source: { kind: 'ticket', ticket: Ticket | null } | { kind: 'repository', title: string }
  projectCode?: string
  trace: { available: boolean, open: () => void }
  fullscreen: boolean
  toggleFullscreen: () => void
  detailsExpanded: boolean
  toggleDetails: () => void
}

/** Header composition preserves existing actions and their exact DOM order. */
export function ReaderHeader({ source, projectCode, trace, fullscreen, toggleFullscreen, detailsExpanded, toggleDetails }: ReaderHeaderProps) {
  const viewerAction = (
    <button type="button" className="ticket-viewer-action ticket-viewer-action--icon" data-testid="reader-fullscreen-toggle" aria-label={fullscreen ? 'Restore' : 'Fullscreen'} title={fullscreen ? 'Restore' : 'Fullscreen'} onClick={toggleFullscreen}>
      {fullscreen ? <Minimize2 aria-hidden="true" /> : <Maximize2 aria-hidden="true" />}
    </button>
  )
  if (source.kind === 'repository') {
    return (
      <header className="reader-header reader-header--doc" data-testid="reader-doc-header">
        <div className="modal__section compact-ticket-header__title-section">
          <h1 className="modal__headline compact-ticket-header__headline" data-testid="reader-doc-title">{source.title}</h1>
          <div className="compact-ticket-header__controls">{viewerAction}</div>
        </div>
      </header>
    )
  }
  if (!source.ticket)
    return null
  const epic = isEpicTicket(source.ticket) && projectCode ? <EpicBoardAction projectCode={projectCode} ticketCode={source.ticket.code} /> : null
  const graph = trace.available
    ? <button type="button" className="ticket-viewer-action ticket-viewer-action--icon" aria-label="Trace Graph" title="Trace Graph" onClick={trace.open}><Network aria-hidden="true" /></button>
    : null
  const actions = epic || graph
    ? (
        <>
          {epic}
          {graph}
        </>
      )
    : null
  return <CompactTicketHeader ticket={source.ticket} action={actions} viewerAction={viewerAction} detailsExpanded={detailsExpanded} onDetailsToggle={toggleDetails} className="reader-header" />
}
