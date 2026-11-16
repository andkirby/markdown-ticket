---
code: MDT-285
creationId: 257c67c1-6416-4abc-8be3-f66b330499e2
status: Implemented
dateCreated: 2026-11-15T01:01:31.934Z
type: Technical Debt
priority: Medium
phaseEpic: MDT-281
component: frontend
dependsOn: MDT-282
relatedTickets: MDT-129,MDT-168,MDT-197,MDT-246,MDT-248,MDT-286
implementationDate: 2026-11-16
implementationNotes: Selector policy/lifecycle and pin actions consolidated; 1477 frontend tests and 55 selector/pin browser cases pass. Evidence in docs/CRs/MDT-285/result.md.
---

# Consolidate project navigation and preference ownership

## 1. Description

### Requirements Scope

- preservation — improve project navigation and preference ownership through several related changes, without changing user-visible behavior.
- Remaining delivery under [MDT-281](MDT-281-frontend-architecture-ownership.md). This ticket absorbs [MDT-286](MDT-286-route-pin-ownership.md); completed children remain unchanged.

### Problem

- `ProjectSelector/useSelectorData.ts` interleaves preference validation, legacy migration and backend/browser precedence with acquisition, synchronization and debounced writes. Initial load and preference refresh repeat the same policy decisions.
- `routes/ProjectRouteHandler.tsx` owns pin metadata resolution and activation alongside route composition. Related callbacks cross the shell and props-only delivery surfaces.
- Separate extraction tickets repeat planning and verification overhead while leaving the wider project-navigation maintenance problem fragmented.

### Scope

1. Consolidate selector validation, defaulting, migration and merge decisions so initial load and resynchronization use the same policy, while retaining their established failure behavior.
2. Clarify selector acquisition, synchronization, pending-write and cleanup ownership; keep one writable selector snapshot and the existing public data contract.
3. Move project-qualified pin metadata and activation decisions out of the route shell, reusing existing pins, capabilities and route builders.
4. Simplify the directly affected callbacks and props at project navigation/delivery boundaries. Remove redundant wiring revealed by those moves, while preserving rendering and overlay lifetimes.
5. Characterize these flows together, preserve regression coverage and reconcile their architecture owners as one delivery.

Excluded: new preference keys, schema/storage/endpoint changes, selector or pin visuals, auth policy changes, a general persistence/navigation framework, broad overlay lifecycle work, reader history changes, and MDT-248/278 feature or UAT work. Existing selector state, project selection and pin storage remain separate authorities.

## 2. Decision

### Chosen Approach

- Deliver the complete scope above as one ticket with several reviewable commits. An extracted helper or hook is an implementation step, not a completion milestone for this ticket.
- Keep pure preference policy distinct from I/O lifecycle and pin actions. Reuse `useProjectManager`, `usePins`, existing selector contracts and route builders; add no global store, generic controller or parallel state model.
- Use one shared baseline and one final verification/result for the ticket, with focused tests after each step. Rerun broader checks when an intervening change or failure creates a relevant risk.
- `selectorPreferences.ts` / `selectorState.ts` own pure policy; `selectorBrowserPreferences.ts` / `selectorEvents.ts` own shared storage/event contracts. The existing selector hook owns acquisition, synchronization and writes; `usePinActions` owns metadata and pin-action delivery. Exact scope and executed evidence are in the [plan](MDT-285/plan.md) and [result](MDT-285/result.md).

### Preserved Owners and Contracts

| Concern | Owner / preservation |
| --- | --- |
| Selector defaults, validation, ordering and usage/favorites | [MDT-129 architecture](MDT-129/architecture.md); existing selector data contract and `selectorOrdering.ts` |
| Backend preference refresh and browser-only override precedence | [MDT-168 BR-7.1 refinement](MDT-168-configuration-editing-api.md); retain `mdt:selector-prefs-updated` and established initial-load/resync fallback distinctions |
| Selected project | Existing `useProjectManager`; no second manager or selection authority |
| Pin set and write capability | Existing `usePins` and current project-scoped pin behavior; no persistence changes |
| Route decisions and effect order | [Route architecture](../architecture/frontend-routes-architecture.md); preserve the four route-hook order and sole view-preference writer |
| Pin rendering and activation delivery | [Pin rail surface](../design/surfaces/pin-rail.spec.md); existing route builders, DOM/selectors and capability gating |
| Reader and overlay lifetimes | [MDT-248 architecture](MDT-248/architecture.md); Settings visibility remains with its current owner; overlays stay props-only |

## 3. Alternatives Considered

| Approach | Difference | Decision |
| --- | --- | --- |
| One project-navigation delivery with multiple focused commits | Covers policy, lifecycle, pin actions and affected wiring with shared verification | ACCEPTED: meaningful subsystem outcome with bounded scope |
| One ticket per extraction | Retains small delivery units but repeats tracking/baseline overhead | Rejected for the remaining work; use tasks and commits at that granularity |
| One combined navigation controller/store | Combines distinct state and lifecycle authorities | Rejected: unnecessary coupling and migration scope |
| Open-ended frontend cleanup | Adds unrelated hotspots until the patch feels substantial | Rejected: no coherent completion boundary |

## 4. Implementation Steps and Artifacts

