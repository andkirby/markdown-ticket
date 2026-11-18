interface Props {
  name: string
  expiryDays: string
  selectedProjects: string[]
  projectOptions: Array<{ code: string, name: string }>
  status: 'idle' | 'saving' | 'error'
  blocked?: boolean
  onName: (value: string) => void
  onExpiry: (value: string) => void
  onProject: (code: string, checked: boolean) => void
  onCreate: () => void
}
export function ReadAccessCreation({
  name,
  expiryDays,
  selectedProjects,
  projectOptions,
  status,
  blocked = false,
  onName,
  onExpiry,
  onProject,
  onCreate,
}: Props) {
  return (
    <>
      <div className="settings-section token-grid">
        <input
          data-testid="sharing-named-access-name-input"
          value={name}
          onChange={event => onName(event.target.value)}
          className="settings-input"
          placeholder="Name"
        />
        <input
          data-testid="sharing-named-access-expiry-input"
          value={expiryDays}
          onChange={event => onExpiry(event.target.value)}
          className="settings-input"
          inputMode="numeric"
          aria-label="Expiry days"
        />
      </div>

      <div className="settings-checkbox-list">
        {projectOptions.map(project => (
          <label key={project.code} className="settings-checkbox-row">
            <input
              type="checkbox"
              data-testid={`sharing-named-access-project-${project.code}`}
              checked={selectedProjects.includes(project.code)}
              onChange={event =>
                onProject(project.code, event.target.checked)}
              className="checkbox"
            />
            <span>{project.code}</span>
          </label>
        ))}
      </div>

      <button
        data-testid="sharing-create-named-access"
        type="button"
        onClick={onCreate}
        disabled={
          blocked
          || status === 'saving'
          || !name.trim()
          || selectedProjects.length === 0
        }
        className="settings-action-btn settings-section"
      >
        {status === 'saving' ? 'Creating...' : 'Create'}
      </button>
      {status === 'error' && (
        <p className="settings-desc text-destructive">
          Read access was not created.
        </p>
      )}
    </>
  )
}
