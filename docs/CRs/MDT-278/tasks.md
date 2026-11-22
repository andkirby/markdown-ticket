# Tasks: MDT-278 Settings search presentation

## Scope and baseline

One vertical presentation increment on baseline 4760e618. Historical delivery remains in result.md. Canonical ownership/GREEN links are in tasks.trace.md. C1 and C2 apply to the entire task. Preserve original tests and the shared document tab styling from f1588230.

## Milestone M1 — readable search and canonical return

Checkpoint: all three scenarios and both test plans pass against the integrated application. No horizontal preparatory slice is needed.

### Task 1: Complete Settings main-area search and persistent navigation

**Canonical ID**: TASK-1
**Skills**: mdt-frontend, good-css, playwright-cli
**Milestone**: M1 — all search journeys (BR-2.1, BR-2.2, BR-2.3)

**Structure**: Existing Settings composition/navigation/content; new feature-local search state/results; existing component stylesheet and token owner.

**Makes GREEN (Automated Tests)**:
- TEST-settings-search-layout → tests/e2e/settings/search-layout.spec.ts (all eight cases)
- TEST-settings-preservation → tests/e2e/settings/workspace.spec.ts (nine retained journeys)

**Makes GREEN (Behavior)**:
- settings_readable_results, settings_result_return, settings_bounded_search → tests/e2e/settings/search-layout.spec.ts

**Scope**: Move readable results into the main content viewport, keep search fixed above category/results scrollers, preserve canonical activation/return and captured browsing category.
**Boundary**: Presentation and local search interaction only.

**Creates**:
- frontend/src/components/SettingsWorkspace/useSettingsSearch.ts
- frontend/src/components/SettingsWorkspace/SettingsSearchResults.tsx
- tests/e2e/settings/search-layout.spec.ts (authored during Tests; retain all assertions)

**Modifies**:
- frontend/src/components/SettingsWorkspace/index.tsx
- frontend/src/components/SettingsWorkspace/SettingsNavigation.tsx
- frontend/src/components/SettingsWorkspace/WorkspaceContent.tsx
- frontend/src/components/SettingsWorkspace/workspace.css
- frontend/src/styles/design-tokens.css
- docs/design/surfaces/settings.spec.md
- docs/design/surfaces/settings.interactions.md

**Deletes**: None.
**Must Not Touch**: server/, shared/, domain-contracts/, route hooks, scalar session/persistence, feature editor commands, TicketViewer/, shared tabs and pin drag implementation.
**Exclude**: New APIs/stores/dependencies, duplicate catalogs/editable result controls, global CSS reset, replacing the modal/scroll-history system.
**Anti-duplication**: Import searchSettings/settingsCategories from catalog.ts and retain current canonical openTarget/useWorkspaceFocus paths.
**Duplication Guard**: Search query/scope/active selection/scroll have one feature-local owner; categories/routes remain composition-owned; confirm no copied persistence/ranking logic.
**Re-plan Trigger**: If route, storage, authorization or reader lifetime must change, return to Architecture rather than expanding this task.

**Verify**:
```bash
bun run test:e2e -- tests/e2e/settings/search-layout.spec.ts tests/e2e/settings/workspace.spec.ts
bun run fe:test
bun run build:all
```

**Observe**:
```bash
bun run test:e2e -- tests/e2e/settings/search-layout.spec.ts
```

Expected: results in bounded main area, categories retained on desktop, persistent search at 320/390/1100px, canonical control focus, Back restores results and clear restores the pre-query category. Browser screenshots are captured by this command in test-results.

**Done when**:
- [x] New owning browser suite demonstrates RED→GREEN and original nine journeys stay GREEN
- [x] All three BDD scenarios have real browser proof
- [x] No duplicate catalog, persistence or route owner
- [x] Named-grid, logical/token/hover/press/focus and text-wrapping review passes
- [x] Actual create/modify/delete paths match mutation intent
- [x] Scope, no-results, clearing, stale active identity and launcher focus cases pass

### Task 2: Settings UAT previews and project context

**Canonical ID**: TASK-2

Compose samples around existing renderers and setting owners. Group badges with the ticket card and colors with the project card and chip in Appearance. Keep the project editor in the shared overlay host with an opt-in keyboard boundary and Settings as its retained parent. Move sharing controls to Access and preserve the selected project.

**Verify**: `bun run test:e2e -- tests/e2e/settings`, `bun run fe:test`, `bun run check:frontend:modules`, `bun run validate:ts` and `bun run build:all`.

- [x] UAT and existing Settings journeys pass.
- [x] Preview, catalog and overlay changes preserve writer and capability ownership.
