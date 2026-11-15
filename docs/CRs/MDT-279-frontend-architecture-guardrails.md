---
code: MDT-279
creationId: 79f6101f-bc3c-4f6b-b645-d80dde530a5f
status: Implemented
dateCreated: 2026-11-11T08:58:01.259Z
type: Technical Debt
priority: Medium
component: frontend
relatedTickets: MDT-266,MDT-248,MDT-129
implementationDate: 2026-11-14
implementationNotes: Board controlled and standalone ownership separated; direct controlled sorting; 1417 frontend tests and 37 browser tests pass; isolated dependency-cruiser trial recommends a separate frontend rollout.
phaseEpic: MDT-281
---

# Clarify Board ownership and evaluate dependency-cruiser

## 1. Description

### Requirements Scope

- preservation — retain Board behavior while removing competing project-data owners and mirrored controlled sort state.
- This ticket delivers two bounded results: Board ownership cleanup and a dependency-cruiser experiment with a recorded decision.
- The other four frontend hotspots remain a roadmap; their refactors and a permanent frontend-wide enforcement rollout are separate work.
- Source baseline: `60bbe9ac`; ticket hardening follows the 2026-11-14 review at `a926582b`.
- Implementation and acceptance evidence: [MDT-279 result](MDT-279/result.md); ownership plan: [plan](MDT-279/plan.md); tooling decision: [dependency-cruiser experiment](MDT-279/dependency-cruiser.md).

### Problem

- [Board.tsx](../../frontend/src/components/Board.tsx) calls `useProjectManager` at line 113 even when its caller supplies the selected project and tickets; [ProjectRouteHandler.tsx](../../frontend/src/components/routes/ProjectRouteHandler.tsx) already owns project state.
- Board copies `sortPreferences` into local state and synchronizes them with a timer at lines 187–199; column rendering also reads that local copy.
- [check-module-boundaries.ts](../../scripts/check-module-boundaries.ts) excludes frontend sources and defaults `@/*` to `server/*`. The graph-tool trial must establish frontend resolution and rule coverage before recommending adoption.

### Principles

| ID | Principle | Concrete application here |
| --- | --- | --- |
| P1 | One authoritative owner per data lifecycle. | Controlled Board consumes its caller's data and mutation capabilities; standalone Board has one manager owner. |
| P2 | Separate authoritative data from interaction state. | Pending drag presentation, column collapse and position tracking do not justify another project-data manager. |
| P3 | Derive controlled values directly. | Supplied sort preferences drive every Board/column/swimlane consumer without a copied state value or synchronization timer. |
| P4 | Keep dependency direction explicit. | Trial route-hook, declared pure-policy and runtime-cycle rules against allowed and forbidden fixtures. |
| P5 | Make the smallest proven change. | Preserve existing contracts, reuse existing hooks, compare real before/after evidence and stop the tool experiment at its budget. |

### Board Ownership Contract

| Concern | Controlled Board | Standalone Board | Required evidence |
| --- | --- | --- | --- |
| Selected project, ticket snapshots, loading and project-data errors | Supplied by the caller's existing project manager. | One standalone adapter owns one project manager lifecycle. | Controlled mounting does not instantiate a Board-local manager or add its project/config/ticket reads and SSE subscriptions. |
| Ticket mutations and reconciliation | Use the caller's mutation capability and its existing reconciliation authority. | Use the same standalone manager's capabilities. | One writable drop invokes one mutation capability; read-only and unchanged-status drops invoke none; settlement remains project-qualified. |
| Temporary optimistic presentation | Board-local pending intent may remain; it is not another authoritative ticket snapshot. | Same distinction. | Confirmation/failure clears or settles the overlay according to characterized behavior. |
| Position ledger and rollback interaction state | Explicit Board interaction capability/state, separate from project discovery and ticket acquisition. | Same logical responsibility, wired to standalone capabilities as necessary. | Preserve existing working hold/rejected restoration and failure rollback scenarios; do not keep a project manager merely to obtain position helpers. |
| Sort selection and persistence | Caller supplies the value and owns persistence; prop changes alone cause no Board write. | Board owns its local preference and existing config writes. | Every sort consumer reflects a controlled rerender before timers flush; standalone changes retain their reload behavior. |
| Collapse, mobile column selection and drag affordances | Board-local UI state. | Board-local UI state. | No new global store or route ownership for these concerns. |

