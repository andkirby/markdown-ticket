import type { SubDocument } from '@mdt/domain-contracts'
import type { MarkdownDensity } from '../../config/settingsPreferences'
import type { Ticket } from '../../types'
import type { PaneDoc } from './sidePaneDocs'
import { DocumentFrontmatter } from '@/components/shared/DocumentFrontmatter'
import { DocumentMetadata } from '@/components/shared/DocumentMetadata'
import { getMarkdownDensityClass } from '../../config/settingsPreferences'
import HtmlSandboxViewer from '../DocumentsView/HtmlSandboxViewer'
import MarkdownContent from '../MarkdownContent'
import { ROOT_DOCUMENT_PATH } from './subdocumentPath'

interface Dates { createdAt?: Date | string | null, updatedAt?: Date | string | null }
type MainSource = {
  kind: 'repository'
  readerDocPath: string | null | undefined
  docContent: PaneDoc | null
  docLoading: boolean
  repositoryDates: Dates
} | {
  kind: 'ticket'
  currentTicket: Ticket | null
  isOpen: boolean
  selectedPath: string
  pendingPath: string | null
  subdocLoading: boolean
  subdocError: string | null
  isHtmlSubdoc: boolean
  selectedSubdoc: SubDocument | null
  markdownSourcePath: string | undefined
  mainCopyPath: string
  activeTimestamps: { dateCreated: string | null, lastModified: string | null } | null
  parsedSubdocContent: { frontmatter: string | null, body: string }
}

interface ReaderMainContentProps {
  source: MainSource
  projectCode: string | undefined
  ticketsPath?: string
  markdownDensity: MarkdownDensity
  showSourcePath?: boolean
}

/** Distinct source views retain the same single native main scroller. */
export function ReaderMainContent({ source, projectCode, ticketsPath, markdownDensity, showSourcePath = false }: ReaderMainContentProps) {
  if (source.kind === 'repository' && projectCode) {
    const { readerDocPath, docContent, docLoading, repositoryDates } = source
    return (
      <div data-testid="subdoc-content" className="subdoc-content reader-doc-main">
        {docLoading && (
          <div data-testid="subdoc-loading" className="subdoc-loading">
            <span className="subdoc-loading__message text-muted-foreground">Loading…</span>
          </div>
        )}
        {!docLoading && !docContent && (
          <div className="subdoc-error" role="alert">
            Couldn't load
            {' '}
            {readerDocPath}
          </div>
        )}
        {docContent && !docContent.isHtml && (
          <div className="ticket-viewer__section modal__section--content">
            <DocumentMetadata projectId={projectCode ?? ''} sourcePath={docContent.path} showSourcePath={showSourcePath} pathTestId="reader-doc-path" {...repositoryDates} />
            <DocumentFrontmatter key={`${projectCode}:${docContent.path}`} source={docContent.frontmatter} />
            <MarkdownContent
              markdown={docContent.body}
              currentProject={projectCode}
              sourcePath={readerDocPath ?? undefined}
              className={`prose prose--document dark:prose-invert ${getMarkdownDensityClass(markdownDensity)}`}
            />
          </div>
        )}
        {docContent && docContent.isHtml && (
          <div className="ticket-html-preview" data-testid="ticket-html-preview">
            <DocumentMetadata projectId={projectCode} sourcePath={docContent.path} showSourcePath={showSourcePath} pathTestId="reader-doc-path" {...repositoryDates} />
            <HtmlSandboxViewer projectId={projectCode} filePath={readerDocPath ?? ''} />
          </div>
        )}
      </div>
    )
  }
  if (source.kind !== 'ticket')
    return null
  const { currentTicket, isOpen, selectedPath, pendingPath, subdocLoading, subdocError, isHtmlSubdoc, selectedSubdoc, markdownSourcePath, mainCopyPath, activeTimestamps, parsedSubdocContent } = source
  return (
    <div data-testid="subdoc-content" className="subdoc-content">
      {subdocError && (
        <div data-testid="subdoc-error" className="subdoc-error" role="alert">
          {subdocError}
        </div>
      )}
      {!subdocError && isOpen && projectCode && currentTicket && (
        <>
          {(pendingPath || subdocLoading) && (
            <div data-testid="subdoc-loading" className="subdoc-loading">
              <span className="subdoc-loading__message text-muted-foreground">
                Loading…
              </span>
            </div>
          )}
          <div data-testid="ticket-content" className={pendingPath || subdocLoading ? 'ticket-content--pending' : ''}>
            {isHtmlSubdoc && selectedSubdoc?.filePath
              ? (
            // MDT-221 UAT r2: sandboxed HTML preview — the
            // identical component, mint flow, and raw route as
            // Documents View; iframe sandbox invariants (OBL-13)
            // apply unchanged.
                  <div className="ticket-html-preview" data-testid="ticket-html-preview">
                    <DocumentMetadata projectId={projectCode} sourcePath={mainCopyPath} showSourcePath={showSourcePath} pathTestId="main-pane-path" createdAt={activeTimestamps?.dateCreated} updatedAt={activeTimestamps?.lastModified} />
                    <HtmlSandboxViewer
                      projectId={projectCode}
                      filePath={`${ticketsPath}/${selectedSubdoc.filePath}`}
                    />
                  </div>
                )
              : (
                  <div className="ticket-viewer__section modal__section--content">
                    <DocumentMetadata
                      projectId={projectCode ?? ''}
                      sourcePath={mainCopyPath}
                      showSourcePath={showSourcePath}
                      pathTestId="main-pane-path"
                      createdAt={selectedPath === ROOT_DOCUMENT_PATH ? currentTicket!.dateCreated : activeTimestamps?.dateCreated}
                      updatedAt={selectedPath === ROOT_DOCUMENT_PATH ? currentTicket!.lastModified : activeTimestamps?.lastModified}
                    />
                    <DocumentFrontmatter key={`${projectCode}:${mainCopyPath}`} source={parsedSubdocContent.frontmatter} />
                    <MarkdownContent
                      markdown={parsedSubdocContent.body}
                      currentProject={projectCode}
                      sourcePath={markdownSourcePath}
                      ticketsPath={ticketsPath}
                      headerLevelStart={3}
                      className={`prose prose--ticket ${getMarkdownDensityClass(markdownDensity)} dark:prose-invert`}
                    />
                  </div>
                )}
          </div>
        </>
      )}
    </div>
  )
}
