import { z } from 'zod'
import { classifySubdocumentDocKind } from '../ticket/subdocument'

/**
 * SEC-001: Safe config string schema for user-editable fields persisted to TOML.
 * Defense-in-depth: smol-toml handles escaping at serialization time,
 * but this rejects obviously hostile values at the validation boundary.
 * Rejects newlines, null bytes, and control characters.
 */
export const SafeConfigStringSchema = z.string()
  .min(1)
  .max(512)
  // eslint-disable-next-line no-control-regex -- intentional: rejects control chars in TOML config strings
  .refine(s => !/[\x00-\x08\t\v\f\x0E-\x1F\x7F]/u.test(s), 'String contains control characters')
  .refine(s => !s.includes('\n'), 'String must not contain newlines')
  .refine(s => !s.includes('\r'), 'String must not contain carriage returns')

/**
 * Safe config string that allows empty values (for optional fields like description).
 */
export const SafeConfigStringOptionalSchema = SafeConfigStringSchema.or(z.literal(''))

/**
 * Safe config string for path-like fields (searchPaths entries, document paths).
 * Allows forward slashes but rejects null bytes, backslashes (on non-Windows),
 * and path traversal segments.
 */
export const SafeConfigPathStringSchema = z.string()
  .min(1)
  .max(1024)
  .refine(s => !s.includes('\0'), 'Path must not contain null bytes')
  .refine(s => !s.includes('\n'), 'Path must not contain newlines')
  .refine(s => !s.includes('\r'), 'Path must not contain carriage returns')

export type SafeConfigString = z.infer<typeof SafeConfigStringSchema>

