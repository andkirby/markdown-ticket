import type { MarkdownDensity } from '../../config/settingsPreferences'
import type { PaneDoc } from './sidePaneDocs'
import { DocumentFrontmatter } from '@/components/shared/DocumentFrontmatter'
import { DocumentMetadata } from '@/components/shared/DocumentMetadata'
import { getMarkdownDensityClass } from '../../config/settingsPreferences'
import HtmlSandboxViewer from '../DocumentsView/HtmlSandboxViewer'
import MarkdownContent from '../MarkdownContent'

interface ReaderReferenceContentProps {
  projectId: string
  currentPath: string
  doc: PaneDoc | null
  loading: boolean
  errorPath: string | null
  markdownDensity: MarkdownDensity
  repositoryDates: { createdAt?: Date | string | null, updatedAt?: Date | string | null }
}

/** Retains the existing last-good display and requested-source presentation. */
export function ReaderReferenceContent({ projectId, currentPath, doc, loading, errorPath, markdownDensity, repositoryDates }: ReaderReferenceContentProps) {
  return (
    <>
      {loading && !doc && <div className="ticket-side-pane__loading">Loading…</div>}
      {errorPath && !doc && (
        <div className="ticket-side-pane__empty" role="alert">
          <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
          </svg>
          <div className="ticket-side-pane__empty-title">Couldn’t load this document</div>
          <div className="ticket-side-pane__empty-path" data-testid="ticket-side-pane-error-path">{errorPath}</div>
        </div>
      )}
      {doc && <DocumentMetadata projectId={projectId} sourcePath={doc.path} createdAt={doc.dateCreated ?? repositoryDates.createdAt} updatedAt={doc.lastModified ?? repositoryDates.updatedAt} />}
      {doc && !doc.isHtml && (
        <>
          <DocumentFrontmatter key={`${projectId}:${doc.path}`} source={doc.frontmatter} />
          <MarkdownContent
            markdown={doc.body}
            currentProject={projectId}
            sourcePath={currentPath}
            className={`prose prose--document dark:prose-invert ${getMarkdownDensityClass(markdownDensity)}`}
          />
        </>
      )}
      {doc && doc.isHtml && (
        <div className="ticket-side-pane__html">
          <HtmlSandboxViewer projectId={projectId} filePath={currentPath} />
        </div>
      )}
    </>
  )
}
