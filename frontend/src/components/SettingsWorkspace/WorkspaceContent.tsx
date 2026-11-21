import type { ComponentProps, ReactNode, RefObject } from 'react'
import type { SettingEntry, SettingsCategory } from './catalog'
import { settingsCategories } from './catalog'
import { SettingControl } from './SettingRows'

type Props = Omit<ComponentProps<typeof SettingControl>, 'entry'> & {
  contentRef: RefObject<HTMLElement>
  results?: ReactNode
  entries: SettingEntry[]
  category: SettingsCategory
  query: string
  target: string | null
  owner: boolean
  onProjectChange: (code: string) => void
  onBackToIndex: () => void
  onBackToResults: () => void
}
export function WorkspaceContent({
  contentRef,
  results,
  entries,
  category,
  query,
  target,
  owner,
  scalar,
  browser,
  project,
  projects,
  onProjectChange,
  onBackToIndex,
  onBackToResults,
  onPins,
  onAccess,
  onEditProject,
  onUpdated,
  onEditorChange,
}: Props) {
  const heading = settingsCategories.find(item => item.id === category)!
  return (
    <main ref={contentRef} className="settings-workspace__content">
      <div className="settings-workspace__column">
        {results ?? (
          <>
            {query && target
              ? (
                  <button className="settings-action-btn" onClick={onBackToResults}>
                    ← Back to results
                  </button>
                )
              : (
                  <button
                    className="settings-workspace__category-back settings-action-btn"
                    onClick={onBackToIndex}
                  >
                    ← All categories
                  </button>
                )}
            <div className="settings-workspace__heading">
              <h1>{heading.label}</h1>
              <p>{heading.help}</p>
              <span>Choices save automatically. Compound editors use Apply.</span>
            </div>
            {category === 'projects' && owner && (
              <label className="settings-workspace__project-target">
                Project
                <select
                  className="settings-select"
                  aria-label="Settings project"
                  value={project?.project.code ?? ''}
                  onChange={event => onProjectChange(event.target.value)}
                >
                  {projects.map(item => (
                    <option key={item.project.code} value={item.project.code}>
                      {item.project.name}
                      {' '}
                      (
                      {item.project.code}
                      )
                    </option>
                  ))}
                </select>
              </label>
            )}
            {owner && scalar.loading && (
              <p role="status">Loading owner-managed settings…</p>
            )}
            {owner && scalar.loadError && (
              <div role="alert" className="settings-workspace__error">
                {scalar.loadError}
                <button
                  className="settings-action-btn"
                  onClick={() => void scalar.reload()}
                >
                  Retry loading settings
                </button>
              </div>
            )}
            {entries
              .filter(entry => entry.category === category)
              .map(entry => (
                <section
                  key={entry.key}
                  className="settings-workspace__card"
                  data-setting-key={entry.key}
                  data-highlighted={target === entry.key || undefined}
                  tabIndex={-1}
                  aria-labelledby={`label-${entry.key}`}
                >
                  <div className="settings-workspace__card-heading">
                    <label
                      className="settings-label"
                      id={`label-${entry.key}`}
                      htmlFor={`setting-${entry.key}`}
                    >
                      {entry.label}
                    </label>
                    <span className="settings-workspace__scope">
                      {entry.scope === 'Project'
                        ? `Project · ${project?.project.code}`
                        : entry.scope}
                    </span>
                  </div>
                  <div className="settings-workspace__row">
                    <p className="settings-desc">{entry.help}</p>
                    <SettingControl
                      entry={entry}
                      autoOpen={target === entry.key}
                      browser={browser}
                      scalar={scalar}
                      project={project}
                      projects={projects}
                      onPins={onPins}
                      onAccess={onAccess}
                      onEditProject={onEditProject}
                      onUpdated={onUpdated}
                      onEditorChange={onEditorChange}
                    />
                  </div>
                </section>
              ))}
            {!entries.some(entry => entry.category === category) && (
              <p>These settings are managed by the owner.</p>
            )}
          </>
        )}
      </div>
    </main>
  )
}
