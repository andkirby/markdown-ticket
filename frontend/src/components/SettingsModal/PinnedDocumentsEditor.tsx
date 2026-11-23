import { ArrowDown, ArrowUp, ChevronDown, GripVertical, Plus, Trash2 } from 'lucide-react'
import { readerPinLabel } from '../TicketViewer/readerPinMatches'
import { Tab, TabRow } from '../ui/Tab'
import { usePinnedDocumentDrag } from './usePinnedDocumentDrag'

export interface DraftRow { id: number, path: string, label: string }

function PinRow({ row, index, total, onEdit, onMove, onRemove, drag }: {
  row: DraftRow
  index: number
  total: number
  onEdit: (field: 'path' | 'label', value: string) => void
  onMove: (offset: number) => void
  onRemove: () => void
  drag: ReturnType<typeof usePinnedDocumentDrag>
}) {
  return (
    <li
      className="reader-pins__row"
      data-testid="reader-pin-row"
      data-dragging={drag.activeId === row.id || undefined}
      onDragEnter={drag.enter}
      onDragOver={event => drag.over(row.id, event)}
      onDrop={drag.drop}
    >
      <button
        type="button"
        draggable
        className="reader-pins__icon reader-pins__drag"
        aria-label={`Drag document ${index + 1} to reorder`}
        title="Drag to reorder"
        onDragStart={event => drag.start(row.id, event)}
        onDragEnd={drag.cancel}
      >
        <GripVertical aria-hidden="true" />
      </button>
      <div className="reader-pins__fields">
        <input className="reader-pins__input" aria-label={`Document ${index + 1} path`} placeholder="Document path" value={row.path} onChange={event => onEdit('path', event.target.value)} />
        <input className="reader-pins__input" aria-label={`Document ${index + 1} short label`} placeholder="Short label (optional)" value={row.label} onChange={event => onEdit('label', event.target.value)} />
      </div>
      <div className="reader-pins__row-actions">
        <button type="button" className="reader-pins__icon" disabled={index === 0} onClick={() => onMove(-1)} aria-label={`Move document ${index + 1} up`} title="Move up"><ArrowUp aria-hidden="true" /></button>
        <button type="button" className="reader-pins__icon" disabled={index === total - 1} onClick={() => onMove(1)} aria-label={`Move document ${index + 1} down`} title="Move down"><ArrowDown aria-hidden="true" /></button>
        <button type="button" className="reader-pins__icon" onClick={onRemove} aria-label={`Remove document ${index + 1}`} title="Remove"><Trash2 aria-hidden="true" /></button>
      </div>
    </li>
  )
}

export function PinnedDocumentsEditor({ commitLabel = 'Save pins', allowCancel = false, rows, dirty, saving, error, message, onEdit, onMove, onAdd, onDefaults, onCancel, onSave }: {
  commitLabel?: string
  allowCancel?: boolean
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
  const drag = usePinnedDocumentDrag(rows, onMove)
  return (
    <fieldset className="reader-pins__editor" disabled={saving} aria-label="Edit pinned ticket documents">
      <p className="settings-desc">Use a file path or a family such as architecture* (all document formats) or architecture*.md (Markdown). Groups include dotted companions and folder files; the first pin claims overlaps.</p>
      <ol className="reader-pins__list">
        {drag.rows.map((row, index) => (
          <PinRow
            key={row.id}
            row={row}
            index={index}
            total={rows.length}
            onEdit={(field, value) => onEdit(rows.map(item => item.id === row.id ? { ...item, [field]: value } : item))}
            onMove={offset => onMove(row.id, index + offset)}
            onRemove={() => onEdit(rows.filter(item => item.id !== row.id))}
            drag={drag}
          />
        ))}
      </ol>
      <button type="button" className="settings-action-btn" onClick={onAdd}>
        <Plus className="settings-icon" aria-hidden="true" />
        Add document
      </button>
      <TabRow flow="wrap" aria-label="Pinned tab preview">
        <Tab preview data-state="active">Main</Tab>
        {drag.rows.map(row => (
          <Tab key={row.id} preview title={row.path} suffix={row.path.includes('*') && <ChevronDown />}>
            {row.label.trim() || readerPinLabel(row.path) || 'Document'}
          </Tab>
        ))}
      </TabRow>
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
        <button type="button" className="settings-action-btn" disabled={!dirty && !allowCancel} onClick={onCancel}>Cancel</button>
        <button type="button" className="settings-action-btn reader-pins__save" disabled={!dirty || saving} onClick={onSave}>{saving ? 'Saving…' : commitLabel}</button>
      </div>
    </fieldset>
  )
}
