import type { ConfigSelectorDescriptor } from '../../config/configApiClient'

export const settingsCategories = [
  {
    id: 'general',
    label: 'General',
    help: 'Starting views and project navigation.',
  },
  {
    id: 'appearance',
    label: 'Appearance',
    help: 'Theme, ticket cards and project colors.',
  },
  {
    id: 'reading',
    label: 'Board & reading',
    help: 'Pinned documents and reading comfort.',
  },
  {
    id: 'links',
    label: 'Links & previews',
    help: 'Automatic links and hover previews.',
  },
  {
    id: 'projects',
    label: 'Projects',
    help: 'Details and current access for a specific project.',
  },
  { id: 'access', label: 'Access', help: 'Project visibility, share links and named read access.' },
  {
    id: 'system',
    label: 'System',
    help: 'Discovery, updates and troubleshooting.',
  },
] as const
export type SettingsCategory = (typeof settingsCategories)[number]['id']
export interface SettingEntry {
  key: string
  label: string
  help: string
  category: SettingsCategory
  scope: string
  control:
    | 'browser'
    | 'boolean'
    | 'number'
    | 'accent'
    | 'pins'
    | 'sharing'
    | 'access'
    | 'project'
    | 'build'
  keywords?: string
  descriptor?: ConfigSelectorDescriptor
}
function browser(
  key: string,
  label: string,
  help: string,
  category: SettingsCategory,
  keywords = '',
): SettingEntry {
  return {
    key,
    label,
    help,
    category,
    scope: 'This browser',
    control: 'browser',
    keywords,
  }
}
const browserEntries = [
  browser(
    'defaultView',
    'Default view',
    'Open this view when navigating to a project.',
    'general',
  ),
  browser(
    'theme',
    'Theme',
    'Choose light, dark, or the system appearance.',
    'appearance',
  ),
  browser(
    'accentRendering',
    'Project accent rendering',
    'Choose how colors appear on project cards and chips.',
    'appearance',
    'autocolor gradient flat plate',
  ),
  browser(
    'pinRail',
    'Pin rail',
    'Show the pinned-tickets rail for quick access.',
    'reading',
  ),
  browser(
    'badges',
    'Visible card badges',
    'Choose the badges shown on ticket cards. Keep at least one.',
    'appearance',
    'status priority type phase relationships',
  ),
  browser(
    'markdownDensity',
    'Markdown text size',
    'Adjust rendered ticket and document text size.',
    'reading',
    'Markdown density compact comfortable',
  ),
  browser(
    'eventHistory',
    'Event history',
    'Show the SSE event history panel.',
    'system',
    'advanced troubleshooting',
  ),
  browser(
    'cache',
    'Cache',
    'Clear cached browser data and reload.',
    'system',
    'troubleshooting',
  ),
]
// Presentation only: identity, exposure and validation come from descriptors/contracts.
const backendEntries: Array<
  [string, string, string, SettingsCategory, 'boolean' | 'number']
> = [
  [
    'ui.projectSelector.visibleCount',
    'Visible projects',
    'Number of projects shown in the navigation rail.',
    'general',
    'number',
  ],
  [
    'ui.projectSelector.compactInactive',
    'Compact inactive projects',
    'Use compact chips for inactive projects.',
    'general',
    'boolean',
  ],
  [
    'ui.ticketKey.typeIconNearKey',
    'Type icon beside ticket key',
    'Show the ticket type icon beside its key.',
    'appearance',
    'boolean',
  ],
  [
    'ui.ticketKey.typeIconInBadge',
    'Type icon in badge',
    'Include the type icon in ticket badges.',
    'appearance',
    'boolean',
  ],
  [
    'links.enableAutoLinking',
    'Automatic linking',
    'Recognize ticket and document references in Markdown.',
    'links',
    'boolean',
  ],
  [
    'links.enableTicketLinks',
    'Ticket links',
    'Link recognized ticket keys.',
    'links',
    'boolean',
  ],
  [
    'links.enableDocumentLinks',
    'Document links',
    'Link references to repository documents.',
    'links',
    'boolean',
  ],
  [
    'links.enableHoverPreviews',
    'Hover previews',
    'Preview linked tickets and documents on hover.',
    'links',
    'boolean',
  ],
  [
    'links.linkValidation',
    'Validate links',
    'Check recognized references before showing links.',
    'links',
    'boolean',
  ],
  [
    'discovery.autoDiscover',
    'Discover projects automatically',
    'Find projects in the configured discovery locations.',
    'system',
    'boolean',
  ],
  [
    'updates.enabled',
    'Stable release checks',
    'Allow anonymous checks for official stable releases.',
    'system',
    'boolean',
  ],
]

