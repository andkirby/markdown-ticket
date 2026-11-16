# Architecture

## Rationale

# Architecture Narrative

## Overview

Redesigns the project selector from a uniform horizontal list into a tiered rail+panel system. The active project displays as an expanded card, inactive visible projects as compact code-only chips, and clicking the active project card opens a full project browser panel directly below the rail. Hovering over inactive project chips reveals full project details in hover cards. User preferences are loaded from `CONFIG_DIR/user.toml`; mutable selector state (favorites, usage) persists to `CONFIG_DIR/project-selector.json`. Design philosophy prioritizes visual hierarchy, progressive disclosure, and deterministic ordering.

## Pattern

**Progressive Disclosure with Anchored Overlay** — The rail shows minimal context (active + preference-driven inactive items), the panel reveals full detail on demand. This pattern fits because project selection is a frequent but secondary action; users need quick visual confirmation of current context without navigational clutter.

## Key Dependencies

| Capability | Decision | Scope | Rationale |
|------------|----------|-------|-----------|
| Selector data (preferences + state) | Read `CONFIG_DIR/user.toml` and `CONFIG_DIR/project-selector.json` via single `/api/config/selector` endpoint | runtime | One app-init fetch; backend reads both files and returns `{preferences, selectorState}`; C10 preserved at file layer |
| Panel positioning | CSS relative/absolute | runtime | No external library needed; anchored overlay is trivial with Tailwind |
| Animation | CSS transitions | runtime | Panel open/close uses Tailwind transition utilities |

## Runtime Prerequisites

| Dependency | Type | Required | When Absent |
|------------|------|----------|-------------|
| `CONFIG_DIR/user.toml` | config file | No | Falls back to defaults: `visibleCount=7`, `compactInactive=true` |
| `CONFIG_DIR/project-selector.json` | state file | No | Initializes empty state `{}` |
| `/api/config/selector` | endpoint | No | Selector uses default preferences and empty state |

## Test vs Runtime Separation

| Runtime Module | Test Scaffolding | Separation Rule |
|----------------|------------------|-----------------|
| `frontend/src/components/ProjectSelector/` | `tests/e2e/selector/MDT-129*.spec.ts` | E2E tests exercise full stack; no unit test mocks of internal component state |
| `frontend/src/utils/selectorOrdering.ts` | Jest unit tests | Pure function; test ordering rules in isolation |
| `frontend/src/components/ProjectSelector/useSelectorData.ts` | Jest with mock fetch | Hook logic testable with mocked API responses |

## Structure

```text
frontend/src/
├── components/
│   ├── UI/
│   │   └── hover-card.tsx            # Hover card primitive with delay defaults (100ms open/close)
│   └── ProjectSelector/              # All selector-specific code colocated
│       ├── index.tsx                 # Public export, renders rail + panel container; owns panel open state
│       ├── ProjectSelectorRail.tsx   # Active card + inactive chips; active card click opens browser
│       ├── ProjectSelectorCard.tsx   # Active project expanded card (code + title + description + favorite)
│       ├── ProjectSelectorChip.tsx   # Inactive compact chip with hover card
│       ├── ProjectBrowserPanel.tsx   # Full project list overlay panel
│       ├── types.ts                  # ProjectSelectorProps, ProjectWithSelectorState
│       ├── useSelectorData.ts        # One acquisition/resync/write lifetime and shared command update path
│       ├── selectorPreferences.ts    # Pure defaults, validation, accent migration and browser/backend merge
│       ├── selectorState.ts          # Pure project-state sanitization/default entry
│       ├── selectorBrowserPreferences.ts # Existing browser key/JSON boundary, shared with ProjectAccents
│       ├── selectorEvents.ts         # Existing selector event names and state broadcast contract
│       └── useProjectSelectorManager.ts # Computes visible subset using ordering rules
├── hooks/
│   └── useProjectManager.ts          # Existing — provides onProjectSelect
└── utils/
    └── selectorOrdering.ts           # Pure functions for rail/panel ordering (reusable)

server/
└── routes/
    └── system.ts                     # Add /api/config/selector endpoint (reads user.toml + project-selector.json, returns {preferences, selectorState})
```

## Module Boundaries

