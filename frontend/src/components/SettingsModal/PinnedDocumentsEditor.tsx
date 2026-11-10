import { ArrowDown, ArrowUp, GripVertical, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { ticketRelativeDocumentLabel } from '../TicketViewer/ticketReferencePaths'

export interface DraftRow { id: number, path: string, label: string }
const DRAG_TYPE = 'application/x-mdt-reader-pin'

function PinRow({ row, index, total, onEdit, onMove, onRemove, onDrop }: {
  row: DraftRow
  index: number
  total: number
  onEdit: (field: 'path' | 'label', value: string) => void
  onMove: (offset: number) => void
  onRemove: () => void
  onDrop: (id: number) => void
}) {
  const [dropTarget, setDropTarget] = useState(false)
  return (
    <li
      className="reader-pins__row"
      data-testid="reader-pin-row"
      data-drop-target={dropTarget || undefined}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes(DRAG_TYPE)) {
          event.preventDefault()
          setDropTarget(true)
        }
      }}
      onDragLeave={() => setDropTarget(false)}
      onDrop={(event) => {
        event.preventDefault()
        setDropTarget(false)
        const id = event.dataTransfer.getData(DRAG_TYPE)
        if (id !== '')
          onDrop(Number(id))
      }}
    >
      <button
        type="button"
        draggable
        className="reader-pins__icon reader-pins__drag"
        aria-label={`Drag document ${index + 1} to reorder`}
        title="Drag to reorder"
        onDragStart={(event) => {
          event.dataTransfer.setData(DRAG_TYPE, String(row.id))
          // The board's HTML5 backend cancels unregistered, non-native drags.
          // A standard text representation keeps this local editor drag native.
          event.dataTransfer.setData('text/plain', String(row.id))
          event.dataTransfer.effectAllowed = 'move'
        }}
      >
        <GripVertical aria-hidden="true" />
      </button>
      <div className="reader-pins__fields">
        <label className="reader-pins__field">
          Document path
          <input className="reader-pins__input" aria-label={`Document ${index + 1} path`} placeholder="requirements.md" value={row.path} onChange={event => onEdit('path', event.target.value)} />
        </label>
        <label className="reader-pins__field">
          Short label (optional)
          <input className="reader-pins__input" aria-label={`Document ${index + 1} short label`} placeholder="Use filename" value={row.label} onChange={event => onEdit('label', event.target.value)} />
        </label>
      </div>
      <div className="reader-pins__row-actions">
        <button type="button" className="reader-pins__icon" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move document ${index + 1} up`} title="Move up"><ArrowUp aria-hidden="true" /></button>
        <button type="button" className="reader-pins__icon" disabled={index === total - 1} onClick={() => onMove(1)} aria-label={`Move document ${index + 1} down`} title="Move down"><ArrowDown aria-hidden="true" /></button>
        <button type="button" className="reader-pins__icon" onClick={onRemove} aria-label={`Remove document ${index + 1}`} title="Remove"><Trash2 aria-hidden="true" /></button>
      </div>
    </li>
  )
}

export function PinnedDocumentsEditor({ rows, dirty, saving, error, message, onEdit, onMove, onAdd, onDefaults, onCancel, onSave }: {
  rows: DraftRow[]
  dirty: boolean
  saving: boolean
  error: string | null
  message: string | null
  onEdit: (rows: DraftRow[]) => void
  onMove: (id: number, target: number) => void
  onAdd: () => void
  onDefaults: () => void
  onCancel: () => void
  onSave: () => void
}) {
  return (
    <fieldset className="reader-pins__editor" disabled={saving} aria-label="Edit pinned ticket documents">
      <ol className="reader-pins__list">
        {rows.map((row, index) => (
          <PinRow
            key={row.id}
            row={row}
            index={index}
            total={rows.length}
            onEdit={(field, value) => onEdit(rows.map(item => item.id === row.id ? { ...item, [field]: value } : item))}
            onMove={offset => onMove(row.id, index + offset)}
            onRemove={() => onEdit(rows.filter(item => item.id !== row.id))}
            onDrop={id => onMove(id, index)}
          />
        ))}
      </ol>
      <button type="button" className="settings-action-btn" onClick={onAdd}>
        <Plus className="settings-icon" aria-hidden="true" />
        Add document
      </button>
      <div className="reader-pins__preview" aria-label="Pinned tab preview">
        <span>Main</span>
        {rows.map(row => <span key={row.id} title={row.path}>{row.label.trim() || ticketRelativeDocumentLabel(row.path) || 'Document'}</span>)}
      </div>
      {error && <p role="alert" className="reader-pins__error">{error}</p>}
      {message && <p role="status" className="settings-desc">{message}</p>}
      <div className="reader-pins__actions">
        <button
          type="button"
          className="settings-action-btn"
          onClick={onDefaults}
        >
          Restore defaults
        </button>
        <button type="button" className="settings-action-btn" disabled={!dirty} onClick={onCancel}>Cancel</button>
        <button type="button" className="settings-action-btn reader-pins__save" disabled={!dirty || saving} onClick={onSave}>{saving ? 'Saving…' : 'Save pins'}</button>
      </div>
    </fieldset>
  )
}
