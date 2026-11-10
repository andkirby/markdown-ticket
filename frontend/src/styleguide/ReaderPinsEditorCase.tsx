import type { DraftRow } from '../components/SettingsModal/PinnedDocumentsEditor'
import { READER_PINNED_DOCUMENTS_DEFAULTS, ReaderPinnedDocumentsSchema } from '@mdt/domain-contracts'
import { useRef, useState } from 'react'
import { PinnedDocumentsEditor } from '../components/SettingsModal/PinnedDocumentsEditor'
import { getReaderPinnedDocuments, setReaderPinnedDocuments } from '../config/readerPinnedDocuments'

/** Local data adapter only: the editor and its styles are the production view. */
export function ReaderPinsEditorCase() {
  const initial = () => getReaderPinnedDocuments().map((entry, id) => ({ id, path: entry.path, label: entry.label ?? '' }))
  const [rows, setRows] = useState<DraftRow[]>(initial)
  const [dirty, setDirty] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [failNext, setFailNext] = useState(false)
  const nextIdRef = useRef(rows.length)
  const edit = (next: DraftRow[]) => {
    setRows(next)
    setDirty(true)
    setError(null)
    setMessage(null)
  }
  return (
    <section className="settings-group reader-pins" aria-label="Preview pinned document editor">
      <h3 className="settings-label">Pinned ticket documents · local preview</h3>
      <p className="settings-desc">Drag, move, label, add or remove. Save updates the samples below without writing user.toml.</p>
      <label className="settings-desc">
        <input type="checkbox" checked={failNext} onChange={event => setFailNext(event.target.checked)} />
        {' '}
        Simulate next Save failure
      </label>
      <PinnedDocumentsEditor
        rows={rows}
        dirty={dirty}
        saving={false}
        error={error}
        message={message}
        onEdit={edit}
        onMove={(id, target) => {
          const next = [...rows]
          next.splice(target, 0, ...next.splice(next.findIndex(row => row.id === id), 1))
          edit(next)
        }}
        onAdd={() => edit([...rows, { id: nextIdRef.current++, path: '', label: '' }])}
        onDefaults={() => edit(READER_PINNED_DOCUMENTS_DEFAULTS.map(entry => ({ id: nextIdRef.current++, path: entry.path, label: '' })))}
        onCancel={() => {
          setRows(initial())
          setDirty(false)
          setError(null)
          setMessage(null)
        }}
        onSave={() => {
          const result = ReaderPinnedDocumentsSchema.safeParse(rows.map(({ path, label }) => ({ path, label })))
          if (!result.success || failNext) {
            setError(failNext ? 'Preview save failed. Your draft is kept; try again.' : result.error!.issues[0].message)
            setFailNext(false)
            return
          }
          setReaderPinnedDocuments(result.data)
          setDirty(false)
          setMessage('Saved to this preview only.')
        }}
      />
    </section>
  )
}
