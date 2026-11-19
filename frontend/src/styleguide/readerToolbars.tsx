import type { DocumentCase, Session, ToolbarCase } from './readerToolbarCaseModel'
import { READER_PINNED_DOCUMENTS_DEFAULTS } from '@mdt/domain-contracts'
import { useState } from 'react'
import { ReaderNavigatorContext, useReaderNavigatorController } from '../components/TicketViewer/readerNavigatorContext'
import { ReaderPaneSwitch } from '../components/TicketViewer/ReaderPaneSwitch'
import { setReaderPinnedDocuments } from '../config/readerPinnedDocuments'
import { ReaderPinsEditorCase } from './ReaderPinsEditorCase'
import { cases } from './readerToolbarCaseModel'
import { ReaderToolbarCasePane } from './ReaderToolbarCasePane'

function ReaderToolbarCase({ sample }: { sample: ToolbarCase }) {
  const navigator = useReaderNavigatorController()
  const [sessions, setSessions] = useState<{ main: Session, reference: Session | null }>(() => ({ main: { entries: [sample.main], index: 0 }, reference: sample.reference ? { entries: [sample.reference], index: 0 } : null }))
  const [activePane, setActivePane] = useState<'main' | 'reference'>('reference')
  const [message, setMessage] = useState('Hover, focus, copy, browse or open a document in the opposite pane.')
  const select = (pane: 'main' | 'reference', doc: DocumentCase) => {
    setActivePane(pane)
    setSessions((previous) => {
      const session = previous[pane]
      if (session?.entries[session.index].path === doc.path)
        return previous
      return { ...previous, [pane]: { entries: [...(session?.entries.slice(0, session.index + 1) ?? []), doc], index: (session?.index ?? -1) + 1 } }
    })
    setMessage(`${doc.label} opened in the ${pane === 'main' ? 'left' : 'right'} pane.`)
  }
  const step = (pane: 'main' | 'reference', delta: number) => setSessions((previous) => {
    const session = previous[pane]
    if (!session)
      return previous
    const index = Math.max(0, Math.min(session.entries.length - 1, session.index + delta))
    return { ...previous, [pane]: { ...session, index } }
  })
  const closePane = (pane: 'main' | 'reference') => {
    if (!sessions.reference)
      return
    setSessions(pane === 'main' ? { main: sessions.reference, reference: null } : { ...sessions, reference: null })
    setActivePane('main')
  }
  const main = sessions.main.entries[sessions.main.index]

  return (
    <ReaderNavigatorContext.Provider value={navigator}>
      <article className="reader-toolbar-cases__case" data-toolbar-case={sample.id}>
        <h3>{sample.title}</h3>
        <div className={sample.narrow ? 'reader-toolbar-cases__pair reader-toolbar-cases__pair--narrow' : 'reader-toolbar-cases__pair'} data-reader-surface data-active-pane={sessions.reference ? activePane : 'main'}>
          {sample.narrow && sessions.reference && (
            <ReaderPaneSwitch
              activePane={activePane}
              mainLabel={main.label}
              referenceLabel={sessions.reference.entries[sessions.reference.index].label}
              onMain={() => setActivePane('main')}
              onReference={() => setActivePane('reference')}
              onPromote={() => {
                if (sessions.reference)
                  setSessions({ main: sessions.reference, reference: null })
                setActivePane('main')
              }}
            />
          )}
          <ReaderToolbarCasePane pane="main" session={sessions.main} sampleId={sample.id} mainOwner={main.owner} canClose={Boolean(sessions.reference)} onSelect={select} onStep={step} onClose={closePane} onHandoff={path => setMessage(`Documents view: ${path}`)} />
          {sessions.reference && <ReaderToolbarCasePane pane="reference" session={sessions.reference} sampleId={sample.id} mainOwner={main.owner} canClose onSelect={select} onStep={step} onClose={closePane} onHandoff={path => setMessage(`Documents view: ${path}`)} />}
        </div>
        <p className="reader-toolbar-cases__status" role="status">{message}</p>
      </article>
    </ReaderNavigatorContext.Provider>
  )
}
export function ReaderToolbarCases() {
  return (
    <div className="reader-toolbar-cases">
      <div className="reader-toolbar-cases__presets" role="group" aria-label="Preview pinned document configurations">
        <button type="button" className="settings-action-btn" onClick={() => setReaderPinnedDocuments(READER_PINNED_DOCUMENTS_DEFAULTS)}>Default pins</button>
        <button type="button" className="settings-action-btn" onClick={() => setReaderPinnedDocuments([{ path: 'requirements*', label: 'Reqs' }, { path: 'architecture*.md', label: 'Arch' }])}>Family pins</button>
        <button type="button" className="settings-action-btn" onClick={() => setReaderPinnedDocuments([])}>No optional pins</button>
        <button type="button" className="settings-action-btn" onClick={() => setReaderPinnedDocuments([{ path: 'requirements.md', label: 'Acceptance requirements' }, { path: 'tasks.md', label: 'Implementation tasks' }, { path: 'uat.md', label: 'User acceptance' }])}>Long labels</button>
      </div>
      <p className="reader-toolbar-cases__status">Family tabs open compact anchored dropdowns; All documents opens the full navigator. Preview only; these controls change this page's shared store without reading or saving owner configuration. The production editor lives in Settings → Board & reading → Pinned ticket documents.</p>
      <ReaderPinsEditorCase />
      {cases.map(sample => <ReaderToolbarCase key={sample.id} sample={sample} />)}
    </div>
  )
}
