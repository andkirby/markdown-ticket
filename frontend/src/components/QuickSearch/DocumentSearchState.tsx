import type { DocumentTreeSnapshot } from '@/services/documents/DocumentTreeReader'

interface Props {
  projectCode?: string
  query: string
  explicit: boolean
  status: DocumentTreeSnapshot['status']
  error: string | null
  hasResults: boolean
  retry: () => Promise<unknown>
}
function messageFor(props: Props): string | null {
  if (!props.projectCode)
    return 'Select a project to search its documents.'
  if (props.explicit)
    return 'Search filenames and titles in the current project. Ticket keys and @CODE search tickets.'
  if (!props.query.trim())
    return 'Type to search document filenames and titles.'
  if (props.status === 'idle' || props.status === 'loading')
    return 'Loading documents…'
  if (props.status === 'unavailable')
    return 'Documents are unavailable or no paths are configured.'
  if (props.error)
    return 'Could not load documents.'
  return props.hasResults ? null : 'No matching documents in this project.'
}
/** @testid quick-search-document-retry — retry only the failed document discovery */
export function DocumentSearchState(props: Props) {
  const message = messageFor(props)
  if (!message)
    return null
  return (
    <>
      <p>{message}</p>
      {props.error && <button type="button" className="search-retry-link" data-testid="quick-search-document-retry" onClick={() => { void props.retry() }}>Retry</button>}
    </>
  )
}
