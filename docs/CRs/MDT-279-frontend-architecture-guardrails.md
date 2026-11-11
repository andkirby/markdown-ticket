---
code: MDT-279
creationId: 79f6101f-bc3c-4f6b-b645-d80dde530a5f
status: Proposed
dateCreated: 2026-11-11T08:58:01.259Z
type: Technical Debt
priority: Medium
component: frontend
relatedTickets: MDT-266,MDT-248,MDT-129
---

# Strengthen frontend ownership boundaries and prevent architecture regressions

## 1. Description

### Requirements Scope

- preservation — retain existing user behavior while clarifying frontend ownership and enforcing architectural constraints.
- Preparation baseline: commit `60bbe9ac`, reviewed on 2026-11-11.
- Delivery: incremental, separately reviewable slices; begin with enforcement coverage and Board ownership.

### Problem

- Frontend state and lifecycle ownership are unclear in several heavily used surfaces; a component can receive authoritative state and also instantiate an independent owner.
- Existing dependency enforcement covers backend/shared packages and selected route-hook imports, leaving most frontend dependency relationships unchecked.
- Large files mix unrelated responsibilities; moving code into another large hook would relocate the problem without improving its interface.

### Principles to Apply

| ID | Principle | Review question |
| --- | --- | --- |
| P1 | One authoritative owner per state, write path and shared lifecycle; derive controlled values directly from props. | Who owns selection, tickets, sort order, persistence and subscriptions, and why does another copy exist? |
| P2 | Explicit dependency direction and feature interfaces; pure policy does not depend on React, transport, storage or UI. | Which dependencies are permitted, including type imports, and which consumers may access private feature modules? |
| P3 | Separate pure transformations, React lifecycle and I/O; extract around a concrete responsibility with a small interface. | Does the extraction reduce what callers must understand, or merely move branches and expose many setters? |
| P4 | Keep lifecycle and resource contracts explicit. | What starts, cancels, refreshes and disposes a request/subscription, and what happens on project switch, lock, reconnect or unmount? |
| P5 | Make architecture checks executable and introduce them incrementally. | Can a forbidden dependency fail CI, can ownership behavior be tested, and can existing exceptions only shrink without explicit review? |

- Keep feature-specific code close to its consumer; promote shared helpers when there are actual consumers.
- Treat complexity metrics as evidence for investigation and regression detection; do not use line count or a lower score as proof of good design.
- Preserve existing feature contracts before choosing new boundaries; dependency checks supplement behavior tests and architecture review.

### Top Five Priority Places

| Priority | Current owner / evidence | Concrete concern | Improvement to design and verify |
| --- | --- | --- | --- |
| 1 | [Board.tsx](../../frontend/src/components/Board.tsx), especially lines 112–122 and 187–199; CoC 108 | Instantiates `useProjectManager` even when selected project/tickets come from props; mirrors controlled sort preferences through a timer effect. The route also owns project state. | Establish explicit controlled versus standalone ownership; one project/ticket lifecycle per usage and direct derivation of controlled sort values. Preserve drag/drop, reconciliation and standalone usage. |
| 2 | [TicketViewer/index.tsx](../../frontend/src/components/TicketViewer/index.tsx), especially lines 124–253; CoC 388 | Combines ticket/repository-document sources, main/reference sessions, reader navigation, layout measurements and chrome state. Several focused hooks already exist. | Reuse those owners and separate remaining source/session, layout and rendering concerns by lifecycle; keep main/reference histories, promotion, source isolation and focus behavior intact. Coordinate with active MDT-248 refinements. |
| 3 | [DocumentsView/DocumentsLayout.tsx](../../frontend/src/components/DocumentsView/DocumentsLayout.tsx), especially lines 88–134, 291–385 and 538–618; CoC 208 | Coordinates tree consumption, selected-file URL/history, SSE refresh/delete fallback, favorites writes, recents and layout preferences in one surface. | Give navigation/realtime, favorite-write coordination and presentation cohesive interfaces while retaining the existing shared document-tree owner. Preserve project isolation, favorites ordering, fallback selection and reconnect behavior. |
| 4 | [ProjectSelector/useSelectorData.ts](../../frontend/src/components/ProjectSelector/useSelectorData.ts), especially lines 40–184 and 310–415; CoC 91 | Mixes backend loading, debounced persistence, browser preference overrides, migration/validation and sync events. | Separate pure decoding/migration and persistence adapters from React orchestration; retain browser-over-backend precedence, storage keys, debounce semantics and read-only capability behavior. |
| 5 | [routes/ProjectRouteHandler.tsx](../../frontend/src/components/routes/ProjectRouteHandler.tsx), especially lines 90–136 and 169–176; [ProjectOverlays.tsx](../../frontend/src/components/routes/ProjectOverlays.tsx) interface at lines 19–59; shell CoC 43 | Route shell also wires pins and scoped sort persistence while passing many overlay fields; its documented follow-ups already identify this pressure. | Keep route composition thin, put each remaining concern behind a focused interface and review overlay ownership by lifecycle. Preserve documented route-hook effect order, view-preference writers and Settings visibility ownership. |