The following steps belong to this ticket; they do not require separate tickets.

| Step | Work / expected artifact |
| --- | --- |
| T1 | Record callers, state/persistence owners, relevant ordering and exact mutation paths in `docs/CRs/MDT-285/plan.md`; capture a shared baseline and fill characterization gaps before production edits |
| T2 | Consolidate preference policy consumed by `frontend/src/components/ProjectSelector/useSelectorData.ts`; keep decoding/migration/merge decisions independent of React, browser storage and transport |
| T3 | Simplify acquisition/resync/debounced-write lifecycle in the existing selector owner, with explicit cleanup and access-mode handling; retain the public contract and single writable snapshot |
| T4 | Isolate metadata/activation decisions from `frontend/src/components/routes/ProjectRouteHandler.tsx` through consumed, narrowly scoped capabilities |
| T5 | Simplify affected selector/route/pin callback delivery; review `ProjectOverlays.tsx` only where those actions actually cross its interface; do not invent interface churn or move unrelated modal state |
| T6 | Run shared final verification, compare combined metrics, reconcile current owner documents and record evidence for every acceptance ID in `docs/CRs/MDT-285/result.md` |

Delivered production mutations are limited to `ProjectSelector/useSelectorData.ts`, its four colocated policy/I/O/event modules, three contract consumers, `routes/ProjectRouteHandler.tsx` and `routes/hooks/usePinActions.ts`. Existing pin persistence, project manager and route hooks retain their contracts. Inspection confirmed no pin action crosses ProjectOverlays, so its interface and lifetimes remain unchanged.

Documentation impact at implementation: review route architecture, MDT-129 selector ownership, MDT-168 refresh ownership and the pin-rail surface. Update only claims made stale by the final patch, with exact paths included in the implementation plan. Keep planning/result evidence under MDT-285; do not create a second evidence tree or per-helper reports.

## 5. Acceptance Criteria

- [x] AC-1: Shared preflight records callers, authoritative state, ordering, baseline evidence, exact code/documentation paths and explicit exclusions before production changes.
- [x] AC-2: Initial load and preference resync consume the same validation/migration/precedence policy without duplicating it in I/O paths. Malformed/legacy data and distinct initial-load/resync failures retain their characterized outcomes.
- [x] AC-3: Selector acquisition, synchronization and pending writes have clear lifecycle ownership. Existing debounce, reload, event listeners, unmount cleanup, browser-only overrides and `loadOwnerState=false` endpoint access behavior are preserved, with one writable snapshot.
- [x] AC-4: Pin metadata and activation decisions have a consumed owner outside the route shell. Same/cross-project activation, absent/deleted targets, activation while a ticket or repository document is open, project-qualified metadata, pin persistence and capability gating preserve their characterized behavior. Pending work is tested if an asynchronous boundary is present; no document-pin feature is added.
- [x] AC-5: Directly affected callback/prop wiring is simplified without changing rendered DOM/selectors, four route-hook order, selected-project authority, sole view-preference writer, Settings visibility or overlay/reader lifetimes. No generic controller, extra manager, store or copied snapshot is introduced.
- [x] AC-6: Focused policy/lifecycle/action tests and the relevant selector/pin browser journeys pass against the shared baseline and final patch; no existing assertion is weakened, skipped or deleted. The result maps evidence to AC-1 through AC-7 and records any pre-existing failure separately.
- [x] AC-7: All changed/new files are reviewed together. New production files stay outside RED, the frontend red set does not grow, combined complexity and retained debt are reported honestly, and types/lint/build/dependency and owner-document checks pass. Completion covers policy, lifecycle, actions and integration; a hook extraction alone does not satisfy the ticket.

## 6. Verification

- At T1 select the live subset of `ProjectSelector/useSelectorData.test.ts`, route-hook tests and any new colocated policy/action tests. Run focused tests after the corresponding step; characterize missing lifecycle cases before moving code.
- Run `bun run fe:test` and the shared browser command before/after the complete delivery: `bun run test:e2e -- tests/e2e/selector/project-selector.spec.ts tests/e2e/selector/project-browser.spec.ts tests/e2e/selector/project-accent-colors.spec.ts tests/e2e/pin-rail/pin-rail.spec.ts --workers=1`. Add reader/browser cases only if the actual wiring change affects their contracts.
- Final static/build checks: `bun run build:all`, then `bun run validate:ts:all`, explicit test-inclusive types when needed, `bun run lint:frontend`, `bun run check:frontend:modules`, `bun run test:frontend:modules`, and `bun run check:modules`. Complete generated-output builds before starting checks that resolve those outputs.
- Compare file-level metrics across the original and all changed/extracted files, plus `ts-metrics --red frontend/src`. Validate changed Markdown, local links and ownership claims against the final code.
- Share baseline/final evidence across the steps. Repeat broader checks only for relevant subsequent changes, failures or unresolved risks; normal commit hooks still apply.
- If characterization exposes a behavioral defect, record it separately from structural preservation and make any authorized correction distinguishable in commits. Re-plan if completing the work requires excluded storage/auth/reader behavior or a new shared framework.

## 7. Deployment

- Frontend refactor only; no deployment or live server restart. Deliver several focused commits under MDT-285, then close the ticket only after the combined acceptance criteria pass.