export function permittedSettings(
  owner: boolean,
  descriptors: ConfigSelectorDescriptor[],
  hasProject: boolean,
): SettingEntry[] {
  const entries = [...browserEntries]
  if (!owner)
    return entries
  for (const [key, label, help, category, control] of backendEntries) {
    const descriptor = descriptors.find(item => item.selector === key)
    if (
      !descriptor
      || !['editable', 'readOnly'].includes(descriptor.exposure)
      || !['user', 'global'].includes(descriptor.scope)
    ) {
      continue
    }
    entries.push({
      key,
      label,
      help,
      category,
      control,
      scope: 'All projects',
      keywords: key,
      descriptor,
    })
  }
  entries.push(
    {
      key: 'projectAccent',
      label: 'Custom project colors',
      help: 'Personal project colors on this installation.',
      category: 'appearance',
      scope: 'Personal · this installation',
      control: 'accent',
    },
    {
      key: 'build',
      label: 'Build identity',
      help: 'Identify the running frontend and backend artifacts.',
      category: 'system',
      scope: 'Owner managed',
      control: 'build',
    },
  )
  const pins = descriptors.find(
    item => item.selector === 'ui.reader.pinnedDocuments',
  )
  if (pins && pins.exposure === 'editable' && pins.scope === 'user') {
    entries.push({
      key: pins.selector,
      label: 'Pinned ticket documents',
      help: 'Configure the ordered document tabs in both reader panes.',
      category: 'reading',
      scope: 'All projects',
      control: 'pins',
      keywords: 'pinned tabs reader ticket documents',
    })
  }
  if (hasProject) {
    entries.push(
      {
        key: 'projectDetails',
        label: 'Project details',
        help: 'Edit project metadata and review who can access it.',
        category: 'projects',
        scope: 'Project',
        control: 'project',
      },
      {
        key: 'sharing',
        label: 'Project access',
        help: 'Visibility, share links and named access.',
        category: 'access',
        scope: 'Project',
        control: 'sharing',
      },
    )
  }
  entries.push({
    key: 'namedAccess',
    label: 'Named read access',
    help: 'Manage existing grants, create read access and generate invitations.',
    category: 'access',
    scope: 'Owner managed',
    control: 'access',
  })
  return entries
}

export function searchSettings(
  entries: SettingEntry[],
  query: string,
  scope = '',
): SettingEntry[] {
  const term = query.trim().toLocaleLowerCase()
  const ranked = entries
    .filter(entry => !scope || entry.scope === scope)
    .map((entry, order) => {
      const label = entry.label.toLocaleLowerCase()
      const key = entry.key.toLocaleLowerCase()
      const category = settingsCategories.find(
        item => item.id === entry.category,
      )!.label
      const text
        = `${label} ${key} ${entry.help} ${category} ${entry.keywords ?? ''}`.toLocaleLowerCase()
      const score
        = label === term || key === term ? 0 : label.startsWith(term) ? 1 : 2
      return {
        entry,
        order,
        score,
        matches: term.split(/\s+/u).every(word => text.includes(word)),
      }
    })
  return ranked
    .filter(item => item.matches)
    .sort((a, b) => a.score - b.score || a.order - b.order)
    .map(item => item.entry)
}

export function isSettingsCategory(
  value: string | null,
): value is SettingsCategory {
  return settingsCategories.some(category => category.id === value)
}

export function isWorkspaceScalar(key: string): boolean {
  return backendEntries.some(entry => entry[0] === key)
}

export function scalarCategory(key: string): SettingsCategory {
  if (key.startsWith('accent:'))
    return 'appearance'
  return backendEntries.find(entry => entry[0] === key)?.[3] ?? 'general'
}

export function resolveSettingTarget(
  entries: SettingEntry[],
  target?: string | null,
) {
  if (!target)
    return undefined
  const accent = target.startsWith('accent:')
  const key = accent ? 'projectAccent' : target
  const entry = entries.find(item => item.key === key)
  return entry
    ? { entry, projectCode: accent ? target.slice(7) : undefined }
    : undefined
}
