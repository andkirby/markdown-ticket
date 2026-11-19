import type { PickerRow } from '../components/TicketViewer/ticketDocumentPickerRows'
import type { DocumentCase, Session } from './readerToolbarCaseModel'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { useCallback, useRef } from 'react'
import { DocumentMetadata } from '../components/shared/DocumentMetadata'
import { TicketReferenceLink } from '../components/SmartLink/TicketReferenceLink'
import { ReaderDocumentNavigation } from '../components/TicketViewer/ReaderDocumentNavigation'
import { ReaderDocumentOutline } from '../components/TicketViewer/ReaderDocumentOutline'
import { readerSelectedDocumentPath } from '../components/TicketViewer/readerDocumentShortcuts'
import { ReaderPaneToolbar } from '../components/TicketViewer/ReaderPaneToolbar'
import { projectRelativeTicketFile, ticketDocumentLabel } from '../components/TicketViewer/ticketReferencePaths'
import { useReaderRecentDocuments } from '../components/TicketViewer/useReaderRecentDocuments'
import { buildTicketPath } from '../routes'
import { root, rows, ticketMain } from './readerToolbarCaseModel'

interface ReaderToolbarCasePaneProps {
  pane: 'main' | 'reference'
  session: Session
  sampleId: string
  mainOwner?: string
  canClose: boolean
  onSelect: (pane: 'main' | 'reference', doc: DocumentCase) => void
  onStep: (pane: 'main' | 'reference', delta: number) => void
  onClose: (pane: 'main' | 'reference') => void
  onHandoff: (path: string) => void
}

export function ReaderToolbarCasePane({ pane, session, sampleId, mainOwner, canClose, onSelect, onStep, onClose, onHandoff }: ReaderToolbarCasePaneProps) {
  const bodyRef = useRef<HTMLDivElement>(null)
  const scrollContainer = useCallback(() => bodyRef.current, [])
  const doc = session.entries[session.index]
  const pickerRows = doc.owner && doc.owner !== 'ABC-001' ? rows(doc.owner) : []
  const selectedPath = doc.label === 'Main' ? 'main' : pickerRows.find(row => row.filePath && projectRelativeTicketFile(row.filePath, root) === doc.path)?.path ?? null
  const rowDocument = (row: PickerRow) => row.path === 'main' ? ticketMain(doc.owner!) : { ...doc, path: projectRelativeTicketFile(row.filePath!, root)!, label: ticketDocumentLabel(projectRelativeTicketFile(row.filePath!, root)!, root) }
  const prefix = `${sampleId}-${pane}`
  const recentPaths = useReaderRecentDocuments(`${prefix}:${doc.owner ?? 'repository'}`, readerSelectedDocumentPath(pickerRows, selectedPath, doc.owner ?? ''))
  return (
    <section className="reader-toolbar-cases__pane" key={pane} data-case-pane={pane}>
      <ReaderPaneToolbar
        pane={pane}
        contentsControl={<ReaderDocumentOutline key={doc.path} pane={pane} documentLabel={doc.label} sourceKey={doc.path} scrollContainer={scrollContainer} />}
        sourcePath={doc.path}
        showSourcePath={canClose}
        pathTestId={`${prefix}-path`}
        ownerKey={pane === 'reference' && doc.owner !== mainOwner ? doc.owner : undefined}
        testId={`${prefix}-toolbar`}
        onOpenInDocuments={doc.kind === 'repository' ? () => onHandoff(doc.path) : undefined}
        onClose={canClose ? () => onClose(pane) : undefined}
        closeLabel={pane === 'main' ? 'Close left pane; keep right document' : 'Close right pane'}
        navigation={(
          <>
            <button type="button" className="reader-pane-toolbar__button" disabled={session.index === 0} title="Back" aria-label="Back" onClick={() => onStep(pane, -1)}><ArrowLeft aria-hidden="true" /></button>
            <button type="button" className="reader-pane-toolbar__button" disabled={session.index === session.entries.length - 1} title="Forward" aria-label="Forward" onClick={() => onStep(pane, 1)}><ArrowRight aria-hidden="true" /></button>
          </>
        )}
        documentControl={doc.owner
          ? <ReaderDocumentNavigation ownerKey={doc.owner} sourceKey={doc.owner} recentPaths={recentPaths} label={doc.label} rows={pickerRows} selectedPath={selectedPath} selectedFilePath={doc.path} currentTagPath={selectedPath} pane={pane} onSelect={row => onSelect(pane, rowDocument(row))} onOpenOpposite={row => onSelect(pane === 'main' ? 'reference' : 'main', rowDocument(row))} testIdPrefix={prefix} />
          : <span className="reader-pane-toolbar__label" title={doc.label}>{doc.label}</span>}
      />
      <div className="reader-toolbar-cases__document" ref={bodyRef}>
        <DocumentMetadata projectId="ABC" sourcePath={doc.path} showSourcePath={!canClose} pathTestId={!canClose ? `${prefix}-path` : undefined} createdAt="2026-10-25T09:00:00Z" updatedAt="2026-10-28T22:19:00Z" />
        <h2 id="overview">{doc.label}</h2>
        <h3 id="comparison-notes">Comparison notes</h3>
        <p data-reference-flow="sentence">
          Compare
          {' '}
          <TicketReferenceLink
            to={buildTicketPath('ABC', 'ABC-021')}
            ticketKey="ABC-021"
            pane={pane}
            className="smart-link"
            data-link-type="ticket"
            onClick={(event) => {
              event.preventDefault()
              onSelect(pane, ticketMain('ABC-021'))
            }}
            onOpenBeside={() => onSelect(pane === 'main' ? 'reference' : 'main', ticketMain('ABC-021'))}
          >
            ABC-021
          </TicketReferenceLink>
          <span data-reference-tail> with the current document before proceeding.</span>
        </p>
        <p className="reader-toolbar-cases__line-end" data-reference-flow="line-end">
          Line-end reference:
          {' '}
          <TicketReferenceLink
            to={buildTicketPath('ABC', 'ABC-022')}
            ticketKey="ABC-022"
            pane={pane}
            className="smart-link"
            data-link-type="ticket"
            onClick={(event) => {
              event.preventDefault()
              onSelect(pane, ticketMain('ABC-022'))
            }}
            onOpenBeside={() => onSelect(pane === 'main' ? 'reference' : 'main', ticketMain('ABC-022'))}
          >
            ABC-022
          </TicketReferenceLink>
        </p>
      </div>
    </section>
  )
}