| Module | Owns | Must Not |
|--------|------|----------|
| `ProjectSelector/index.tsx` | Composition of rail + panel, visibility coordination, panel open/close state | Direct project switching logic |
| `ProjectSelectorRail.tsx` | Rendering active card and chips in horizontal layout; active card click opens browser; responsive collapse | Panel state management |
| `ProjectBrowserPanel.tsx` | Full project list, favorite indicators, panel positioning | Rail composition |
| `UI/hover-card.tsx` | Hover card primitive with default delays | None (reusable component) |
| `ProjectSelector/useProjectSelectorManager.ts` | Computing visible subset from projects + config + selector state | DOM rendering, persistence |
| `ProjectSelector/useSelectorData.ts` | Fetching `{preferences, selectorState}` from `/api/config/selector`; one access-qualified acquisition/resync/listener/write lifetime; one project-entry update/persist/broadcast path shared by usage/favorite/accent commands | Duplicated preference policy, ordering logic, DOM rendering or another snapshot/cache |
| `selectorPreferences.ts`, `selectorState.ts` | Pure defaults, validation, migration, backend/browser precedence and project-state sanitization | React, transport or browser storage I/O |
| `selectorBrowserPreferences.ts` | Existing `mdt-selector-preferences` JSON reads/writes; browser override decoding through the pure policy | State ownership or new storage fields; write-error handling stays with each caller |
| `selectorEvents.ts` | Existing `mdt:selector-state-updated` / `mdt:selector-prefs-updated` names and state broadcast | Fetching, React state or a new event system |
| `selectorOrdering.ts` | Pure ordering functions (active-first, favorites-by-count, non-favorites-by-recency) | I/O, state management |
| `server/routes/system.ts` | Serving `/api/config/selector` (reads both config files, returns combined response) | Frontend UI logic |

## Architecture Invariants

- `one transition authority`: `useProjectManager.setSelectedProject` remains the single source for project switching; rail and panel both invoke the same callback.
- `one processing orchestration path`: visible subset computed in `useProjectSelectorManager` once using ordering rules from `selectorOrdering.ts`; rail and panel consume the same derived state.
- `one data fetch`: `useSelectorData` performs a single fetch on init; both preferences and mutable state arrive in one response.
- `no test-only logic in runtime files`: panel state and selector data hooks work identically in tests and production.
- `persistence timing`: usage state writes occur shortly after project selection with debounce, not on shutdown.
- `shared preference policy` (MDT-285): successful initial load and preference resync use the same backend validation/migration and browser-only override merge. Initial-load failure still resets to defaults/empty state; resync failure keeps the last good backend values and applies current browser appearance overrides.
- `owner lifetime` (MDT-285): one effect installs sync listeners before acquisition and disposes listeners and the 300ms write timer on unmount or owner-access change. A departed refresh cannot restore preferences after access is disabled/re-enabled. `loadOwnerState=false` does not acquire or persist owner selector state.
- `consumer boundary`: ProjectSelector is the hook's sole production caller. SettingsModal and useBackendConfig import event contracts directly; ProjectAccents imports the browser storage/event owners, without importing the React state hook. The hook's return contract and all event/storage formats remain unchanged.

## Error Philosophy

Config fetch failures fall back silently to default values (`visibleCount=7`, `compactInactive=true`). The selector remains functional; users see a working UI without indication that configuration failed.

If `project-selector.json` is missing or invalid JSON, the system initializes empty state `{}`.

**Invalid entry handling (per BR-10):**
- Per-project entries with invalid structure are **dropped entirely**; valid entries load normally.
- Within a valid entry, individual field failures are handled gracefully:
  - `favorite` not boolean → field dropped (treated as false)
  - `lastUsedAt` not valid ISO-8601 → field dropped (treated as never used)
  - `count` not integer >= 0 → treated as 0
- Unknown fields in either file are ignored safely.

If persistence writes fail, the UI continues to display current favorite and usage state optimistically. On next app load, state reverts to last successfully persisted values. No error modal is shown; degradation is silent.

## Extension Rule

To add a new selector view mode (e.g., grid): create `ProjectSelectorGrid.tsx`, add mode to `ViewModeSwitcher`, extend `useProjectSelectorManager` to provide grid-specific data. No changes to rail, panel, or ordering logic.

## Pattern Note (UAT 2026-06-24)

