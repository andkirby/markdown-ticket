# Configuration Exposure Matrix

## Exposure Levels

| Level | Meaning | UI behavior |
|-------|---------|-------------|
| Editable | Safe, common setting with clear validation | Show as normal setting |
| Guarded | High-impact setting that can break behavior or change filesystem scope | Show only with warning/confirmation or advanced workflow |
| Read-only | Useful context but unsafe or inappropriate to mutate from UI | Display only |
| File-only | Must stay in config files/manual workflow | Do not expose in normal UI/API |

## Local Project Configuration: `{project}/.mdt-config.toml`

| Section | Field | Exposure | Owner |
|---------|-------|----------|-------|
| `project` | `name` | Editable | Project Edit form |
| `project` | `description` | Editable | Project Edit form |
| `project` | `repository` | Editable | Project Edit form |
| `project` | `active` | Editable | Project Edit form |
| `project` | `ticketsPath` | Guarded | Project Edit advanced/guarded workflow |
| `project` | `code` | Guarded | Project Edit advanced/guarded workflow or separate rename workflow |
| `project` | `id` | File-only | Manual config only |
| `project` | `path` | Read-only | Project Edit form context |
| `project` | `startNumber` | File-only | Project creation/manual config only |
| `project` | `counterFile` | File-only | Manual config only |
| `project.document` | `paths` | Editable | Documents settings/path selector |
| `project.document` | `excludeFolders` | Editable | Documents settings/path selector |
| `project.document` | `maxDepth` | Editable | Documents settings/path selector |

| `trackers.<instance>` | `kind`, `baseUrl`, `defaultRepo`, `projectKeys`, `urlTemplate`, `display.*` | File-only | Local external-reference configuration (MDT-252); no tracker credentials |

## Global System Configuration: `CONFIG_DIR/config.toml`

| Section | Field | Exposure | Owner |
|---------|-------|----------|-------|
| `discovery` | `autoDiscover` | Editable | Settings global/advanced section |
| `discovery` | `searchPaths` | Guarded | Settings global/advanced section |
| `discovery` | `maxDepth` | Guarded | Settings global/advanced section |
| `system` | `cacheTimeout` | Guarded | Settings advanced section |
| `system` | `logLevel` | Guarded | Settings advanced section |
| `links` | `enableAutoLinking` | Editable | Settings global/link section |
| `links` | `enableTicketLinks` | Editable | Settings global/link section |
| `links` | `enableDocumentLinks` | Editable | Settings global/link section |
| `links` | `enableHoverPreviews` | Editable | Settings global/link section |
| `links` | `linkValidation` | Editable | Settings global/link section |
| `ui` | `theme` | File-only for backend config | Existing browser-only controls |
| `ui` | `autoRefresh` | Read-only until ownership is confirmed | No UI edit yet |
| `ui` | `refreshInterval` | Read-only until ownership is confirmed | No UI edit yet |

## Stable User Configuration: `CONFIG_DIR/user.toml`

| Section | Field | Exposure | Owner |
|---------|-------|----------|-------|
| `ui.projectSelector` | `visibleCount` | Editable | Settings user/preferences section |
| `ui.projectSelector` | `compactInactive` | Editable | Settings user/preferences section |
| `ui.ticketKey` | `typeIconNearKey` | Editable | Settings user/preferences section (MDT-244) |
| `ui.ticketKey` | `typeIconInBadge` | Editable | Settings user/preferences section (MDT-244) |
| `ui.reader` | `pinnedDocuments` | Editable, owner-only | Settings Appearance → Ticket reader; ordered path/optional-label list (MDT-248) |

## Mutable User State: `CONFIG_DIR/<feature>.json`

| File | Field | Exposure | Owner |
|------|-------|----------|-------|
| `project-selector.json` | project favorite state | Editable through feature action | Project selector UI |
| `project-selector.json` | last used/count | Read-only | Runtime state only |

## Project Registry: `CONFIG_DIR/projects/*.toml`

| Field | Exposure | Owner |
|-------|----------|-------|
| `project.path` | Guarded | Project Edit advanced/guarded workflow |
| `project.active` | Editable | Project Edit form |
| extended fallback fields | Guarded | Prefer local `.mdt-config.toml` when present |

## Browser-only Settings

These remain client-only unless a separate decision promotes them:

| Setting | Current storage | Reason |
|---------|-----------------|--------|
| Theme quick toggle | cookie/localStorage | Browser/profile-specific presentation |
| Default view | localStorage | Browser preference from MDT-167 |
| Card density | localStorage | Browser-only visual density |
| Event history visibility | localStorage | Browser-only panel state |
| Document tree recents/sort/collapse | localStorage | Browser/session UX state |

## Native release discovery (MDT-271)

| Selector | Scope | Exposure | Owner | Validation / default |
|---|---|---|---|---|
| `updates.enabled` | global | editable | settings | Strict boolean; false. Anonymous official stable checks only. |

The dedicated owner-only `/api/system/releases/settings` control uses the existing configuration application service. Metadata, ETag and retry budgets in CONFIG_DIR/updates are derived operational state, excluded from config inspection. This registration does not claim a rendered Settings checkbox.

## Approved pending reader setting — MDT-248 UAT r20

| Selector | Scope / exposure | Owner / storage |
| --- | --- | --- |
| `ui.reader.pinnedDocuments` | user / editable, owner-write only | Settings > Appearance > Ticket reader; `CONFIG_DIR/user.toml` |

R20 implementation must register the ordered `{path, label?}` list, defaults and validation consistently and add `readerOptions` to the existing owner-gated UI read. Reuse atomic user storage and the existing config PATCH gate; preserve unrelated fields. No duplicate generic Advanced editor, per-browser override or server-global copy. This row is an approved target, not a claim that the current runtime already accepts the selector. Broader registry work remains MDT-238.