- Current production caller: [ProjectView.tsx](../../frontend/src/components/ProjectView.tsx), lines 232–251, supplies project/tickets/loading/mutation props. An explicit `null` project and empty ticket array remain controlled empty state; they must not trigger standalone selection.
- Inventory current callers before implementation and map each to one mode. Preserve existing calling conventions; do not introduce an ambiguous mixed-owner fallback.
- Module names and wrapper mechanics belong to architecture preparation; the ownership and observable outcomes above are fixed for that design.

### Execution Boundary

- Production focus: `frontend/src/components/Board.tsx` and focused Board helpers selected during architecture preparation.
- Permit narrow capability/prop wiring in `ProjectView.tsx` and `routes/ProjectRouteHandler.tsx` where needed for the Board contract.
- Reuse `useProjectManager`, `useTicketReconciliation`, `useTicketOperations` and position-tracking capabilities. Changing their general semantics is separate scope.
- Preserve route-hook effect order, view-preference writers, `authFetch` capability rules, existing SSE ownership, storage keys/formats, selectors and keyboard behavior.
- No reader, DocumentsLayout, selector, pin-wiring or overlay-lifecycle refactor; no visual redesign, state-library change, unrelated lint cleanup or permanent CI/graph-engine migration.

### Five-Place Roadmap

| Priority | Place | Concrete concern | Delivery boundary |
| --- | --- | --- | --- |
| 1 | [Board.tsx](../../frontend/src/components/Board.tsx) | Competing project-data ownership and mirrored sort props; baseline CoC 108. | This ticket. |
| 2 | [TicketViewer/index.tsx](../../frontend/src/components/TicketViewer/index.tsx) | Source/session, reference history, layout and rendering orchestration; baseline CoC 388. | Follow-up with its own ownership outcome and preservation tests; coordinate MDT-248. |
| 3 | [DocumentsLayout.tsx](../../frontend/src/components/DocumentsView/DocumentsLayout.tsx) | Selected-file navigation, realtime/delete fallback and favorites-write coordination; baseline CoC 208. | Follow-up with explicit navigation and write-lifecycle owners. |
| 4 | [useSelectorData.ts](../../frontend/src/components/ProjectSelector/useSelectorData.ts) | Validation/migration, backend persistence and browser overrides; baseline CoC 91. | Follow-up preserving precedence and debounce contracts. |
| 5 | [ProjectRouteHandler.tsx](../../frontend/src/components/routes/ProjectRouteHandler.tsx) / [ProjectOverlays.tsx](../../frontend/src/components/routes/ProjectOverlays.tsx) | Pin/sort wiring and overlay interface pressure; shell baseline CoC 43. | Follow-up for specific shell concerns; only Board capability wiring is permitted here. |

- Metrics are the recorded 2026-11-11 preparation baseline, not current readiness claims.
- These roadmap rows are not completion criteria for MDT-279 and do not require creating or finishing other tickets before closure.

## 2. Dependency-Cruiser Experiment

### Scope and Budget

