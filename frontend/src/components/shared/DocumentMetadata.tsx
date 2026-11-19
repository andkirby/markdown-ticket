import CopyPathButton from '../DocumentsView/CopyPathButton'
import { RelativeTimestamp } from './RelativeTimestamp'

interface DocumentMetadataProps {
  projectId: string
  sourcePath: string
  showSourcePath?: boolean
  pathTestId?: string
  createdAt?: Date | string | null
  updatedAt?: Date | string | null
  updateState?: 'idle' | 'updated' | 'syncing'
}

/**
 * Shared, in-flow file metadata above document content in either reader pane
 * and Documents view.
 * @testid document-metadata — metadata of the displayed file
 * Never substitute the host ticket's dates.
 */
export function DocumentMetadata({ projectId, sourcePath, createdAt, updatedAt, updateState = 'idle', showSourcePath = false, pathTestId }: DocumentMetadataProps) {
  if (!showSourcePath && !createdAt && !updatedAt && updateState === 'idle')
    return null
  return (
    <div className="document-metadata" data-testid="document-metadata" data-document-source={sourcePath} data-document-project={projectId}>
      {showSourcePath && sourcePath && <CopyPathButton path={sourcePath} variant="path" pathTestId={pathTestId} />}
      <RelativeTimestamp key={`${projectId}:${sourcePath}`} createdAt={createdAt} updatedAt={updatedAt} />
      {updateState !== 'idle' && <span className="relative-timestamp__sync-state">{updateState === 'syncing' ? 'Syncing...' : 'Updated'}</span>}
    </div>
  )
}