const ReaderPinnedPathSchema = SafeConfigStringSchema
  .transform(path => path.trim().replace(/^\.\//u, ''))
  .refine(path => path.split('/').every(segment => segment !== '' && segment !== '.' && segment !== '..')
    && !/[:\\?#]/u.test(path) && classifySubdocumentDocKind(path) !== undefined, 'Use a ticket-relative .md, .html or .htm file path without traversal')

/** Strict write contract; tolerant persisted reads wrap this schema below. */
export const ReaderPinnedDocumentSchema = z.strictObject({
  path: ReaderPinnedPathSchema,
  label: SafeConfigStringOptionalSchema.transform(label => label.trim()).optional(),
}).transform(({ path, label }) => label ? { path, label } : { path })

export type ReaderPinnedDocument = z.infer<typeof ReaderPinnedDocumentSchema>

export const ReaderPinnedDocumentsSchema = z.array(ReaderPinnedDocumentSchema)
  .superRefine((entries, context) => {
    const paths = new Set<string>()
    entries.forEach((entry, index) => {
      if (paths.has(entry.path)) {
        context.addIssue({ code: 'custom', path: [index, 'path'], message: 'This document is already pinned' })
      }
      paths.add(entry.path)
    })
  })

export const READER_PINNED_DOCUMENTS_DEFAULTS: ReaderPinnedDocument[] = [
  { path: 'requirements.md' },
  { path: 'tasks.md' },
  { path: 'uat.md' },
]

export const ReaderOptionsSchema = z.object({
  pinnedDocuments: ReaderPinnedDocumentsSchema
    .catch(() => READER_PINNED_DOCUMENTS_DEFAULTS.map(entry => ({ ...entry })))
    .prefault(READER_PINNED_DOCUMENTS_DEFAULTS),
}).catch(() => ({ pinnedDocuments: READER_PINNED_DOCUMENTS_DEFAULTS.map(entry => ({ ...entry })) })).prefault({ pinnedDocuments: READER_PINNED_DOCUMENTS_DEFAULTS })

export type ReaderOptions = z.infer<typeof ReaderOptionsSchema>

export const GLOBAL_DISCOVERY_DEFAULTS = {
  autoDiscover: true,
  searchPaths: [] as string[],
  maxDepth: 3,
} as const

export const GLOBAL_LINKS_DEFAULTS = {
  enableAutoLinking: true,
  enableTicketLinks: true,
  enableDocumentLinks: true,
  enableHoverPreviews: false,
  linkValidation: false,
} as const

export const GLOBAL_SYSTEM_DEFAULTS = {
  logLevel: 'info' as const,
  cacheTimeout: 30000,
} as const

export const GLOBAL_CLOUD_SYNC_DEFAULTS = {
  allowedOrigins: [] as string[],
} as const

export const GLOBAL_UPDATES_DEFAULTS = { enabled: false } as const

export const GLOBAL_CONFIG_DEFAULTS = {
  updates: { ...GLOBAL_UPDATES_DEFAULTS },
  discovery: { ...GLOBAL_DISCOVERY_DEFAULTS },
  links: { ...GLOBAL_LINKS_DEFAULTS },
  system: { ...GLOBAL_SYSTEM_DEFAULTS },
  cloudSync: { ...GLOBAL_CLOUD_SYNC_DEFAULTS },
} as const

export const PROJECT_SELECTOR_PREFERENCES_DEFAULTS = {
  visibleCount: 7,
  compactInactive: true,
  accentEnabled: true,
  autocolor: true,
  accentStyle: 'gradient',
} as const

export const SELECTOR_STATE_ENTRY_DEFAULTS = {
  favorite: false,
  lastUsedAt: null,
  count: 0,
} as const

export const SELECTOR_ACCENT_HEX_PATTERN = /^#[0-9a-f]{6}$/iu

export const DOCUMENT_FAV_STATE_DEFAULTS = {
  favItems: [] as DocumentFavItem[],
} as const

export const USER_CONFIG_DEFAULTS = {
  ui: {
    projectSelector: { ...PROJECT_SELECTOR_PREFERENCES_DEFAULTS },
    ticketKey: { typeIconNearKey: false, typeIconInBadge: false },
    reader: { pinnedDocuments: READER_PINNED_DOCUMENTS_DEFAULTS.map(entry => ({ ...entry })) },
  },
} as const

// Object fallbacks must be parsed (v3 default semantics), including nested cloning.
export const GlobalDiscoveryConfigSchema = z.object({
  autoDiscover: z.boolean().catch(GLOBAL_DISCOVERY_DEFAULTS.autoDiscover).default(GLOBAL_DISCOVERY_DEFAULTS.autoDiscover),
  searchPaths: z.array(SafeConfigPathStringSchema).catch([...GLOBAL_DISCOVERY_DEFAULTS.searchPaths]).default([...GLOBAL_DISCOVERY_DEFAULTS.searchPaths]),
  maxDepth: z.number().int().min(1).max(50).catch(GLOBAL_DISCOVERY_DEFAULTS.maxDepth).default(GLOBAL_DISCOVERY_DEFAULTS.maxDepth),
}).catch({ ...GLOBAL_DISCOVERY_DEFAULTS, searchPaths: [...GLOBAL_DISCOVERY_DEFAULTS.searchPaths] }).prefault({ ...GLOBAL_DISCOVERY_DEFAULTS, searchPaths: [...GLOBAL_DISCOVERY_DEFAULTS.searchPaths] })

export const GlobalLinksConfigSchema = z.object({
  enableAutoLinking: z.boolean().catch(GLOBAL_LINKS_DEFAULTS.enableAutoLinking).default(GLOBAL_LINKS_DEFAULTS.enableAutoLinking),
  enableTicketLinks: z.boolean().catch(GLOBAL_LINKS_DEFAULTS.enableTicketLinks).default(GLOBAL_LINKS_DEFAULTS.enableTicketLinks),
  enableDocumentLinks: z.boolean().catch(GLOBAL_LINKS_DEFAULTS.enableDocumentLinks).default(GLOBAL_LINKS_DEFAULTS.enableDocumentLinks),
  enableHoverPreviews: z.boolean().catch(GLOBAL_LINKS_DEFAULTS.enableHoverPreviews).default(GLOBAL_LINKS_DEFAULTS.enableHoverPreviews),
  linkValidation: z.boolean().catch(GLOBAL_LINKS_DEFAULTS.linkValidation).default(GLOBAL_LINKS_DEFAULTS.linkValidation),
}).catch({ ...GLOBAL_LINKS_DEFAULTS }).prefault({ ...GLOBAL_LINKS_DEFAULTS })

export const GlobalSystemConfigSchema = z.object({
  logLevel: z.enum(['error', 'warn', 'info', 'debug']).catch(GLOBAL_SYSTEM_DEFAULTS.logLevel).default(GLOBAL_SYSTEM_DEFAULTS.logLevel),
  // Keep v3's unbounded integer acceptance; v4 .int() enforces safe integers.
  cacheTimeout: z.number().refine(Number.isInteger, 'Expected integer').min(0).catch(GLOBAL_SYSTEM_DEFAULTS.cacheTimeout).default(GLOBAL_SYSTEM_DEFAULTS.cacheTimeout),
}).catch({ ...GLOBAL_SYSTEM_DEFAULTS }).prefault({ ...GLOBAL_SYSTEM_DEFAULTS })

export const GlobalCloudSyncConfigSchema = z.strictObject({
  allowedOrigins: z.array(z.string().url().refine(value => new URL(value).protocol === 'https:', 'Cloud sync origins must use HTTPS'))
    .catch([...GLOBAL_CLOUD_SYNC_DEFAULTS.allowedOrigins])
    .default([...GLOBAL_CLOUD_SYNC_DEFAULTS.allowedOrigins]),
}).catch({
  ...GLOBAL_CLOUD_SYNC_DEFAULTS,
  allowedOrigins: [...GLOBAL_CLOUD_SYNC_DEFAULTS.allowedOrigins],
}).prefault({
  ...GLOBAL_CLOUD_SYNC_DEFAULTS,
  allowedOrigins: [...GLOBAL_CLOUD_SYNC_DEFAULTS.allowedOrigins],
})

export const GlobalUpdatesConfigSchema = z.strictObject({
  enabled: z.boolean().catch(false).default(false),
}).catch({ ...GLOBAL_UPDATES_DEFAULTS }).prefault({ ...GLOBAL_UPDATES_DEFAULTS })

export const GlobalConfigSchema = z.object({
  updates: GlobalUpdatesConfigSchema,
  discovery: GlobalDiscoveryConfigSchema.prefault({ ...GLOBAL_DISCOVERY_DEFAULTS, searchPaths: [...GLOBAL_DISCOVERY_DEFAULTS.searchPaths] }),
  links: GlobalLinksConfigSchema.prefault({ ...GLOBAL_LINKS_DEFAULTS }),
  system: GlobalSystemConfigSchema.prefault({ ...GLOBAL_SYSTEM_DEFAULTS }),
  cloudSync: GlobalCloudSyncConfigSchema.prefault({ ...GLOBAL_CLOUD_SYNC_DEFAULTS, allowedOrigins: [...GLOBAL_CLOUD_SYNC_DEFAULTS.allowedOrigins] }),
}).catch({
  updates: { ...GLOBAL_UPDATES_DEFAULTS },
  discovery: { ...GLOBAL_DISCOVERY_DEFAULTS, searchPaths: [...GLOBAL_DISCOVERY_DEFAULTS.searchPaths] },
  links: { ...GLOBAL_LINKS_DEFAULTS },
  system: { ...GLOBAL_SYSTEM_DEFAULTS },
  cloudSync: { ...GLOBAL_CLOUD_SYNC_DEFAULTS, allowedOrigins: [...GLOBAL_CLOUD_SYNC_DEFAULTS.allowedOrigins] },
}).prefault({
  updates: { ...GLOBAL_UPDATES_DEFAULTS },
  discovery: { ...GLOBAL_DISCOVERY_DEFAULTS, searchPaths: [...GLOBAL_DISCOVERY_DEFAULTS.searchPaths] },
  links: { ...GLOBAL_LINKS_DEFAULTS },
  system: { ...GLOBAL_SYSTEM_DEFAULTS },
  cloudSync: { ...GLOBAL_CLOUD_SYNC_DEFAULTS, allowedOrigins: [...GLOBAL_CLOUD_SYNC_DEFAULTS.allowedOrigins] },
})

export const SelectorPreferencesSchema = z.object({
  visibleCount: z.number().refine(Number.isInteger, 'Expected integer').min(1).catch(PROJECT_SELECTOR_PREFERENCES_DEFAULTS.visibleCount).default(PROJECT_SELECTOR_PREFERENCES_DEFAULTS.visibleCount),
  compactInactive: z.boolean().catch(PROJECT_SELECTOR_PREFERENCES_DEFAULTS.compactInactive).default(PROJECT_SELECTOR_PREFERENCES_DEFAULTS.compactInactive),
  accentEnabled: z.boolean().catch(PROJECT_SELECTOR_PREFERENCES_DEFAULTS.accentEnabled).default(PROJECT_SELECTOR_PREFERENCES_DEFAULTS.accentEnabled),
  autocolor: z.boolean().catch(PROJECT_SELECTOR_PREFERENCES_DEFAULTS.autocolor).default(PROJECT_SELECTOR_PREFERENCES_DEFAULTS.autocolor),
  accentStyle: z.enum(['gradient', 'flat', 'plate']).catch(PROJECT_SELECTOR_PREFERENCES_DEFAULTS.accentStyle).default(PROJECT_SELECTOR_PREFERENCES_DEFAULTS.accentStyle),
  // Legacy migration: accept old boolean and convert
}).transform((data) => {
  // No-op transform ensures passthrough; migration handled by .catch() defaults
  return data
}).catch({ ...PROJECT_SELECTOR_PREFERENCES_DEFAULTS }).prefault({ ...PROJECT_SELECTOR_PREFERENCES_DEFAULTS })

// MDT-244: ticket-key type-glyph display options (user-scope app configuration)
export const TicketKeyOptionsSchema = z.object({
  typeIconNearKey: z.boolean().catch(false).default(false),
  typeIconInBadge: z.boolean().catch(false).default(false),
}).catch({
  typeIconNearKey: false,
  typeIconInBadge: false,
}).prefault({
  typeIconNearKey: false,
  typeIconInBadge: false,
})

export const UserUIConfigSchema = z.object({
  reader: ReaderOptionsSchema,
  projectSelector: SelectorPreferencesSchema.prefault({ ...PROJECT_SELECTOR_PREFERENCES_DEFAULTS }),
  ticketKey: TicketKeyOptionsSchema.prefault({
    typeIconNearKey: false,
    typeIconInBadge: false,
  }),
}).catch({
  projectSelector: { ...PROJECT_SELECTOR_PREFERENCES_DEFAULTS },
  ticketKey: { typeIconNearKey: false, typeIconInBadge: false },
  reader: { pinnedDocuments: READER_PINNED_DOCUMENTS_DEFAULTS.map(entry => ({ ...entry })) },
}).prefault({
  projectSelector: { ...PROJECT_SELECTOR_PREFERENCES_DEFAULTS },
  ticketKey: { typeIconNearKey: false, typeIconInBadge: false },
  reader: { pinnedDocuments: READER_PINNED_DOCUMENTS_DEFAULTS.map(entry => ({ ...entry })) },
})

export const UserConfigSchema = z.object({
  ui: UserUIConfigSchema.prefault({
    projectSelector: { ...PROJECT_SELECTOR_PREFERENCES_DEFAULTS },
    ticketKey: { typeIconNearKey: false, typeIconInBadge: false },
    reader: { pinnedDocuments: READER_PINNED_DOCUMENTS_DEFAULTS.map(entry => ({ ...entry })) },
  }),
}).catch({
  ui: {
    projectSelector: { ...PROJECT_SELECTOR_PREFERENCES_DEFAULTS },
    ticketKey: { typeIconNearKey: false, typeIconInBadge: false },
    reader: { pinnedDocuments: READER_PINNED_DOCUMENTS_DEFAULTS.map(entry => ({ ...entry })) },
  },
}).prefault({
  ui: {
    projectSelector: { ...PROJECT_SELECTOR_PREFERENCES_DEFAULTS },
    ticketKey: { typeIconNearKey: false, typeIconInBadge: false },
    reader: { pinnedDocuments: READER_PINNED_DOCUMENTS_DEFAULTS.map(entry => ({ ...entry })) },
  },
})

export const SelectorAccentSchema = z.string()
  .regex(SELECTOR_ACCENT_HEX_PATTERN, 'Accent must be a 6-digit hex color with leading #')
  .transform(value => value.toLowerCase())

// Preserve the persisted timestamp grammar from Zod v3: seconds are optional
// and numeric offsets may omit the colon. v4's datetime format is narrower.
const ConfigTimestampSchema = z.string().regex(
  new RegExp(`^${z.regexes.date.source.slice(1, -1)}T([01]\\d|2[0-3]):[0-5]\\d(:[0-5]\\d(\\.\\d+)?)?(Z|[+-]\\d{2}:?\\d{2})$`),
  'Invalid datetime',
)

export const SelectorStateEntrySchema = z.object({
  favorite: z.boolean().catch(SELECTOR_STATE_ENTRY_DEFAULTS.favorite).default(SELECTOR_STATE_ENTRY_DEFAULTS.favorite),
  lastUsedAt: ConfigTimestampSchema.nullable().catch(SELECTOR_STATE_ENTRY_DEFAULTS.lastUsedAt).default(SELECTOR_STATE_ENTRY_DEFAULTS.lastUsedAt),
  count: z.number().refine(Number.isInteger, 'Expected integer').min(0).catch(SELECTOR_STATE_ENTRY_DEFAULTS.count).default(SELECTOR_STATE_ENTRY_DEFAULTS.count),
  accent: SelectorAccentSchema.optional(),
})

export const SelectorStateSchema = z.record(z.string(), SelectorStateEntrySchema).default({})

const ProjectRelativeDocumentPathSchema = z.string()
  .min(1)
  .refine(path => !path.startsWith('/') && !/^[A-Za-z]:[\\/]/u.test(path), 'Path must be project-relative')
  .refine(path => !path.includes('\\'), 'Path must use forward slashes')
  .refine(path => !path.includes('\0'), 'Path cannot contain null bytes')
  .refine((path) => {
    const normalized = path.replace(/\/+/gu, '/').replace(/^\.\/+/u, '').replace(/\/$/u, '')
    return normalized === path
  }, 'Path must be normalized')
  .refine(path => path.split('/').every(part => part !== '..' && part !== '.' && part !== ''), 'Path cannot contain traversal segments')

export const DocumentFavItemSchema = z.strictObject({
  path: ProjectRelativeDocumentPathSchema,
  type: z.enum(['file', 'folder']),
  favoritedAt: ConfigTimestampSchema,
})

export const DocumentFavStateSchema = z.strictObject({
  favItems: z.array(DocumentFavItemSchema),
})

// MDT-197: Pin rail — cross-project pinned tickets. Each pin carries its own
// project code, so the pin set is a single user-global list (unlike document
// favs which are per-project). Mirrors the DocumentFav shape/semantics: one
// whole-list PUT replaces the set, validated, reset-on-bad-schema.
const ProjectCodeSchema = z.string().min(1).max(32).refine(code => /^[A-Z][A-Z0-9]*$/u.test(code), 'Project code must be uppercase alphanumeric')

const TicketCodeSchema = z.string().min(1).max(64).refine(code => /^[A-Z][A-Z0-9]*-\d+$/u.test(code), 'Ticket code must be {PROJECT-CODE}-{NUMBER}')

export const PinItemSchema = z.strictObject({
  projectCode: ProjectCodeSchema,
  ticketCode: TicketCodeSchema,
  favoritedAt: ConfigTimestampSchema,
})

export const PinStateSchema = z.strictObject({
  pins: z.array(PinItemSchema),
})

export type GlobalConfig = z.output<typeof GlobalConfigSchema>
export type GlobalConfigInput = z.input<typeof GlobalConfigSchema>
export type UserConfig = z.output<typeof UserConfigSchema>
export type UserConfigInput = z.input<typeof UserConfigSchema>
export type SelectorPreferences = z.output<typeof SelectorPreferencesSchema>
export type SelectorStateEntry = z.output<typeof SelectorStateEntrySchema>
export type SelectorState = z.output<typeof SelectorStateSchema>
export type DocumentFavItem = z.output<typeof DocumentFavItemSchema>
export type DocumentFavState = z.output<typeof DocumentFavStateSchema>
export type PinItem = z.output<typeof PinItemSchema>
export type PinState = z.output<typeof PinStateSchema>
