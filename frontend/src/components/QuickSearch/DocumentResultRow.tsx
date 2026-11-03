import type { ReactNode } from 'react'
import type { DocumentMatch } from '@/hooks/useDocumentSearch'

export type DocumentResultItem = DocumentMatch

export interface DocumentResultRowProps {
  document: DocumentResultItem
  isSelected: boolean
  onSelect: () => void
  renderMatch?: (text: string) => ReactNode
}

/** @testid document-result-item — current-project document primary action */
export function DocumentResultRow({ document, isSelected, onSelect, renderMatch = text => text }: DocumentResultRowProps): React.ReactElement {
  return (
    <li>
      <button type="button" aria-current={isSelected ? 'true' : undefined} data-testid="document-result-item" data-selected={isSelected ? 'true' : undefined} data-type="document" className="search-result" onClick={onSelect}>
        <div className="search-result__row">
          <span className="search-result__code">{renderMatch(document.name)}</span>
          {document.title && <span className="search-result__title">{renderMatch(document.title)}</span>}
        </div>
        <div className="search-result__metadata">
          <span className="search-result__project-label">{document.project.code}</span>
          <span className="search-result__project-title">{document.project.name}</span>
          <span className="search-result__project-title">{document.path}</span>
        </div>
      </button>
    </li>
  )
}
