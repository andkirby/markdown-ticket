import type { ComponentProps, RefObject } from 'react'
import { ReaderDocumentNavigation } from './ReaderDocumentNavigation'
import { ReaderDocumentOutline } from './ReaderDocumentOutline'
import { ReaderPaneToolbar } from './ReaderPaneToolbar'

interface ReaderMainToolbarProps {
  source: {
    kind: 'ticket' | 'repository'
    key: string
    path: string
    label: string
    outlineLabel?: string
    title?: string
    outlineEnabled: boolean
  }
  history: { canBack: boolean, canFwd: boolean, back: () => void, forward: () => void }
  navigation: ComponentProps<typeof ReaderDocumentNavigation> | null
  toolbarRef: RefObject<HTMLDivElement>
  scrollContainer: () => HTMLElement | null
  onOpenInDocuments?: () => void
  onClose?: () => void
}

/** Props-only view over the existing shared toolbar/navigation primitives. */
export function ReaderMainToolbar({ source, history, navigation, toolbarRef, scrollContainer, onOpenInDocuments, onClose }: ReaderMainToolbarProps) {
  return (
    <ReaderPaneToolbar
      pane="main"
      contentsControl={(
        <ReaderDocumentOutline
          key={source.key}
          pane="main"
          documentLabel={source.outlineLabel ?? source.label}
          sourceKey={source.key}
          scrollContainer={scrollContainer}
          enabled={source.outlineEnabled}
        />
      )}
      toolbarRef={toolbarRef}
      testId="main-pane-toolbar"
      sourcePath={source.path}
      pathTestId={source.kind === 'repository' ? 'reader-doc-path' : 'main-pane-path'}
      onOpenInDocuments={onOpenInDocuments}
      handoffTestId="reader-doc-handoff"
      onClose={onClose}
      closeLabel="Close left pane; keep right document"
      closeTestId="main-pane-close"
      navigation={(
        <>
          <button type="button" className="reader-pane-toolbar__button" data-testid="main-pane-back" aria-label="Back" title="Back" disabled={!history.canBack} onClick={history.back}>
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M15 18l-6-6 6-6" /></svg>
          </button>
          <button type="button" className="reader-pane-toolbar__button" data-testid="main-pane-forward" aria-label="Forward" title="Forward" disabled={!history.canFwd} onClick={history.forward}>
            <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M9 6l6 6-6 6" /></svg>
          </button>
        </>
      )}
      documentControl={navigation
        ? <ReaderDocumentNavigation {...navigation} />
        : <span className="reader-pane-toolbar__label" title={source.title}>{source.title ?? source.label}</span>}
    />
  )
}
