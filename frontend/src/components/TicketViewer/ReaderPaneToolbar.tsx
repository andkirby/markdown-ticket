import type { ReactNode, Ref } from 'react'
import { ArrowUpRight } from 'lucide-react'
import CopyPathButton from '../DocumentsView/CopyPathButton'
import { ModalCloseButton } from '../ui/Modal'

interface ReaderPaneToolbarProps {
  pane: 'main' | 'reference'
  navigation: ReactNode
  documentControl: ReactNode
  sourcePath: string
  showSourcePath?: boolean
  contentsControl?: ReactNode
  ownerKey?: string
  ownerTitle?: string
  toolbarRef?: Ref<HTMLDivElement>
  testId?: string
  pathTestId?: string
  handoffTestId?: string
  closeTestId?: string
  closeLabel?: string
  onClose?: () => void
  /** Present only for repository documents. */
  onOpenInDocuments?: () => void
}

/**
 * Shared anatomy for both reader panes; previewed with the production picker
 * in styleguide.html#reader-toolbar-cases.
 * @testid main-pane-path — actual main source below the selector
 * @testid ticket-side-pane-header — shared reference toolbar
 */
export function ReaderPaneToolbar({
  pane,
  navigation,
  documentControl,
  sourcePath,
  showSourcePath = true,
  contentsControl,
  ownerKey,
  ownerTitle,
  toolbarRef,
  testId,
  pathTestId,
  handoffTestId,
  closeTestId,
  closeLabel = 'Close pane',
  onClose,
  onOpenInDocuments,
}: ReaderPaneToolbarProps) {
  return (
    <div className="reader-pane-toolbar" data-pane={pane} data-source-in-content={!showSourcePath || undefined} data-testid={testId} ref={toolbarRef} tabIndex={-1}>
      <div className="reader-pane-toolbar__history">{navigation}</div>
      <div className="reader-pane-toolbar__identity" data-has-owner={Boolean(ownerKey) || undefined}>
        {ownerKey && <span className="reader-pane-toolbar__owner ticket-key" title={ownerTitle || ownerKey}>{ownerKey}</span>}
        <div className="reader-pane-toolbar__document">
          {documentControl}
        </div>
        {showSourcePath && (
          <div className="reader-pane-toolbar__source">
            <span className="reader-pane-toolbar__path" data-testid={pathTestId} title={sourcePath}>{sourcePath}</span>
          </div>
        )}
      </div>
      <div className="reader-pane-toolbar__actions">
        {contentsControl}
        {sourcePath && <CopyPathButton path={sourcePath} variant="toolbar" />}
        {onOpenInDocuments && (
          <button
            type="button"
            className="reader-pane-toolbar__button"
            data-testid={handoffTestId}
            aria-label="Open in Documents view"
            title="Open in Documents view"
            onClick={onOpenInDocuments}
          >
            <ArrowUpRight aria-hidden="true" />
          </button>
        )}
        {onClose && (
          <ModalCloseButton
            className="reader-pane-toolbar__close"
            onClose={onClose}
            data-testid={closeTestId}
            aria-label={closeLabel}
            title={closeLabel}
          />
        )}
      </div>
    </div>
  )
}
