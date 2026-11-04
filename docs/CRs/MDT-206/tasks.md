# Tasks: MDT-206

**Source**: canonical architecture/tests/bdd state + `tasks.trace.md`.

## Scope Boundaries

- Board layout mode: `routes/hooks/useViewModeRouting.ts` owns URL-derived layout and preferences; `App.tsx` is the route table; `Board.tsx` receives the selected layout.
- Swimlane runtime: `frontend/src/components/SwimlaneBoard/` owns lane model, lane UI, guarded drops, lifecycle controls, and semantic CSS.
- Testing: `frontend/src/components/SwimlaneBoard/helpers.test.ts`, `frontend/src/components/TicketCard.test.tsx`, and `tests/e2e/board/swimlane-board.spec.ts` own MDT-206 regression coverage.

## Architecture Coverage

Historical snapshot from earlier rounds; round-10 ownership is in current canonical trace.

| Layer | Arch Files | In Tasks | Gap | Status |
|-------|-----------:|---------:|----:|--------|
| runtime | 5 | 5 | 0 | pass |
| test | 3 | 3 | 0 | pass |
| doc | 1 | 1 | 0 | pass |

## Tasks

### Task 1: Build swimlane lane model helpers

**Skills**: frontend-react-component

**Makes GREEN (Automated Tests)**:
- `TEST-swimlane-helpers` -> `frontend/src/components/SwimlaneBoard/helpers.test.ts`

**Scope**: pure helpers for epic detection, lane grouping, No epic fallback, and progress math.
**Boundary**: no React rendering, no backend writes.

**Creates**:
- `frontend/src/components/SwimlaneBoard/helpers.ts`
- `frontend/src/components/SwimlaneBoard/helpers.test.ts`

**Modifies**:
- none

**Must Not Touch**:
- `shared/services/TicketService.ts`
- `server/services/TicketService.ts`

**Duplication Guard**:
- Use domain enum constants from `@mdt/domain-contracts`; do not copy status strings outside the helper's terminal status set.

**Verify**:
```bash
bun test --isolate frontend/src/components/SwimlaneBoard/helpers.test.ts
```

**Status**: done.

### Task 2: Integrate board layout mode and SwimlaneBoard runtime

**Skills**: frontend-react-component, mdt-ux-designer

**Makes GREEN (Automated Tests and Behavior)**:
- `TEST-swimlane-board-e2e`
- `board_mode_switches_to_swimlanes`
- `board_mode_persists_after_reload`
- `swimlanes_show_epic_rows_and_no_epic`
- `lane_headers_show_progress_and_lifecycle`
- `same_epic_drag_updates_status_only`
- `cross_epic_drag_is_rejected`
- `blocked_epic_close_surfaces_children`
- `lane_visibility_controls_do_not_mutate_tickets`
- `swimlane_badges_toggle_and_epic_open`
- `TEST-ticket-card-badge-visibility`

**Scope**: board layout persistence, header switcher integration, swimlane component rendering, lane controls, guarded drops, lifecycle actions, compact card-badge presentation, epic open action, and semantic CSS.
**Boundary**: no backend rule changes and no main view-mode route refactor.

**Creates**:
- `frontend/src/components/SwimlaneBoard/index.tsx`
- `frontend/src/components/SwimlaneBoard/swimlane-board.css`

**Modifies**:
- `frontend/src/components/Board.tsx`
- `frontend/src/components/TicketCard.tsx`
- `frontend/src/components/ViewModeSwitcher/`
- `frontend/src/index.css`

**Must Not Touch**:
- `frontend/src/components/Column/index.tsx`

**Duplication Guard**:
- Reuse `TicketCard`, `useDropZone`, `sortTickets`, status config, and design tokens; do not copy the Alpine implementation from `design3.html`.

**Verify**:
```bash
bun run test:e2e -- tests/e2e/board/swimlane-board.spec.ts --project=chromium
```

**Status**: done.

### Task 3: Wire stable E2E selectors and acceptance coverage

**Skills**: playwright-cli

**Makes GREEN (Automated Tests)**:
- `TEST-swimlane-board-e2e` -> `tests/e2e/board/swimlane-board.spec.ts`
- `TEST-ticket-card-badge-visibility` -> `frontend/src/components/TicketCard.test.tsx`

**Scope**: selector registry and E2E test file.
**Boundary**: tests must use selector registry, not guessed runtime class names.

**Creates**:
- `tests/e2e/board/swimlane-board.spec.ts`
- `frontend/src/components/TicketCard.test.tsx`

**Modifies**:
- `tests/e2e/utils/selectors.ts`

