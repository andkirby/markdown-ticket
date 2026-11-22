import type { ProjectSharingModeValue } from '@mdt/shared/models/Project'
import { FocusedEditor } from './FocusedEditor'
import { sharingModeLabels } from './sharingMode'

export function SharingEditor({
  code,
  rotation,
  mode,
  error,
  saving,
  onChange,
  onClose,
  onApply,
}: {
  code: string
  rotation: boolean
  mode: ProjectSharingModeValue
  error: string | null
  saving: boolean
  onChange: (mode: ProjectSharingModeValue) => void
  onClose: () => void
  onApply: () => void
}) {
  return (
    <FocusedEditor
      title={`${rotation ? 'Rotate share link' : 'Project access'} · ${code}`}
      onClose={onClose}
    >
      {rotation
        ? (
            <p>
              The existing share link will stop working. Generate a new link for
              {' '}
              {code}
              ?
            </p>
          )
        : (
            <>
              <p
                className="settings-desc"
                data-testid="settings-sharing-info"
                aria-label="Project access mode details"
              >
                Private hides the project. Unlisted creates a direct read-only link.
                Public also lists it for anonymous visitors.
              </p>
              <label className="settings-label" htmlFor="settings-sharing-mode">
                Project access
              </label>
              <select
                id="settings-sharing-mode"
                data-testid="settings-sharing-mode"
                className="settings-select"
                value={mode}
                disabled={saving}
                onChange={event => onChange(event.target.value as ProjectSharingModeValue)}
              >
                {Object.entries(sharingModeLabels).map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </>
          )}
      {error && <p role="alert">{error}</p>}
      <div className="settings-workspace__editor-actions">
        <button
          className="settings-action-btn"
          disabled={saving}
          onClick={onClose}
        >
          Cancel
        </button>
        <button
          className="settings-action-btn"
          data-testid="settings-save-sharing"
          disabled={saving}
          onClick={onApply}
        >
          {saving ? 'Applying…' : rotation ? 'Rotate link' : 'Apply'}
        </button>
      </div>
    </FocusedEditor>
  )
}