The project browser panel (`ProjectBrowserPanel.tsx`) uses an **active-descendant combobox** pattern for keyboard navigation, adapted from `frontend/src/components/QuickSearch/QuickSearchModal.tsx`: a `selectedProjectIndex` state drives a visual highlight (`data-selected`, rendered via CSS `outline` so it is not clobbered by the active card's box-shadow) on the filtered card list, DOM focus stays in the search input (cards are `role="option"` with `tabindex=-1`), typing updates the query in place, and Enter selects the highlighted project. The highlighted card is kept in view via a `useLayoutEffect` that calls `scrollIntoView({ block: 'nearest' })` on the `[data-selected="true"]` card whenever `selectedProjectIndex` changes, so the Radix `ScrollArea` viewport follows the highlight without a visible jump and only scrolls when the card is outside the visible area. **Two differences from QuickSearch**, because this is a multi-column GRID, not a single-column list: (1) navigation is Excel-grid — Down/Up move within the same column (±columnCount via `getGridColumnCount`), Left/Right move between adjacent columns (±1), all cyclic; Tab/Shift+Tab act as down/up and are intercepted on `ModalBody` so focus never escapes the panel. (2) The panel highlights the **active project on open** (wherever it sits in the favorites/usage ordering). This replaces the earlier roving-tabindex approach where DOM focus moved onto cards and stranded typed characters, and the intermediate linear-nav approach that zigzagged across columns.

## Obligations

- Prioritize active project to remain visible in rail even when it would fall outside normal visible subset based on ordering rules (`OBL-active-project-always-visible`)
  Derived From: `BR-1.3`, `BR-6.5`, `C7`
  Artifacts: `ART-selector-manager-hook`, `ART-ordering-utils`, `ART-selector-rail`
- Display active project as larger card containing code and title with favorite indicator; clicking opens browser panel (`OBL-active-project-card-display`)
  Derived From: `BR-1.1`, `BR-1.2`, `BR-3.1`
  Artifacts: `ART-selector-card`, `ART-selector-rail`, `ART-selector-index`, `ART-browser-panel`, `ART-selector-types`
- Active project card click opens full project browser panel (`OBL-active-project-click-opens-browser`)
  Derived From: `BR-3.1`
  Artifacts: `ART-selector-rail`, `ART-browser-panel`, `ART-selector-index`
- Validate config values: visibleCount >=1 integer, compactInactive boolean; drop invalid project-state entries or fields; ignore unknown fields (`OBL-config-validation`)
  Derived From: `BR-10.1`, `BR-10.2`, `BR-10.3`, `BR-10.4`, `BR-10.5`, `BR-10.6`, `BR-10.7`
  Artifacts: `ART-selector-data-hook`, `ART-server-system-routes`, `ART-config-user-toml`, `ART-config-selector-state`
- Load visibleCount and compactInactive from user.toml [ui.projectSelector]; fall back to defaults (visibleCount=7, compactInactive=true) when missing or invalid (`OBL-configuration-load-and-defaults`)
  Derived From: `BR-7.1`, `BR-7.2`, `BR-7.3`, `BR-7.4`, `BR-7.5`, `C6`, `C10`
  Artifacts: `ART-selector-data-hook`, `ART-server-system-routes`, `ART-config-user-toml`
- Display hover card with full project details on inactive chip hover (`OBL-hover-card-on-chips`)
  Derived From: `BR-3.2`, `BR-3.3`, `BR-3.4`
  Artifacts: `ART-selector-chip`, `ART-selector-card`, `ART-hover-card-component`
- Render inactive visible rail projects as compact chips (`OBL-inactive-projects-display-mode`)
  Derived From: `BR-2.1`, `BR-2.3`
  Artifacts: `ART-selector-chip`, `ART-selector-rail`, `ART-config-user-toml`
- Load selector data from single /api/config/selector endpoint combining user.toml preferences and project-selector.json state (`OBL-load-selector-data`)
  Derived From: `BR-7.1`, `BR-7.2`, `BR-7.3`, `BR-8.5`, `BR-8.6`, `C1`, `C2`, `C10`
  Artifacts: `ART-selector-data-hook`, `ART-server-system-routes`, `ART-config-user-toml`, `ART-config-selector-state`
- Panel displays all registered projects as cards with code, title, description; favorites first (by count desc, lastUsedAt desc), then non-favorites (by lastUsedAt desc, count desc) (`OBL-panel-displays-full-list`)
  Derived From: `BR-4.1`, `BR-4.2`, `BR-4.3`, `BR-4.4`, `BR-4.5`, `C9`
  Artifacts: `ART-browser-panel`, `ART-ordering-utils`, `ART-selector-manager-hook`
- Project selection from rail or panel changes current project via useProjectManager.setSelectedProject and updates usage state (lastUsedAt timestamp, increment count) (`OBL-project-switching-flow`)
  Derived From: `BR-5.1`, `BR-5.2`, `BR-5.3`, `BR-5.4`, `BR-5.5`, `C3`
  Artifacts: `ART-selector-rail`, `ART-browser-panel`, `ART-selector-data-hook`, `ART-hook-project-manager`, `ART-config-selector-state`
- Display active project first, then favorites (by count desc, lastUsedAt desc), then non-favorites (by lastUsedAt desc, count desc) within visibleCount limit (`OBL-rail-ordering`)
  Derived From: `BR-6.1`, `BR-6.2`, `BR-6.3`, `BR-6.4`
  Artifacts: `ART-selector-manager-hook`, `ART-ordering-utils`, `ART-selector-rail`, `ART-config-user-toml`
- On mobile viewport, display only active project card; clicking it provides access to remaining projects (`OBL-responsive-collapse`)
  Derived From: `BR-9.1`, `BR-9.3`
  Artifacts: `ART-selector-rail`, `ART-selector-index`, `ART-browser-panel`
- Persist selector state (favorite, lastUsedAt, count per project) to project-selector.json keyed by project code; write shortly after selection changes; handle missing or invalid JSON gracefully (`OBL-state-persistence`)
  Derived From: `BR-8.1`, `BR-8.2`, `BR-8.3`, `BR-8.4`, `BR-8.5`, `BR-8.6`, `BR-8.7`, `C2`, `C3`, `C10`
  Artifacts: `ART-selector-data-hook`, `ART-config-selector-state`, `ART-server-system-routes`
- Project browser panel supports active-descendant keyboard navigation: arrow keys move a selection highlight through the filtered list (wrapping at edges), focus stays in the search field while typing, and Enter selects the highlighted project (`OBL-browser-keyboard-navigation`)
  Derived From: `BR-11.1`, `BR-11.2`, `BR-11.3`, `BR-11.4`, `BR-11.5`
  Artifacts: `ART-browser-panel`, `ART-selector-card`
- E2E tests for selector behavior; Jest unit tests for ordering and data hook logic (`OBL-test-coverage`)
  Derived From: `BR-1.1`, `BR-1.2`, `BR-1.3`, `BR-1.4`, `BR-2.1`, `BR-2.3`, `BR-3.1`, `BR-3.2`, `BR-3.3`, `BR-3.4`, `BR-4.1`, `BR-4.2`, `BR-4.3`, `BR-4.4`, `BR-4.5`, `BR-5.1`, `BR-5.2`, `BR-5.3`, `BR-5.4`, `BR-5.5`, `BR-6.1`, `BR-6.2`, `BR-6.3`, `BR-6.4`, `BR-6.5`, `BR-7.1`, `BR-7.2`, `BR-7.3`, `BR-7.4`, `BR-7.5`, `BR-8.1`, `BR-8.2`, `BR-8.3`, `BR-8.4`, `BR-8.5`, `BR-8.6`, `BR-8.7`, `BR-9.1`, `BR-9.3`, `BR-10.1`, `BR-10.2`, `BR-10.3`, `BR-10.4`, `BR-10.5`, `BR-10.6`, `BR-10.7`, `C1`, `C2`, `C3`, `C5`, `C6`, `C7`, `C9`, `C10`
  Artifacts: `ART-test-e2e-selector`, `ART-test-ordering`, `ART-test-selector-data-hook`

## Artifacts

| Artifact ID | Path | Kind | Referencing Obligations |
|---|---|---|---|
| `ART-browser-panel` | `frontend/src/components/ProjectSelector/ProjectBrowserPanel.tsx` | runtime | `OBL-active-project-card-display`, `OBL-active-project-click-opens-browser`, `OBL-browser-keyboard-navigation`, `OBL-panel-displays-full-list`, `OBL-project-switching-flow`, `OBL-responsive-collapse` |
| `ART-config-selector-state` | `CONFIG_DIR/project-selector.json` | config | `OBL-config-validation`, `OBL-load-selector-data`, `OBL-project-switching-flow`, `OBL-state-persistence` |
| `ART-config-user-toml` | `CONFIG_DIR/user.toml` | config | `OBL-config-validation`, `OBL-configuration-load-and-defaults`, `OBL-inactive-projects-display-mode`, `OBL-load-selector-data`, `OBL-rail-ordering` |
| `ART-hook-project-manager` | `frontend/src/hooks/useProjectManager.ts` | runtime | `OBL-project-switching-flow` |
| `ART-hover-card-component` | `frontend/src/components/UI/hover-card.tsx` | runtime | `OBL-hover-card-on-chips` |
| `ART-ordering-utils` | `frontend/src/utils/selectorOrdering.ts` | runtime | `OBL-active-project-always-visible`, `OBL-panel-displays-full-list`, `OBL-rail-ordering` |
| `ART-selector-card` | `frontend/src/components/ProjectSelector/ProjectSelectorCard.tsx` | runtime | `OBL-active-project-card-display`, `OBL-browser-keyboard-navigation`, `OBL-hover-card-on-chips` |
| `ART-selector-chip` | `frontend/src/components/ProjectSelector/ProjectSelectorChip.tsx` | runtime | `OBL-hover-card-on-chips`, `OBL-inactive-projects-display-mode` |
| `ART-selector-data-hook` | `frontend/src/components/ProjectSelector/useSelectorData.ts` | runtime | `OBL-config-validation`, `OBL-configuration-load-and-defaults`, `OBL-load-selector-data`, `OBL-project-switching-flow`, `OBL-state-persistence` |
| `ART-selector-index` | `frontend/src/components/ProjectSelector/index.tsx` | runtime | `OBL-active-project-card-display`, `OBL-active-project-click-opens-browser`, `OBL-responsive-collapse` |
| `ART-selector-manager-hook` | `frontend/src/components/ProjectSelector/useProjectSelectorManager.ts` | runtime | `OBL-active-project-always-visible`, `OBL-panel-displays-full-list`, `OBL-rail-ordering` |
| `ART-selector-rail` | `frontend/src/components/ProjectSelector/ProjectSelectorRail.tsx` | runtime | `OBL-active-project-always-visible`, `OBL-active-project-card-display`, `OBL-active-project-click-opens-browser`, `OBL-inactive-projects-display-mode`, `OBL-project-switching-flow`, `OBL-rail-ordering`, `OBL-responsive-collapse` |
| `ART-selector-types` | `frontend/src/components/ProjectSelector/types.ts` | runtime | `OBL-active-project-card-display` |
| `ART-server-system-routes` | `server/routes/system.ts` | runtime | `OBL-config-validation`, `OBL-configuration-load-and-defaults`, `OBL-load-selector-data`, `OBL-state-persistence` |
| `ART-test-e2e-selector` | `tests/e2e/selector/project-selector.spec.ts` | test | `OBL-test-coverage` |
| `ART-test-ordering` | `frontend/src/utils/selectorOrdering.test.ts` | test | `OBL-test-coverage` |
| `ART-test-selector-data-hook` | `frontend/src/components/ProjectSelector/useSelectorData.test.ts` | test | `OBL-test-coverage` |

## Derivation Summary

| Requirement ID | Obligation Count | Obligation IDs |
|---|---:|---|
| `BR-1.1` | 2 | `OBL-active-project-card-display`, `OBL-test-coverage` |
| `BR-1.2` | 2 | `OBL-active-project-card-display`, `OBL-test-coverage` |
| `BR-1.3` | 2 | `OBL-active-project-always-visible`, `OBL-test-coverage` |
| `BR-1.4` | 1 | `OBL-test-coverage` |
| `BR-2.1` | 2 | `OBL-inactive-projects-display-mode`, `OBL-test-coverage` |
| `BR-2.3` | 2 | `OBL-inactive-projects-display-mode`, `OBL-test-coverage` |
| `BR-3.1` | 3 | `OBL-active-project-card-display`, `OBL-active-project-click-opens-browser`, `OBL-test-coverage` |
| `BR-3.2` | 2 | `OBL-hover-card-on-chips`, `OBL-test-coverage` |
| `BR-3.3` | 2 | `OBL-hover-card-on-chips`, `OBL-test-coverage` |
| `BR-3.4` | 2 | `OBL-hover-card-on-chips`, `OBL-test-coverage` |
| `BR-4.1` | 2 | `OBL-panel-displays-full-list`, `OBL-test-coverage` |
| `BR-4.2` | 2 | `OBL-panel-displays-full-list`, `OBL-test-coverage` |
| `BR-4.3` | 2 | `OBL-panel-displays-full-list`, `OBL-test-coverage` |
| `BR-4.4` | 2 | `OBL-panel-displays-full-list`, `OBL-test-coverage` |
| `BR-4.5` | 2 | `OBL-panel-displays-full-list`, `OBL-test-coverage` |
| `BR-5.1` | 2 | `OBL-project-switching-flow`, `OBL-test-coverage` |
| `BR-5.2` | 2 | `OBL-project-switching-flow`, `OBL-test-coverage` |
| `BR-5.3` | 2 | `OBL-project-switching-flow`, `OBL-test-coverage` |
| `BR-5.4` | 2 | `OBL-project-switching-flow`, `OBL-test-coverage` |
| `BR-5.5` | 2 | `OBL-project-switching-flow`, `OBL-test-coverage` |
| `BR-6.1` | 2 | `OBL-rail-ordering`, `OBL-test-coverage` |
| `BR-6.2` | 2 | `OBL-rail-ordering`, `OBL-test-coverage` |
| `BR-6.3` | 2 | `OBL-rail-ordering`, `OBL-test-coverage` |
| `BR-6.4` | 2 | `OBL-rail-ordering`, `OBL-test-coverage` |
| `BR-6.5` | 2 | `OBL-active-project-always-visible`, `OBL-test-coverage` |
| `BR-7.1` | 3 | `OBL-configuration-load-and-defaults`, `OBL-load-selector-data`, `OBL-test-coverage` |
| `BR-7.2` | 3 | `OBL-configuration-load-and-defaults`, `OBL-load-selector-data`, `OBL-test-coverage` |
| `BR-7.3` | 3 | `OBL-configuration-load-and-defaults`, `OBL-load-selector-data`, `OBL-test-coverage` |
| `BR-7.4` | 2 | `OBL-configuration-load-and-defaults`, `OBL-test-coverage` |
| `BR-7.5` | 2 | `OBL-configuration-load-and-defaults`, `OBL-test-coverage` |
| `BR-8.1` | 2 | `OBL-state-persistence`, `OBL-test-coverage` |
| `BR-8.2` | 2 | `OBL-state-persistence`, `OBL-test-coverage` |
| `BR-8.3` | 2 | `OBL-state-persistence`, `OBL-test-coverage` |
| `BR-8.4` | 2 | `OBL-state-persistence`, `OBL-test-coverage` |
| `BR-8.5` | 3 | `OBL-load-selector-data`, `OBL-state-persistence`, `OBL-test-coverage` |
| `BR-8.6` | 3 | `OBL-load-selector-data`, `OBL-state-persistence`, `OBL-test-coverage` |
| `BR-8.7` | 2 | `OBL-state-persistence`, `OBL-test-coverage` |
| `BR-9.1` | 2 | `OBL-responsive-collapse`, `OBL-test-coverage` |
| `BR-9.3` | 2 | `OBL-responsive-collapse`, `OBL-test-coverage` |
| `BR-10.1` | 2 | `OBL-config-validation`, `OBL-test-coverage` |
| `BR-10.2` | 2 | `OBL-config-validation`, `OBL-test-coverage` |
| `BR-10.3` | 2 | `OBL-config-validation`, `OBL-test-coverage` |
| `BR-10.4` | 2 | `OBL-config-validation`, `OBL-test-coverage` |
| `BR-10.5` | 2 | `OBL-config-validation`, `OBL-test-coverage` |
| `BR-10.6` | 2 | `OBL-config-validation`, `OBL-test-coverage` |
| `BR-10.7` | 2 | `OBL-config-validation`, `OBL-test-coverage` |
| `BR-11.1` | 1 | `OBL-browser-keyboard-navigation` |
| `BR-11.2` | 1 | `OBL-browser-keyboard-navigation` |
| `BR-11.3` | 1 | `OBL-browser-keyboard-navigation` |
| `BR-11.4` | 1 | `OBL-browser-keyboard-navigation` |
| `BR-11.5` | 1 | `OBL-browser-keyboard-navigation` |
| `C1` | 2 | `OBL-load-selector-data`, `OBL-test-coverage` |
| `C2` | 3 | `OBL-load-selector-data`, `OBL-state-persistence`, `OBL-test-coverage` |
| `C3` | 3 | `OBL-project-switching-flow`, `OBL-state-persistence`, `OBL-test-coverage` |
| `C5` | 1 | `OBL-test-coverage` |
| `C6` | 2 | `OBL-configuration-load-and-defaults`, `OBL-test-coverage` |
| `C7` | 2 | `OBL-active-project-always-visible`, `OBL-test-coverage` |
| `C9` | 2 | `OBL-panel-displays-full-list`, `OBL-test-coverage` |
| `C10` | 4 | `OBL-configuration-load-and-defaults`, `OBL-load-selector-data`, `OBL-state-persistence`, `OBL-test-coverage` |
