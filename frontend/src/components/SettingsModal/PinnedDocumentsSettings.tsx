import type { ReaderPinnedDocument } from '@mdt/domain-contracts'
import type { DraftRow } from './PinnedDocumentsEditor'
import {
  READER_PINNED_DOCUMENTS_DEFAULTS,
  ReaderPinnedDocumentsSchema,
} from '@mdt/domain-contracts'
import { useEffect, useRef, useState } from 'react'
import { applyConfig } from '../../config/configApiClient'
import {
  getReaderPinnedDocuments,
  getReaderPinsAccessGeneration,
  READER_PINS_SELECTOR,
  setReaderPinnedDocuments,
  useReaderPinnedDocuments,
} from '../../config/readerPinnedDocuments'
import { useBackendConfig } from '../../hooks/useBackendConfig'
import { PinnedDocumentsEditor } from './PinnedDocumentsEditor'

function draftRows(entries: readonly ReaderPinnedDocument[]): DraftRow[] {
  return entries.map((entry, id) => ({
    id,
    path: entry.path,
    label: entry.label ?? '',
  }))
}

export function PinnedDocumentsSettings({
  enabled,
  autoFocus = false,
  onCancel,
  onApplied,
  commitLabel,
}: {
  enabled: boolean
  autoFocus?: boolean
  onCancel?: () => void
  onApplied?: () => void
  commitLabel?: string
}) {
  const pins = useReaderPinnedDocuments()
  const { selectors, loading, loadError, reload } = useBackendConfig(enabled)
  const configuration = selectors.find(
    item => item.selector === READER_PINS_SELECTOR,
  )
  const [rows, setRows] = useState(() => draftRows(pins))
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const mountedRef = useRef(true)
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
    }
  }, [])

  const nextIdRef = useRef(pins.length)
  const dirtyRef = useRef(false)
  const sectionRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (!enabled || !configuration || dirtyRef.current)
      return
    const parsed = ReaderPinnedDocumentsSchema.safeParse(configuration.value)
    if (!parsed.success)
      return
    setReaderPinnedDocuments(parsed.data)
    setRows(draftRows(parsed.data))
    nextIdRef.current = parsed.data.length
  }, [configuration, enabled])

  useEffect(() => {
    if (!autoFocus)
      return
    sectionRef.current?.scrollIntoView?.({ block: 'nearest' })
    sectionRef.current?.focus()
  }, [autoFocus])

  function edit(next: DraftRow[]) {
    if (saving)
      return
    dirtyRef.current = true
    setDirty(true)
    setRows(next)
    setError(null)
    setMessage(null)
  }

  function move(id: number, target: number) {
    const from = rows.findIndex(row => row.id === id)
    if (from < 0 || target < 0 || target >= rows.length || from === target)
      return
    const next = [...rows]
    next.splice(target, 0, ...next.splice(from, 1))
    edit(next)
  }

  function cancel() {
    dirtyRef.current = false
    setDirty(false)
    const current = getReaderPinnedDocuments()
    setRows(draftRows(current))
    nextIdRef.current = current.length
    setError(null)
    setMessage(null)
    onCancel?.()
  }

  async function save() {
    if (saving)
      return
    const parsed = ReaderPinnedDocumentsSchema.safeParse(
      rows.map(({ path, label }) => ({ path, label })),
    )
    if (!parsed.success) {
      const issue = parsed.error.issues[0]
      setError(`Document ${Number(issue.path[0]) + 1}: ${issue.message}`)
      return
    }
    setSaving(true)
    setError(null)
    const access = getReaderPinsAccessGeneration()
    try {
      const result = await applyConfig(READER_PINS_SELECTOR, parsed.data)
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      if (!setReaderPinnedDocuments(result.effective, access)) {
        setError(
          'The saved configuration could not be applied. Reopen Settings to refresh it. Your draft is kept.',
        )
        return
      }
      dirtyRef.current = false
      setDirty(false)
      setRows(draftRows(getReaderPinnedDocuments()))
      setMessage('Saved. Both reader panes use these pins.')
      if (mountedRef.current)
        onApplied?.()
    }
    catch (failure) {
      setError(
        failure instanceof Error
          ? failure.message
          : 'Could not save. Your draft is kept; try again.',
      )
    }
    finally {
      setSaving(false)
    }
  }

  const unavailable
    = loadError
      || (!loading && !configuration
        ? 'Pinned document settings could not be loaded.'
        : null)
  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      className="settings-group reader-pins"
      aria-labelledby="reader-pins-title"
      data-testid="reader-pins-settings"
    >
      <h3 id="reader-pins-title" className="settings-label">
        Ticket reader
      </h3>
      <h4 className="settings-label">Pinned ticket documents</h4>
      <p className="settings-desc">
        Across all projects. Main is always available; missing files are
        skipped.
      </p>
      {!enabled && (
        <p className="settings-desc">
          Pins are managed by the owner. This reader uses the default pins.
        </p>
      )}
      {enabled && loading && (
        <p role="status" className="settings-desc">
          Loading pinned documents…
        </p>
      )}
      {enabled && unavailable && (
        <div className="reader-pins__error" role="alert">
          {unavailable}
          <button
            type="button"
            className="settings-action-btn"
            onClick={() => void reload()}
          >
            Retry loading
          </button>
        </div>
      )}
      {enabled && !loading && !unavailable && (
        <PinnedDocumentsEditor
          commitLabel={commitLabel}
          allowCancel={!!onCancel}
          rows={rows}
          dirty={dirty}
          saving={saving}
          error={error}
          message={message}
          onEdit={edit}
          onMove={move}
          onAdd={() =>
            edit([...rows, { id: nextIdRef.current++, path: '', label: '' }])}
          onDefaults={() => {
            const next = draftRows(READER_PINNED_DOCUMENTS_DEFAULTS)
            nextIdRef.current = next.length
            edit(next)
          }}
          onCancel={cancel}
          onSave={() => void save()}
        />
      )}
    </section>
  )
}