**Must Not Touch**:
- unrelated E2E suites

**Duplication Guard**:
- Add one `swimlaneSelectors` registry and import it from tests.

**Verify**:
```bash
bun run test:e2e -- tests/e2e/board/swimlane-board.spec.ts --project=chromium
bun test --isolate frontend/src/components/TicketCard.test.tsx
```

**Status**: done.

### Task 4: Maintain ticket-local workflow artifacts

**Skills**: mdt-pipeline-e2e, mdt:spec-trace-cli

**Makes GREEN (Automated Tests)**:
- `TEST-swimlane-helpers`
- `TEST-swimlane-board-e2e`

**Scope**: ticket-local pipeline, architecture, UX, tests, and task artifacts.
**Boundary**: do not update durable design docs without approval.

**Creates**:
- `docs/CRs/MDT-206/*.md`
- `docs/CRs/MDT-206/.pipeline-state.json`

**Modifies**:
- none

**Must Not Touch**:
- `docs/design/surfaces/swimlane-board.spec.md`
- `docs/design/surfaces/swimlane-board.mockups.md`

**Duplication Guard**:
- Treat Spec Trace generated `*.trace.md` files as projections and human `*.md` artifacts as concise workflow notes.

**Verify**:
```bash
spec-trace validate MDT-206 --stage all --format json
```

**Status**: done.

## Post-Implementation (earlier rounds)

- [x] No duplicated runtime owner introduced.
- [x] Unit helper tests GREEN.
- [x] Ticket card badge visibility tests GREEN.
- [x] Swimlane E2E GREEN.
- [x] Spec Trace requirements, BDD, architecture, tests, and tasks validate.

## UAT round 10: implementation scope

1. Reconcile authoritative ticket data for live file changes at the shared update boundary. Preserve refs, optimistic changes and project/ticket response ordering; account for removed values.
2. Add focused E2E and race regression coverage for live level and membership changes; verify the existing SSE and external-reference behavior, then update evidence and owner documentation if the actual event contract changes.

Historical completed tasks above remain prior-round history. At the start of round 10 it was not implemented or verified green; see the current verification record for subsequent evidence.

### TASK-5: reviewed mutation scope (2026-11-03)

Modify `frontend/src/hooks/useSSEEvents.ts`, `useProjectManager.ts`, `useTicketOperations.ts`, `frontend/src/services/dataLayer.ts`, reader detail-read ownership, `server/services/TicketService.ts`, `domain-contracts/src/ticket/view.ts`, and the event-system owner doc. A focused reconciliation hook may be created to keep request ordering separate from project discovery. Forward existing worktree metadata in unified canonical items. No SSE wire change, content auto-edit, user-server restart, commit or status change.

### TASK-6: reviewed mutation scope (2026-11-03)

Create `tests/e2e/board/live-epic-updates.spec.ts`; modify `tests/e2e/ticket/external-references.spec.ts` for the authoritative endpoint and add reader regression coverage at the same network seam. Add API coverage for unified metadata/capabilities in the existing server tests. Verify using the wrapper, changed TypeScript checks, targeted lint and builds; record exact outcomes and remaining gaps.

Reviewed scope additions: `frontend/src/components/routes/ProjectOverlays.tsx` forwards the selected project ID for reader event matching. `domain-contracts/src/ticket/entity.ts` and `shared/models/Ticket.ts` retain unified `kind`/`readOnly`/`stale` fields (the old normalizer dropped capability booleans); `shared/tests/models/MDT-205/level-normalize.test.ts` covers both normalization paths. `tests/e2e/utils/selectors.ts` registers lane child count and reader details selectors. Watcher ownership in TASK-5 is inspection only; its wire format remains unchanged. Existing refs reader tests must open the current details disclosure before asserting badges.

TASK-5 scope addition justified by production-path race evidence: modify `frontend/src/components/routes/ProjectRouteHandler.tsx` to pass the existing selected-manager update callback into `ProjectView`; preserve promise rejection/error handling. Keep same-project clearing policy inside the ticket reconciliation hook to avoid a new project-manager metrics red zone.

## Round-10 execution result

TASK-5 implementation and TASK-6 scoped verification are present in this checkout.
The combined browser run is **43/43**; focused frontend/server/shared tests,
TypeScript, full build, targeted lint and trace validation passed at the original
implementation baseline. A later TypeScript recheck has an unrelated server
auth-test error, recorded in verification.md. This records
implementation/check evidence, not user acceptance or a status transition.
See [verification.md](verification.md). No historical tracker/pipeline completion
record was rewritten to imply a fresh acceptance decision.
