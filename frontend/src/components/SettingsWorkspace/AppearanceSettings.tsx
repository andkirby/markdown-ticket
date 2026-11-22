import type { Project } from '@mdt/shared/models/Project'
import type { ReactNode } from 'react'
import type { Ticket } from '../../types'
import type { ProjectWithSelectorState } from '../ProjectSelector/types'
import type { SettingEntry } from './catalog'
import type { useBrowserPreferences } from './useBrowserPreferences'
import type { useSettingsSession } from './useSettingsSession'
import { useState } from 'react'
import { ProjectSelectorCard } from '../ProjectSelector/ProjectSelectorCard'
import { ProjectSelectorChip } from '../ProjectSelector/ProjectSelectorChip'
import TicketCard from '../TicketCard'
import { AccentControl } from './AccentControl'

const sampleTicket: Ticket = {
  code: 'DEMO-101',
  title: 'Prepare the next release',
  status: 'In Progress',
  priority: 'High',
  type: 'Feature Enhancement',
  phaseEpic: 'Release',
  dateCreated: null,
  lastModified: null,
  content: '',
  filePath: '',
  refs: ['work:DEMO-42'],
  relatedTickets: ['DEMO-102'],
  dependsOn: ['DEMO-103'],
  blocks: ['DEMO-104'],
  inWorktree: true,
}

const sampleProject: Project = {
  id: 'demo',
  project: {
    id: 'demo',
    code: 'DEMO',
    name: 'Release planning',
    description: 'Track the next release.',
    active: true,
    path: '',
    configFile: '',
    ticketsPath: '',
    repository: '',
  },
  metadata: { dateRegistered: '', lastAccessed: '', version: '' },
}

const colorKeys = new Set(['accentRendering', 'projectAccent'])

export function AppearanceSettings({ entries, project, projects, browser, scalar, renderSetting }: {
  entries: SettingEntry[]
  project?: Project | null
  projects: Project[]
  browser: ReturnType<typeof useBrowserPreferences>
  scalar: ReturnType<typeof useSettingsSession>
  renderSetting: (entry: SettingEntry, control?: ReactNode) => ReactNode
}) {
  const [chosenCode, setChosenCode] = useState('')
  const colorTarget = projects.find(item => item.project.code === chosenCode) ?? project ?? projects[0]
  const code = colorTarget?.project.code ?? ''
  const customColor = scalar.getProjectAccent(code)
  const previewProject: ProjectWithSelectorState = {
    ...(colorTarget ?? sampleProject),
    selectorState: { favorite: false, count: 0, lastUsedAt: null, accent: customColor },
    favorite: false,
    count: 0,
    lastUsedAt: null,
  }
  const projectPreviewProps = {
    project: previewProject,
    accentEnabled: browser.accents.accentEnabled,
    accentStyle: browser.accents.accentStyle,
    autocolor: browser.accents.autocolor,
    hasAccent: customColor !== undefined,
  }
  const theme = entries.find(entry => entry.key === 'theme')
  const cardSettings = entries.filter(entry => entry.key !== 'theme' && !colorKeys.has(entry.key))
  const colorSettings = entries.filter(entry => colorKeys.has(entry.key))

  return (
    <>
      {theme && renderSetting(theme)}
      <section className="settings-workspace__feature" aria-labelledby="settings-project-navigation">
        <h2 id="settings-project-navigation">Project navigation</h2>
        <div className="settings-workspace__preview-grid">
          <div className="settings-workspace__preview settings-workspace__preview--live">
            <figure className="settings-workspace__project-preview" aria-labelledby="settings-project-card-preview">
              <figcaption id="settings-project-card-preview">Project card</figcaption>
              <ProjectSelectorCard {...projectPreviewProps} isActive={false} showDescription />
            </figure>
            <figure className="settings-workspace__project-preview" aria-labelledby="settings-project-chip-preview">
              <figcaption id="settings-project-chip-preview">Project chip</figcaption>
              <ProjectSelectorChip {...projectPreviewProps} />
            </figure>
          </div>
          <div className="settings-workspace__settings-stack">
            {colorSettings.map(entry => renderSetting(
              entry,
              entry.control === 'accent'
                ? (
                    code
                      ? <AccentControl projects={projects} code={code} onCodeChange={setChosenCode} preferences={scalar} />
                      : <p className="settings-desc">Add a project to set a custom color.</p>
                  )
                : undefined,
            ))}
          </div>
        </div>
      </section>
      <section className="settings-workspace__feature" aria-labelledby="settings-ticket-cards">
        <h2 id="settings-ticket-cards">Ticket cards</h2>
        <div className="settings-workspace__preview-grid">
          <section className="settings-workspace__preview settings-workspace__preview--live" aria-labelledby="settings-ticket-card-preview">
            <h3 id="settings-ticket-card-preview">Ticket card preview</h3>
            <TicketCard ticket={sampleTicket} preview />
          </section>
          <div className="settings-workspace__settings-stack">
            {cardSettings.map(entry => renderSetting(entry))}
          </div>
        </div>
      </section>
    </>
  )
}
