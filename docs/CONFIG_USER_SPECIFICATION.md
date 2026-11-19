# User Configuration Guide (`user.toml`)

## Overview

`user.toml` stores per-user preferences.

It does not store:
- project definition
- shared team configuration
- global system configuration

## File Location

```text
CONFIG_DIR/user.toml
```

## Preference Storage Decision

Use the narrowest durable scope that satisfies the behavior:

| Scope | Storage | Use when |
|-------|---------|----------|
| Browser-only UI state | `localStorage` | State only matters in the current browser profile |
| Stable per-user preference | `CONFIG_DIR/user.toml` | Preference should follow the user across web sessions or backend clients |
| Mutable per-user state | `CONFIG_DIR/<feature>.json` | State changes often, such as favorites, usage, or recents |
| Mutable per-project user state | `CONFIG_DIR/projects/{project.id}/{feature}.json` | State changes often and belongs to one resolved project, but is not shared project behavior |
| Project/team behavior | `.mdt-config.toml` | Setting is part of project behavior and should be shared/versioned |
| Global system behavior | `CONFIG_DIR/config.toml` | Setting affects application-wide backend behavior |

Notes:
- Visual-only preferences do not belong in `.mdt-config.toml`, `config.toml`, `shared/`, or CLI config.
- CLI is affected only when a preference changes shared product behavior, not web UI presentation.
- See [preference-storage-architecture.md](./architecture/preference-storage-architecture.md) for architecture rationale and examples.

## Project Selector

The project selector rail displays a compact view of available projects. Clicking the active project card opens a full project browser panel. Hovering over inactive project chips reveals additional project details.

### Configuration

```toml
[ui.projectSelector]
visibleCount = 7
compactInactive = true
```

### Fields

| Field | Type | Description |
|-------|------|-------------|
| `visibleCount` | integer | Number of visible project entries in the selector rail |
| `compactInactive` | boolean | Whether inactive visible projects use compact code-only chips (default: true) |

### Behavior

- **Active project**: Always visible in the selector rail as a larger card; clicking it opens the full project browser panel
- **Visible rail**: Shows active project plus `visibleCount - 1` additional projects
  - Favorites are prioritized and ordered by usage count and last used time
  - Non-favorites appear after favorites
- **Inactive project chips**: Display as compact code-only cards; hovering reveals full project details (code, name, description, favorite status) in a hover card
- **Panel**: Shows all projects with favorite indicators and access to all project switching functionality
- **Favorites**: Persisted per-project state stored in `CONFIG_DIR/project-selector.json`

### State Storage

Mutable selector state is stored in `CONFIG_DIR/project-selector.json`:

```json
{
  "PROJECT-KEY": {
    "favorite": true,
    "lastUsedAt": "2026-03-02T12:00:00.000Z",
    "count": 5
  }
}
```

Notes:
- Personal selector preferences belong here, not in `.mdt-config.toml` or global `config.toml`
- Invalid or missing state falls back safely without breaking the UI

### Personal project accent mutation

Use owner-only `PATCH /api/config/selector/accent` to change an accent without
posting a selector-state snapshot:

```json
{ "projectCode": "MDT", "accent": "#2563eb" }
```

The strict body accepts only `projectCode` (the existing 2–5 character uppercase
project code) and `accent` (six-digit hex with `#`, or `null` to clear). Hex is
normalized to lowercase. The response is
`{ "success": true, "selectorState": { ... } }` with the saved authoritative
state. The operation reads the latest resource, changes only that project's
accent, and preserves favorites, usage counts, timestamps and other projects.
Missing entries use the existing selector-state defaults.

This operation uses the same owner authorization, browser owner-intent and
maintenance gate as existing selector writes. Invalid input returns 400 without
writing; disabled maintenance mutations return 404; write failure returns 500.
The existing GET and whole-state replacement POST `/api/config/selector` remain
compatible. POST still replaces the complete state, so ordinary accent changes
should use PATCH.

Participating backend/shared config writers serialize read/modify/atomic replace
per resource within one process. This provides no cross-process or external
editor locking, conflict detection, or transaction across files.

## Ticket reader pinned documents

Settings → Board & reading → Pinned ticket documents edits one owner-wide ordered list across projects. The whole list is saved atomically through the owner-only `ui.reader.pinnedDocuments` selector.

```toml
[ui.reader]
pinnedDocuments = [
  { path = "requirements.md", label = "Requirements" },
  { path = "tasks.md" },
  { path = "uat.md" }
]
```

- Paths are relative to a ticket's document folder, including nested namespaces. Supported files are Markdown or HTML. Absolute paths, traversal, query/fragment syntax and duplicate normalized paths are rejected.
- A short label is optional and affects presentation only. The canonical filename/path still controls navigation, history and copying.
- Main is built in. Missing or invalid configuration uses requirements.md, tasks.md and uat.md; an explicit `pinnedDocuments = []` keeps no optional pins. Missing files in a particular ticket are simply omitted there.
- Drag handles and Up/Down change the draft order. Restore defaults is staged. Save applies the complete valid list; Cancel/Close discard unsaved edits. A failed save keeps the draft for retry.
- Successful Save updates both current-browser panes without moving their sources, routes, histories or reading positions. Other browsers load the durable value on their normal configuration read. No new cross-browser live channel is introduced.
- `/api/config/selector` exposes `readerOptions` only to an owner-capable session. Read-only viewers use defaults without probing config routes.

See [reader navigation](design/surfaces/reader-document-navigator.spec.md) and [editor contract](design/surfaces/reader-document-settings.spec.md).

## Related Documentation

- [preference-storage-architecture.md](./architecture/preference-storage-architecture.md)
- [CONFIG_GLOBAL_SPECIFICATION.md](./CONFIG_GLOBAL_SPECIFICATION.md)
- [CONFIG_SPECIFICATION.md](./CONFIG_SPECIFICATION.md)
- [DEVELOPMENT_GUIDE.md](./DEVELOPMENT_GUIDE.md)
- [server/docs/ARCHITECTURE.md](../server/docs/ARCHITECTURE.md)
- [server/openapi.yaml](../server/openapi.yaml)


## UAT r23 — grouped pinned document families

Pinned document path entries also accept bounded family selectors: architecture* includes existing supported files in architecture.md, architecture.* and architecture/; architecture*.md restricts that family to Markdown. Names are case-sensitive and stop at dot/slash boundaries, so architecture-notes.md is excluded. Nested ticket-relative stems are allowed, within existing document discovery depth. No filesystem glob expansion, recursive **, wildcard-only, question/bracket/brace patterns, URLs or traversal.

First configured pin claims each matching file. Missing families are skipped; one member opens directly; several produce a grouped tab menu using normal document grouping/order. Exact md/html/htm pins, optional short labels, ordered persistence, staged Apply/Cancel and owner-only access are unchanged. Group visits do not change the saved list.