- Priority reflects ownership risk and maintenance cost, rather than a descending complexity ranking.
- Metrics measured with the repository `ts-metrics --all` command against these five paths at the preparation baseline; thresholds remain those in `.ts-metrics.rc`.
- Existing in-flight Settings/design and MDT-248 changes require coordination; this ticket does not absorb their product decisions.

### Affected Areas

- `frontend/src/`: route composition, board, reader, documents workspace and project selector.
- `scripts/`, `eslint.config.ts`, `package.json`, `.github/workflows/`: dependency analysis, fixtures and CI integration.
- `docs/architecture/`: durable frontend ownership and dependency contracts.

### Scope

- In scope: ownership map for the five places; behavior-preserving refactor slices; frontend dependency coverage; tested rules and audited existing exceptions; documentation reconciliation.
- Out of scope: visual redesign, new product behavior, a new state-management framework, persistence-format changes, backend modularization already owned by MDT-266, and unrelated lint/Knip cleanup.

## 2. Desired Outcome

### Success Conditions

- Each priority surface has explicit state, persistence, request and subscription owners with a concise consumer interface.
- Controlled Board usage consumes the route's authoritative project/ticket state; standalone usage retains an explicit owner.
- Dependency violations are reported from real frontend source analysis during local checks and CI.
- A proposed boundary change is checked against both the allowed dependency matrix and behavior/lifecycle invariants.
- Each slice reduces a demonstrated maintenance problem; extracted files do not hide displaced complexity or duplicate ownership.

### Prevention Strategy

| Mechanism | What it must prevent or expose |
| --- | --- |
| Dependency policy | Forbidden directions, private feature imports, runtime cycles and unresolved local/aliased imports in the declared analysis scope. |
| Positive and negative architecture fixtures | A rule that looks configured but silently misses aliases, barrels, type imports or literal dynamic imports. |
| State/lifecycle tests | Independent copies of controlled state, stale cross-project updates, duplicate lifecycle owners, cleanup failures and persistence drift. |
| Complexity and exception review | New red modules, displacement into helpers and blanket exclusions that hide new violations. |
| Ownership review | A boundary that passes import rules but still exposes excessive implementation details or mixes responsibilities. |

### Existing Guardrails to Extend

- `scripts/check-module-boundaries.ts` already resolves imports, applies package/capability rules, detects runtime cycles and rejects stale exact exceptions.
- Its `scanModuleSources()` at lines 250–251 scans domain-contracts/shared/server/CLI/MCP sources; it excludes `frontend/src`.
- Its default `@/*` alias points to `server/*` and overrides configured aliases; frontend coverage must resolve `@/` from the appropriate workspace instead.
- `bun run check:modules` currently passes: 312 sources, 1,180 resolved edges, zero violations and zero exact exceptions. This does not establish frontend graph coverage.
- `.github/workflows/boundary-validation.yml` already runs module checks and fixtures.
- `eslint.config.ts` already restricts route-hook sibling/shell imports, including type imports; preserve those guarantees while deciding which checker owns each rule.
- `check:boundaries` validates decoder/request-boundary conventions; keep its distinct purpose clear.

### Tooling Direction

