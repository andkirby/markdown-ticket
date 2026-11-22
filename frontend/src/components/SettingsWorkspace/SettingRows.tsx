import type { Project } from '@mdt/shared/models/Project'
import type { MouseEventHandler } from 'react'
import type {
  DefaultView,
  MarkdownDensity,
} from '../../config/settingsPreferences'
import type { SettingEntry } from './catalog'
import type { useBrowserPreferences } from './useBrowserPreferences'
import type { useSettingsSession } from './useSettingsSession'
import { useState } from 'react'
import { TicketCardBadgeOptions } from '../../config/ticketCardBadges'
import { nuclearCacheClear } from '../../utils/cache'
import { BuildIdentityInfo } from '../SettingsModal/BuildIdentityInfo'
import { ReadAccessTokens } from '../SettingsModal/ReadAccessTokens'
import { ScalarField } from './ScalarField'
import { sharingModeLabels } from './sharingMode'
import { SharingSettings } from './SharingSettings'

function Toggle({
  label,
  checked,
  onChange,
  testId,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
  testId: string
}) {
  return (
    <label className="settings-workspace__toggle">
      <input
        type="checkbox"
        className="checkbox"
        aria-label={label}
        data-testid={testId}
        checked={checked}
        onChange={event => onChange(event.target.checked)}
      />
      <span>{checked ? 'On' : 'Off'}</span>
    </label>
  )
}

function BrowserControl({
  entry,
  preferences,
}: {
  entry: SettingEntry
  preferences: ReturnType<typeof useBrowserPreferences>
}) {
  const p = preferences
  switch (entry.key) {
    case 'theme':
      return (
        <div className="settings-action-row">
          {(['light', 'dark', 'system'] as const).map(mode => (
            <button
              className="settings-action-btn"
              key={mode}
              aria-pressed={p.themeMode === mode}
              data-testid={`settings-theme-${mode}`}
              onClick={() => p.setTheme(mode)}
            >
              {mode[0].toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>
      )
    case 'defaultView':
      return (
        <select
          className="settings-select"
          aria-label={entry.label}
          data-testid="settings-default-view"
          value={p.defaultView}
          onChange={event =>
            p.changeDefaultView(event.target.value as DefaultView)}
        >
          <option value="board">Board</option>
          <option value="epics">Epics</option>
          <option value="list">List</option>
        </select>
      )
    case 'markdownDensity':
      return (
        <select
          className="settings-select"
          aria-label={entry.label}
          data-testid="settings-markdown-density"
          value={p.markdownDensity}
          onChange={event =>
            p.changeMarkdownDensity(event.target.value as MarkdownDensity)}
        >
          <option value="compact">Compact</option>
          <option value="default">Default</option>
          <option value="comfortable">Comfortable</option>
        </select>
      )
    case 'pinRail':
      return (
        <Toggle
          label={entry.label}
          checked={p.pinRail}
          onChange={p.changePinRail}
          testId="settings-pin-rail"
        />
      )
    case 'eventHistory':
      return (
        <Toggle
          label={entry.label}
          checked={p.eventHistory}
          onChange={p.changeEventHistory}
          testId="settings-event-history"
        />
      )
    case 'badges':
      return (
        <div
          className="settings-workspace__badges"
          data-testid="settings-visible-card-badges"
        >
          {TicketCardBadgeOptions.map(option => (
            <label key={option.id} className="settings-checkbox-row">
              <input
                type="checkbox"
                className="checkbox"
                checked={p.badges.includes(option.id)}
                disabled={p.badges.length === 1 && p.badges.includes(option.id)}
                onChange={event =>
                  p.changeBadge(option.id, event.target.checked)}
                data-testid={`settings-visible-badge-${option.id}`}
              />
              {option.label}
            </label>
          ))}
        </div>
      )
    case 'cache':
      return (
        <button
          className="settings-action-btn"
          data-testid="settings-clear-cache"
          onClick={() => void nuclearCacheClear()}
        >
          Clear cache
        </button>
      )
    case 'accentRendering':
      return (
        <div className="settings-workspace__control">
          <Toggle
            label="Accent colors"
            checked={p.accents.accentEnabled ?? true}
            onChange={accentEnabled => p.accentPreference({ accentEnabled })}
            testId="toggle-accent-enabled"
          />
          <label className="settings-checkbox-row">
            <input
              type="checkbox"
              className="checkbox"
              data-testid="toggle-autocolor"
              checked={p.accents.autocolor ?? true}
              onChange={event =>
                p.accentPreference({ autocolor: event.target.checked })}
            />
            Automatic colors
          </label>
          <select
            className="settings-select"
            aria-label="Accent style"
            data-testid="accent-style-select"
            value={p.accents.accentStyle ?? 'gradient'}
            onChange={event =>
              p.accentPreference({
                accentStyle: event.target.value as
                | 'gradient'
                | 'flat'
                | 'plate',
              })}
          >
            <option value="gradient">Gradient</option>
            <option value="flat">Flat</option>
            <option value="plate">Plate</option>
          </select>
          {p.error && <p role="alert">{p.error}</p>}
        </div>
      )
  }
}

export function SettingControl({
  entry,
  browser,
  scalar,
  projects,
  project,
  onPins,
  onAccess,
  onEditProject,
  onUpdated,
  onEditorChange,
  autoOpen,
}: {
  entry: SettingEntry
  browser: ReturnType<typeof useBrowserPreferences>
  scalar: ReturnType<typeof useSettingsSession>
  projects: Project[]
  project?: Project | null
  onPins: () => void
  onAccess: () => void
  onEditProject?: MouseEventHandler<HTMLButtonElement>
  onUpdated?: () => void | Promise<void>
  onEditorChange: (open: boolean) => void
  autoOpen?: boolean
}) {
  switch (entry.control) {
    case 'browser':
      return <BrowserControl entry={entry} preferences={browser} />
    case 'boolean':
    case 'number':
      return (
        <ScalarField
          entry={entry}
          session={scalar.session}
          state={scalar.states[entry.key]}
        />
      )
    case 'pins':
      return (
        <button
          className="settings-action-btn"
          data-testid="settings-configure-pins"
          onClick={onPins}
        >
          Configure pinned tabs
        </button>
      )
    case 'sharing':
      return (
        project && (
          <SharingSettings
            key={project.project.code}
            autoEdit={autoOpen}
            project={project}
            onUpdated={onUpdated}
            onEditorChange={onEditorChange}
          />
        )
      )
    case 'access':
      return (
        <AccessControl projects={projects} onEditorChange={onEditorChange} />
      )
    case 'project':
      return project && (
        <div className="settings-workspace__compound">
          <dl className="settings-workspace__access-summary">
            <dt>Access level</dt>
            <dd>{sharingModeLabels[project.metadata?.sharing?.mode ?? 'private']}</dd>
          </dl>
          <div className="settings-action-row">
            <button type="button" className="settings-action-btn" disabled={!onEditProject} onClick={onEditProject}>
              Edit project details
            </button>
            <button type="button" className="settings-action-btn" onClick={onAccess}>
              Manage access
            </button>
          </div>
        </div>
      )
    case 'build':
      return <BuildIdentityInfo />
  }
}
function AccessControl({
  projects,
  onEditorChange,
}: {
  projects: Project[]
  onEditorChange: (open: boolean) => void
}) {
  const [origin, setOrigin] = useState('')
  return (
    <ReadAccessTokens
      focused
      projects={projects}
      linkOrigin={origin}
      onLinkOriginChange={setOrigin}
      onEditorChange={onEditorChange}
    />
  )
}