- Apply [Deptrac's dependency-policy model](https://deptrac.github.io/deptrac/concepts/) using a TypeScript-compatible engine.
- Trial only [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) against the existing checker; do not add a third tool evaluation.
- Maximum effort: four engineering hours total, including setup, graph generation, fixture checks, comparison and the report. Record time spent and stop when the budget expires.
- Capture the pre-refactor frontend graph and analysis exclusions; rerun the same command after the Board change and explain changed edges.
- Keep trial dependencies/configuration isolated. Do not alter root dependency manifests/lockfiles, replace the backend checker or add a permanent CI gate in this ticket.
- Compare the existing checker's exported fixture API and documented gaps; do not build a second complete frontend analyzer merely to make the comparison.
- Store pinned version, reproducible commands/configuration, graph evidence, fixture results and the recommendation in `docs/CRs/MDT-279/dependency-cruiser.md`; keep any necessary repro fixtures/configuration under `docs/CRs/MDT-279/poc/`.

### Fixed Fixture Matrix

| Case | Expected result required for an adoption recommendation |
| --- | --- |
| Frontend `@/` and TSX; shared package imports | Resolve to the correct frontend/workspace targets, not the server alias; explain build prerequisites and asset handling. |
| Route shell → route hook; route hook → shell/sibling | Allow composition; reject forbidden direction through relative imports, aliases and re-export/barrel paths. |
| Declared pure policy → domain types; pure policy → React/UI/I/O adapter | Allow the declared domain contract; reject forbidden framework/adapter coupling. Classify concrete modules, not every file in a folder called `utils`. |
| Runtime cycles and type-only relationships | Reject runtime cycles; do not mislabel a type-only cycle as a runtime cycle. Type-only imports still obey ownership restrictions. |
| Literal dynamic imports and unresolved local imports | Apply the configured dependency rules to literal imports; report unresolved local targets as actionable failures. Record computed-import limitations explicitly. |
| Existing valid imports and known violations | Allowed fixtures pass without false positives; forbidden fixtures fail with rule/source/target diagnostics. Record existing graph violations rather than suppressing them broadly. |

### Adoption Rubric and Stop Rule

- Recommend `adopt` only when every fixture expectation passes, the real frontend run has no unexplained local-resolution gaps, and the comparison demonstrates a concrete coverage or maintenance advantage without duplicating permanent policy definitions.
- Recommend `extend-current` when the trial adds no demonstrated advantage or the existing checker needs only a small frontend-scan/alias extension to satisfy the same cases.
- Record `inconclusive` when setup, unresolved gaps or the effort limit prevent a justified choice; include attempted commands, failed/blocked cases and the smallest follow-up.
- Any of these three evidence-backed outcomes completes the experiment. Adoption, additional evaluation and a frontend-wide CI rollout are not required for ticket closure.
- The trial decision does not block Board cleanup: retain current ESLint/backend checks and use the Board behavior tests below. A dependency graph cannot establish correct state ownership or effect ordering.

## 3. Design and Compatibility Decisions

| Decision | Required resolution before the relevant code move |
| --- | --- |
| Controlled/standalone mechanics | Show the caller map and mode boundary; controlled empty/null state never falls into standalone mode. Avoid conditionally calling hooks inside one component. |
| Mutation, position and optimistic state | Name their owners and the capabilities Board consumes; preserve characterized working behavior without moving a second ticket snapshot into a new hook. |
| Sort compatibility | Identify every Board/Column/swimlane sort reader; all use the same effective value and the controlled path performs no preference writes on rerender. |
| Evidence gaps | Add missing Board characterization cases before changing production ownership. Record pre-existing failures separately; do not weaken assertions or silently add correctness changes. |

- Concrete ownership decisions are recorded in the implementation plan; verified behavior and checks are recorded in the result. The four roadmap follow-ups and permanent frontend enforcement remain separate work.

## 4. Acceptance Criteria

### Board Result

- [x] AC-1: A before/after Board ownership map identifies both usage modes, every existing caller, authoritative data, mutation/reconciliation, optimistic presentation, position tracking and sort persistence; no implementation decision for the other roadmap areas is required.
- [x] AC-2: Mounting controlled Board, including `selectedProject=null` and empty tickets, creates no Board-local project manager or additional project-data subscription/read lifecycle. Writable drops use the supplied mutation capability once; read-only/unchanged-status drops do not mutate.
- [x] AC-3: Standalone Board retains one project-data owner, selection/loading/error behavior and mutation/reconciliation flow; position tracking and optimistic presentation remain supported without an extra project manager.
- [x] AC-4: Controlled sort changes drive ticket order and all child sort consumers on rerender before timer flushing, without copying props to sort state or writing preferences. Standalone sort changes retain existing persistence/reload behavior.

### Experiment and Regression Gates

- [x] AC-5: The isolated trial records frontend before/after graph results, or the exact command/blocker if acquisition fails, plus explicit scope/exclusions and a result or documented blocker for every fixed fixture case. Failed/blocked cases prevent an `adopt` recommendation, not completion of a justified negative/inconclusive experiment.
- [x] AC-6: Existing route-hook ESLint restrictions, backend/package checks and CI behavior remain intact; no permanent graph-engine rollout or duplicate production policy is introduced.
- [x] AC-7: Report file-level metrics for every changed original and extracted frontend artifact using the existing tool; new modules stay outside red. Explain any remaining Board red score against the concrete ownership improvement; a smaller original file alone is insufficient evidence.
- [x] AC-8: Existing permanent exception inventories do not expand. Trial violations and before/after changes are reported explicitly; broad ignores or regenerated baselines cannot hide a new Board dependency.
- [x] AC-9: Baseline and post-change Board characterization, relevant browser journeys, frontend tests, types, lint and builds are recorded; existing assertions are preserved and pre-existing failures are distinguished from regressions.
- [x] AC-10: The route architecture owner documents the verified controlled-Board integration and data authority after implementation. The experiment report records proposed future enforcement separately from current CI behavior.
- [x] AC-11: The report records effort within the four-hour budget and an `adopt`, `extend-current` or `inconclusive` recommendation applying the stated rubric. Board completion requires neither trial adoption nor changes in roadmap rows 2–5.

## 5. Verification

### Board Characterization Contract

| Scenario | Evidence to capture before and after |
| --- | --- |
| Controlled render, empty/null project and rerender | Board renders supplied state without invoking its own manager; no fallback selection. Account for ordinary React rerenders/Strict Mode rehearsal rather than asserting a global hook-call total. |
| Controlled and standalone sorting | Controlled DOM ordering/child values update before timers flush and cause no preference write; standalone ordering survives reload. |
| Successful, failed and unchanged-status drops; read-only access | Supplied callback invocation/denial, optimistic settlement and failure rollback preserve observed behavior. |
| Hold/rejected position paths | Existing working position-store/get/clear and restore-order scenarios remain compatible in each usage mode. |
| Project switch with pending write/response; reconnect; unmount | Data and settlement stay project-qualified; Board introduces no additional project-data owner and resources clean up correctly. |

- Add focused coverage in `frontend/src/components/Board.ownership.test.tsx` or the equivalent colocated Board test module chosen by architecture.
- Existing browser entry points: `tests/e2e/board/drag-drop.spec.ts`, `tests/e2e/board/board-filter.spec.ts`, `tests/e2e/board/swimlane-board.spec.ts` and `tests/e2e/navigation/view-mode-switcher.spec.ts`; add the missing ownership/project-switch cases at the appropriate test layer.
- Run `bun run fe:test`, `bun run lint:frontend`, `bun run validate:ts` and `bun run build:all`; run affected E2E specs through `bun run test:e2e -- <specs>`.
- Keep `bun run check:modules` and `bun run test:modules` green; preserve current route-hook lint fixtures/guarantees. No new frontend-wide CI promise is made by the isolated trial.
- Review the complete changed/extracted file set, dependency edge delta and owner-document claims; the four roadmap follow-ups are excluded from this verification scope.

### Recorded Evidence and Owners

- Historical source baseline `60bbe9ac`: Board CoC 108; frontend suite 1,399 pass / zero fail, frontend lint/type checks and full build passed during preparation; no recorded browser baseline. Refresh affected behavior evidence before production changes.
- 2026-11-14 review at `a926582b`: module checker passed with 312 sources, 1,180 edges, zero violations/exceptions; frontend exclusion was confirmed from source. Ticket Markdown lint passed.
- Completed work to retain: `555e0c4c` filter reconciliation and `60bbe9ac` route-hook import enforcement.
- Normative owners: [frontend conventions](../../frontend/src/AGENTS.md), [route architecture](../architecture/frontend-routes-architecture.md), [event system](../architecture/event-system/EVENT_SYSTEM.md) and [authentication/sharing](../architecture/auth-and-sharing-architecture.md).
- Existing Board data/interaction implementations: [useProjectManager](../../frontend/src/hooks/useProjectManager.ts), [useTicketReconciliation](../../frontend/src/hooks/useTicketReconciliation.ts), [useTicketOperations](../../frontend/src/hooks/useTicketOperations.ts) and [useTicketPosition](../../frontend/src/components/Column/useTicketPosition.ts).