- Apply [Deptrac's concepts](https://deptrac.github.io/deptrac/concepts/): classify modules, explicitly permit dependency directions, and report violations; [Deptrac itself analyzes PHP](https://deptrac.github.io/deptrac/).
- First preparation step: run a bounded [dependency-cruiser](https://github.com/sverweij/dependency-cruiser) experiment before moving production boundaries. Generate the current frontend dependency graph and compare the trial with the existing TypeScript checker; frontend-aware extension remains an adoption option.
- The trial must exercise the relevant [TypeScript resolution options](https://github.com/sverweij/dependency-cruiser/blob/main/doc/options-reference.md) and [dependency rules](https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md) against actual repository imports and controlled fixtures.
- [eslint-plugin-boundaries](https://www.jsboundaries.dev/docs/quick-start/) is an alternative for element/public-interface policies in the existing lint workflow; justify overlap and resolver behavior before adding it.
- Give each rule one canonical policy owner. Keep immediate editor feedback consistent with CI instead of maintaining divergent duplicate rulesets.
- Static dependency checks do not establish correct state ownership, effect ordering, race handling or UX behavior; verify those separately.

### Refactoring Experiment

- Capture a reproducible pre-refactor frontend graph, explicit analysis scope and initial violation inventory; preserve the existing checker and CI gates during the trial.
- Pilot three policies: route-hook dependency direction, pure-policy isolation from UI/I/O, and runtime-cycle prevention. Use fixtures to prove both allowed and forbidden edges.
- Verify workspace-specific aliases, TSX, shared package resolution, re-exports, type-only relationships and literal dynamic imports; record unresolved or unsupported cases.
- Compare coverage, false positives, diagnostic clarity, execution time and configuration maintenance against extending the existing checker. Record the trial version, commands and result.
- Decide which engine owns production enforcement before wiring a permanent gate. Reuse the selected rules and before/after graph checks during each refactoring slice.
- Completion is the graph, tested pilot policies and an evidence-based adopt/extend decision; the experiment does not require production migration to dependency-cruiser.

### Constraints

- Preserve existing React/Bun architecture, route and selector contracts, `authFetch` capability boundaries, shared request ownership, lazy SSE behavior and canonical data authority.
- Keep storage formats, keys, preference precedence, URL/back/close behavior, `data-testid` anchors and keyboard/focus contracts compatible.
- Define frontend classifications from responsibilities; a folder named `hooks`, `utils` or `services` alone does not prove purity or ownership.
- Distinguish runtime cycles from type-only graph relationships; prohibited ownership edges remain prohibited when imported only as types.
- If existing frontend violations require an initial baseline, review each exact rule/from/to entry with an owner, reason and removal condition. Reject stale entries, new unapproved violations and broad folder suppressions; do not regenerate the baseline to make a change pass.

## 3. Open Questions

| Area | Question to resolve before dependent implementation | Constraint |
| --- | --- | --- |
| Enforcement engine | Does the dependency-cruiser trial provide better coverage, diagnostics and maintenance cost than extending the current checker? | Run the bounded experiment first; record an adopt/extend decision before permanent enforcement. |
| Boundary model | Which modules are composition, feature orchestration, presentation, pure policy and adapters; what are their public interfaces? | Document allowed edges and intentional exceptions before enforcement. |
| Feature slicing | What is the smallest safe responsibility to separate in each priority place? | Start with Board; preserve tested contracts and coordinate active feature work. |
| Baseline | Which existing frontend graph violations need reviewed temporary exceptions? | Exact entries with ownership and removal conditions; no broad allowlist. |
| Resolution coverage | How are workspace aliases, shared package exports, assets and computed imports represented? | Unresolved local imports must not disappear silently; report static-analysis limits. |

### Decisions Deferred

- Exact extracted module names and interfaces, the final graph engine, any required new dependency, and implementation task decomposition belong to architecture preparation.
- No library installation or production refactor is authorized by this ticket's creation alone.

## 4. Acceptance Criteria

### Functional and Architectural

- [ ] AC-1: A before/after ownership map covers all five priority places, including state, writes, subscriptions, request sharing, persistence and public interfaces; it is grounded in current owner documents and tests.
- [ ] AC-2: Controlled Board usage has one authoritative project/ticket lifecycle and directly reflects supplied sort preferences; standalone operation, mutation settlement and project switching remain supported by behavior tests.
- [ ] AC-3: Reader, DocumentsLayout, selector and route-shell slices implement the agreed responsibility boundaries while preserving their current source/history, realtime, preference, capability and navigation contracts.
- [ ] AC-4: The production frontend participates in local and CI dependency analysis; fixtures prove allowed imports pass and forbidden directions/private imports fail across relative paths, `@/` aliases, re-exports, type imports and literal dynamic imports.
- [ ] AC-5: Runtime cycles and unresolved local/aliased imports fail the declared gate unless covered by an audited existing exact exception; policy documents explain type-only relationships and static-analysis limits.
- [ ] AC-6: Existing route-hook restrictions and backend/package checks remain active; each rule has one authoritative definition and consistent editor/CI behavior.

### Non-Functional

- [ ] AC-7: Report before/after file and function complexity across every changed original and extracted artifact; new modules satisfy the existing metric gate and no unchanged debt baseline worsens.
- [ ] AC-8: Existing exceptions have owners, reasons and removal conditions; removing a violation also removes its exception, and adding an unapproved violation fails CI.
- [ ] AC-9: Applicable unit, integration, type, lint and build checks pass for each slice; affected browser journeys have recorded baseline and post-change evidence.
- [ ] AC-10: Durable owner documents describe implemented and verified ownership/dependencies; target designs remain ticket-local until verified.
- [ ] AC-11: The dependency-cruiser experiment records a reproducible baseline graph, three tested pilot policies, resolution/coverage limits and a comparison with the existing checker; its adopt/extend decision precedes permanent enforcement.

### Preservation Cases

- [ ] Project switches and delayed responses cannot update the previous project's state.
- [ ] Lock/read-only transitions preserve existing capability and data-visibility rules.
- [ ] Reader main/reference history, document promotion, reload/deep-link, close and focus restoration behavior remain compatible.
- [ ] SSE reconnect, document deletion fallback, favorite-write ordering and resource cleanup retain their current contracts.
- [ ] Selector validation/migrations, unavailable storage and browser/backend preference precedence retain existing outcomes.

## 5. Verification

### Preparation Evidence

- Current source and owner contracts inspected at `60bbe9ac`; no runtime refactor performed during ticket preparation.
- Focused metric probe: Board CoC 108; TicketViewer 388; DocumentsLayout 208; useSelectorData 91; ProjectRouteHandler 43.
- `bun run check:modules`: exit 0 with the counts recorded above; frontend omission verified from source.
- Prior same-session validation at the same baseline: `bun run fe:test` 1,399 pass / zero fail; frontend lint, changed-file type checks and `bun run build:all` pass. Browser/E2E behavior was not recorded.
- Already completed improvements: `555e0c4c` consolidated filter reconciliation; `60bbe9ac` added route-hook import enforcement. Extend rather than duplicate them.

### Implementation Verification

- Before the first production refactor, execute the dependency-cruiser experiment and record the graph, fixture results and enforcement-engine decision; compare the selected dependency checks before and after each slice.
- Run the graph checker and its positive/negative fixtures, including existing backend/package suites, after enforcement changes.
- Run `bun run fe:test`, `bun run lint:frontend`, `bun run validate:ts` and `bun run build:all` for relevant slices; preserve existing assertions.
- Run focused wrapper-managed E2E journeys for board drag/drop and switching, reader/document history, reconnect/deletion and selector preference behavior.
- Run `ts-metrics` across every changed and newly extracted frontend module; record actual before/after ownership and complexity, not only a reduced original-file score.
- Reconcile architecture documentation, import-policy fixtures and exception inventory against the final patch.

### Source Owners

- [Frontend conventions](../../frontend/src/AGENTS.md) and [route architecture](../architecture/frontend-routes-architecture.md).
- [Preference storage architecture](../architecture/preference-storage-architecture.md), [event-system ownership](../architecture/event-system/EVENT_SYSTEM.md) and [authentication/sharing architecture](../architecture/auth-and-sharing-architecture.md).
- MDT-248 reader/source/session contracts; MDT-129 selector preference contracts; MDT-266 module checker and backend boundaries.
