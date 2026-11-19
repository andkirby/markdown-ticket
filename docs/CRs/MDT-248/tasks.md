# Tasks: MDT-248

## TASK-27 — UAT r21 acceptance corrections

Current work is the three reported acceptance issues; TASK-24–TASK-26 below are completed r20 history.

- Creates: SettingsModal/usePinnedDocumentDrag.ts; TicketViewer/useTicketDocumentSelection.test.tsx.
- Modifies: PinnedDocumentsEditor.tsx; settings.css; PinnedDocumentsSettings.test.tsx; useTicketDocumentNavigation.ts; reader-document-navigation.spec.ts; current reader settings/navigator contracts and ticket workflow/trace docs.
- Implement same-path idempotence in the existing selected-path owner, preserving the original pending load and completion callback.
- Implement full-row native drag image, dimmed tentative insertion position and live sibling reorder before drop. Local preview commits only on drop; cancellation restores prior draft. Keep Up/Down and source values. Compact fields use placeholders, accessible names, standard inputs and one grouped list frame.
- GREEN: reader_current_shortcut_is_idempotent, reader_pinned_documents_drag_reorder, TEST-reader-current-selection, TEST-reader-pins-editor, TEST-reader-navigation-customization.
- Verify focused RED→GREEN reproductions, full affected reader browser set, frontend units, frontend/styleguide build, changed TS, scoped lint/CSS/semantic checks and all-stage trace. No backend/config persistence or separate MDT-278 edits.
- [x] Both behavioral regressions and compact production/styleguide presentation verified.

2026-11-18 TASK-27 continuation: native entry admission and midpoint-pixel handling are corrected within the existing drag hook/view. Original owner tests remain unchanged; supplementary editor regressions and repeated real native held/drop/Escape checks pass. The reader+Settings browser set passes 61/61, including existing source/focus/dual-scroll and production styleguide cases. Exact original failures, native event diagnosis, commands, metrics and remaining root review/user visual acceptance are in [drag-fix-result.md](drag-fix-result.md). This is technical implementation evidence for the current task, not a new UAT round or ticket closure; root retains task/ticket finalization.

Root technical completion (2026-11-18): source review accepted, full frontend 1,591/0, all builds/types/lint and dependency scan passed, independent Reader + Settings browser run 61/61 and standard trace validation passed. TASK-27 automated verification is complete; user visual acceptance remains pending and MDT-248 stays In Progress.

## Completed r20 execution

## Current remaining work — UAT r20, approved 2026-11-09

The shipped baseline and historical tasks below remain evidence for r19 and subsequent corrections. TASK-24–TASK-26 are implemented and automatically verified; independent completion review passes with no issues. Human acceptance is pending. Earlier task ownership is supporting context. One editing owner per slice; dependent shared files are changed sequentially.

### TASK-24 — global pin configuration and focused Settings editor

- Own the user config schema/defaults/allowlist/PATCH/read projection, shared effective-value store, dedicated ordered editor and contextual Settings entry. Add paths and optional short labels, Up/Down/Remove, preview, staged defaults, atomic Save and Cancel with failed-save recovery. Reuse current settings shell; exclude duplicate generic-selector rendering.
- Direct artifacts: domain-contracts app-config/config-management; UserConfigStorageAdapter; server/modules/system/router.ts; frontend SettingsModal/PinnedDocumentsSettings, config/readerPinnedDocuments, useBackendConfig and route overlay entry; corresponding config/storage/editor/store/browser tests. PinnedDocumentsEditor is the reusable view; its styleguide adapter never fetches/saves owner config. Integration includes BackendConfigSection exclusion, owner-gated Settings reads, routes/hooks/useReaderSettingsEntry, and exact optional domain SubDocument fields.
- GREEN: reader_pinned_documents_settings, reader_pinned_documents_save_failure, reader_pinned_settings_returns_to_reader; TEST-reader-pins-config, TEST-reader-pins-storage, TEST-reader-pins-projection, TEST-reader-pins-store, TEST-reader-pins-editor, TEST-reader-pins-settings.
- [x] Config/editor/storage/return verification passed; see uat.md.
- Gate: owner enforcement, read-only rendering, absent/invalid/empty defaults, persisted config round trip and reader context preserved. No dependency on MDT-278 or MDT-238.

### TASK-25 — pane-owned shortcuts, label compression and full navigator

- After TASK-24 contract/store is stable, compose shared navigation in both toolbars from existing source trees and callbacks. Implement short labels, readable ellipsis, leading-prefix/tail removal, mandatory current/All documents, one temporary current slot, single-file simplification and repository absence. No new session/history state.
- Evolve the existing tree into a roomy source/pane-scoped navigator with desktop/full-height-sheet presentation, visible selected row and explicit bilateral comparison. Preserve focus/keyboard/outside/Escape rules; maintain the static single-file current-document comparison action.
- Direct artifacts: TicketViewer/ReaderDocumentNavigation.tsx, readerDocumentShortcuts.ts, ReaderPaneToolbar, TicketDocumentPicker and row/navigation helpers, both host pane compositions/CSS, plus focused model/navigator/browser tests. Supporting owners are readerNavigatorContext, useReaderNavigatorLayout, useReaderShortcutLayout, useReferenceTicketDocuments and useTicketDocumentPickerTree; shared Modal owns body-lock leases.
- GREEN: reader_shortcuts_keep_order_on_overflow, reader_navigator_preserves_pane_scope, reader_single_document_has_no_switcher, reader_navigator_adapts_to_available_space, existing picker/toolbar/history scenarios; TEST-reader-shortcuts-unit, TEST-reader-navigator-unit, TEST-reader-navigation-customization.
- [x] Shortcut, source-scope, single-file and constrained-space browser/model gates passed; see uat.md.
- Gate: 340px panes, long/short/custom labels, multiple densities/zoom and short viewports without clipping, wrapping, horizontal rail scrolling or history/scroll loss. Owner key may move to path line; fixed actions stay visible.

### TASK-26 — production styleguide, docs and regression closure

- After both prior GREEN gates, update actual-component styleguide cases, canonical surface specs/mockups and configuration exposure/inspection inventory. Reconcile MDT-267 as absorbed once the replacement is delivered; keep MDT-278 separate. Remove obsolete title-trigger-only examples from current production guidance.
- Direct artifacts: frontend/src/styleguide/readerToolbars.tsx and shared case panes/model; tests/e2e/ticket/reader-document-navigation.spec.ts and selectors; canonical reader/navigation/settings surface docs and configuration exposure/inspection inventory.
- GREEN: toolbar_styleguide_cases plus TEST-reader-navigation-customization, TEST-reader-ux-contract and existing source/history/outline/metadata/frontmatter/promotion regressions. Verify appropriate frontend/server/domain builds, units, browser journeys, changed-file TS, scoped lint/CSS/semantic checks and all canonical stages.
- [x] Production case matrix, user config guide/exposure inventory and retained reader regressions verified. Final read-only completion review and human acceptance remain separate.
- Preserve images as disposable review artifacts outside Git. Record actual command results and remaining human-acceptance gaps in the current brief. Do not infer r20 completion from the older r19 results.

### TASK-26 source-isolation correction from browser evidence

- Retained project-history replay passes its visual assertions but emits wrong project/key reads during A/B/A transitions. Extend the existing browser journey with an explicit zero-mixed-request assertion; do not hide or relax the original history expectations.
- Modify `TicketViewer/index.tsx` to qualify incoming metadata against the route ticket key before the full-detail owner consumes it. Modify `useTicketRealtime.ts` to qualify the rendered snapshot and cached-content merge by project plus ticket source. Preserve the existing request-version guards and deletion semantics. Keep the independent reference body mounted during same-project main loading; key it across project changes. Strengthen the promotion fixture to establish a real 120px reading position before checking restoration. Modify ticket-viewer.css and ticket-side-pane.css so native scroll anchoring does not override saved offsets on width reflow. Establish keyboard focus before the 160px fixture position; retain the exact post-activation assertion.
- Create `useTicketRealtime.test.ts` for render-time ownership and equal-key cross-project cached-content isolation. This corrects existing C3/BR-1.19 behavior; it adds no navigation authority or route semantics.
- Completion review PV-1: remove the early loading guard's reference unmount. Gate the unqualified main body instead. A delayed same-project ticket request must retain the exact reference scroll DOM node, expanded Frontmatter and keyboard focus, both while pending and after resolution. This is C2 regression closure within the same owner.
- GREEN: `TEST-reader-main-source-snapshot`, `project_switch_restores_own_reference_history`; rerun the unchanged source/history/promotion browser set and frontend gates.

### R20 final verification commands

- `bun run build:all` then `bun run fe:test` (do not overlap a cleaning build with tests that import built packages).
- `bun run --cwd domain-contracts jest --runInBand --testPathPattern='reader-pins|app-config|config-management'`.
- `bun run --cwd server jest --runInBand --testPathPattern='selector.test|StorageAdapters.test|config-api.test'`; run owner policy in its own process with `--testPathPattern=config-owner-only`. Preserve the unexpected mixed-invocation 501 as a diagnostic; isolated requests retain the same credentials/assertions. The selector fixture explicitly closes HTTP connections across its ephemeral listeners.
- Standard E2E wrapper over reader-document-navigation.spec.ts and side-doc-pane.spec.ts, zero retries/skips; include the production editor case. Use per-run isolated ports/config. CSS magnification is distinct from OS/browser zoom.
- Changed-file TS, each package's scoped lint config, touched CSS parsing, whitespace and all canonical trace stages. Deterministic evidence must bind the final sources and trace snapshot; historical captures cannot substitute for a passing current gate.

## Historical execution closure — UAT r19 and 2026-11-02 review

TASK-1–TASK-20 are implemented. Current verification and its limits are recorded in [uat.md](uat.md). Historical task sections below retain round ownership and GREEN gates; they are not outstanding work. The closure adds pending-navigation/history lifetime regressions and extracts picker/outline keyboard helpers and production styleguide case rendering/data, plus clipping-surface measurement helpers, to keep new modules outside the metrics red zone. Canonical TASK-20 owns these closure corrections and TEST-main-history-unit.

Historical r19 used a collision-aware popover. R20 replaces it with the shared reader-centred navigator/sheet and absorbs MDT-267. Dedicated wide-table inspection remains MDT-268.

| Task | Scope | Direct GREEN gate |
| --- | --- | --- |
| TASK-11 | Project-qualified live/reference/cache state; DROP old snapshots; new project-keyed store with 50-entry cap and oldest eviction | project_switch_restores_own_reference_history, legacy_history_is_ignored_and_capped, TEST-reader-project-isolation, TEST-side-doc-pane-sessions |
| TASK-12a | Navigation truth: searchable owner-scoped picker, Open beside, main Back/Forward, Copy path | ticket_document_picker_opens_beside, main_history_restores_ticket_document, TEST-reader-navigation-truth |
| TASK-12b | Chrome: compact shared header, source labels, device details disclosure, fullscreen/Restore | compact_headers_preserve_document_identity, ticket_details_preference_survives_navigation, reader_fullscreen_restores_layout, TEST-reader-navigation-header |
| TASK-13 | Source-safe promotion, dedicated repository reader route and direct-entry/Back/Close behavior; final visual-doc and baseline regression | close_main_promotes_ticket_document, close_main_promotes_repository_document, repository_reader_route_entry_and_exit, TEST-reader-promotion, TEST-reader-ux-contract |

### Locked implementation contracts

- TASK-11: ignore every legacy project+ticket snapshot, even if valid. No migration; initialize new-format reference state empty on first r12 use. Enforce 50 entries per project and adjust index/prune evicted metadata. Cover A/B/A, equal filenames, reopen and stale responses.
- TASK-12a: main history is per viewer-open and clears on close; only reference sessions persist. Fresh direct reader entry has one main location and disabled main Back. One navigation authority handles picker, links, browser history and promotion. Copy resolves the actual displayed source on both panes.
- TASK-12b starts only after navigation truth is GREEN; it binds to the existing controller rather than recreating history in chrome. Preserve source-based paths, key-template priority, Trace/Epic ownership, keyboard/touch and compact-pane access.
- TASK-13 route is locked: push /prj/{sourceProject}/read?doc={encodedProjectRelativePath}. In-session Back restores the ticket URL/scroll; direct/reload opens single document mode with no active reference; Close replaces with the source /documents?file= URL. Existing Documents links keep opening the workspace. Full rationale and failure behavior are in architecture.md.
- Route constants/builders belong to frontend/src/routes.ts; App.tsx stays declarative; ProjectRouteHandler/reader lifecycle owns state. Use existing path/auth/project services, not copied rules.
- TASK-13 visual-doc gate: surface specs/Wireloom govern implementation. Review images are optional local-only pre-development aids, excluded from Git; retain warnings while used and delete them after implementation and UAT are complete.
- Shared runtime files have one editing owner per sub-slice. TASK-1–TASK-10 remain baseline regression owners, not a replay of original implementation.

## Historical baseline task plan

The following plan records original task ownership. r12 changes above supersede old role exclusivity, bare-path sessions, tabs, floating history and width/position assumptions.


**Source**: canonical architecture/tests/bdd state + `tasks.trace.md` for trace cross-checking

### Scope Boundaries

- Delivery seam: `SmartLink` decides pane-vs-router delivery at click time only; classification, normalization, and flagging are untouched.
- Pane: `TicketViewer/TicketSidePane.tsx` + `useSidePane.ts` own the session; nothing else holds pane truth.
- Modal: one additive `split` size tier; all other modal consumers unaffected.
- E2E contract: `sidePaneSelectors` + `tests/e2e/ticket/side-doc-pane.spec.ts` (already RED).
- Must not touch: `docs/CRs/MDT-249*` (user's parallel work), `DocumentsView/` internals (hand-off target only), `server/**` (no endpoint changes), `domain-contracts/**` (pre-existing lint debt stays).

### Ownership Guardrails

| Critical Behavior | Owner Module | Merge/Refactor Task if Overlap |
|-------------------|--------------|-------------------------------|
| Document-link delivery decision | `SmartLink/index.tsx` + `documentDelivery.ts` | N/A (no other surface may deliver) |
| Pane session truth (hist/hi/scrolls/visible) | `TicketViewer/useSidePane.ts` | N/A |
| Pane chrome + fetch + render | `TicketViewer/TicketSidePane.tsx` | N/A |
| Split modal geometry + scroll transfer | `TicketViewer/index.tsx` + css | N/A |
| Document content endpoint usage | existing `/api/documents/content` | import-only; no second fetch path |

### Constraint Coverage

| Constraint ID | Tasks |
|---------------|-------|
| C1 (split geometry) | Task 3, Task 4 |
| C2 (no-jump / scroll preservation) | Task 4, Task 5 |
| C3 (keyboard + Esc chain) | Task 6 |
| C4 (prose parity) | Task 3, Task 10 |
| C5 (landmark + announcements) | Task 3, Task 6 |
| C6 (delivery isolation) | Task 1, Task 10 |
| C7 (missing links inert) | Task 1, Task 10 |
| Edge-1..6 | Tasks 3, 5, 6, 9, 10 (unit closure) |

### Milestones

| Milestone | BDD Scenarios (BR) | Tasks | Checkpoint | Observable Proof |
|-----------|--------------------|-------|------------|------------------|
| M0 | — | skipped | Runner proven by RED E2E run (9/9 failed at pane selector, not at harness) | `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts` |
| M1: open beside | BR-1.1, BR-1.2 | Task 1–4 | `doc_link_opens_pane_beside_ticket`, `pane_follow_link_stays_in_pane` GREEN | same E2E command, `--grep "BR-1.1|BR-1.2"` |
| M2: history + session states | BR-1.3, BR-1.4, BR-1.5, BR-1.6, BR-1.10 | Task 5–6 | 3 scenario tests GREEN | `--grep "BR-1.3|BR-1.4|BR-1.6|BR-1.10"` |
| M3: survival + hand-off | BR-1.7, BR-1.8 | Task 7–8 | 2 scenario tests GREEN | `--grep "BR-1.7|BR-1.8"` |
| M4: responsive + closure | BR-1.9 + all C/Edge | Task 9–10 | full suite GREEN; unit suite GREEN; regression suites GREEN | commands below |

### Tasks

#### Task 1: Document delivery context seam + SmartLink interception (M1)

**Skills**: mdt-frontend
**Structure**: `frontend/src/components/SmartLink/documentDelivery.ts` (new)
**Scope**: context + hook; SmartLink DOCUMENT case calls the handler with `normalizedLink.filePath` when a provider exists and the link is not flagged; otherwise today's router navigation.
**Boundary**: no changes to classification, normalization, missing-flagging, or any other link type.
**Creates**: `documentDelivery.ts`
**Modifies**: `SmartLink/index.tsx`
**Deletes**: None
**Must Not Touch**: `linkProcessor.ts`, `linkNormalization.ts`, `documentExistenceCache.ts`
**Anti-duplication**: import the context from `documentDelivery.ts` — do NOT re-create a context elsewhere.
**Duplication Guard**: delivery decision exists only in SmartLink's DOCUMENT case (checked: no other delivery path).
**Re-plan Trigger**: if `normalizedLink.filePath` proves absent for resolvable document links, stop — the seam's payload must come from the normalizer, not ad-hoc href parsing.
**Verify**: `bun test --isolate ./frontend/src/components/TicketViewer/TicketSidePane.test.tsx -t "documentDelivery"`
**Done when**: unit delivery tests GREEN; SmartLink behavior without provider byte-identical.

#### Task 2: useSidePane session state machine (M1)

**Skills**: mdt-frontend
**Structure**: `frontend/src/components/TicketViewer/useSidePane.ts` (new)
**Scope**: hist/hi/scrolls/visible state; openDocument (reveal + push + dedupe + truncate), back/fwd (scroll capture/restore), hide/reveal, discard, captureScroll.
**Boundary**: no rendering, no fetching, no Esc wiring (TicketViewer owns gating).
**Creates**: `useSidePane.ts`
**Modifies**: None
**Deletes**: None
**Must Not Touch**: `useTicketDocumentNavigation.ts` (subdoc navigation is a different domain)
**Anti-duplication**: single session owner — do not mirror pane state in TicketViewer locals.
**Duplication Guard**: history semantics match the interactions.md browser-tab model; no parallel history array in the component.
**Re-plan Trigger**: if scroll capture needs DOM measurement beyond a number (virtualized content), stop and re-architect.
**Verify**: `bun test --isolate ./frontend/src/components/TicketViewer/TicketSidePane.test.tsx -t "useSidePane"`
**Done when**: state-machine unit tests GREEN.

#### Task 3: Modal split tier + TicketSidePane component + pill + css (M1)

**Skills**: mdt-frontend
**Structure**: `frontend/src/components/TicketViewer/TicketSidePane.tsx`, `ticket-side-pane.css` (new); `ui/Modal.tsx`, `ui/modal.css` (edit)
**Scope**: pane chrome (header/back/forward/hand-off/close/overlay-return), document fetch (injectable for tests) + error retention, MarkdownContent render with `prose--document` + density, HtmlSandboxViewer for HTML, `SidePanePill`, `split` size tier + width transition, semantic classes only (contracted-file hook).
**Boundary**: layout columns live in ticket-viewer css (Task 4); this task owns pane-internal styles + the modal tier.
**Creates**: `TicketSidePane.tsx`, `ticket-side-pane.css`
**Modifies**: `ui/Modal.tsx`, `ui/modal.css`
**Deletes**: None
**Must Not Touch**: other modal consumers' classes; `MODALS.md` (docs sync is Task 10)
**Anti-duplication**: import delivery context from `documentDelivery.ts`; reuse `authFetch` + the documents endpoint — do NOT fork the fetch path.
**Duplication Guard**: no second prose variant; use `prose--document`.
**Re-plan Trigger**: if `prose--document` styling diverges from the ticket column's density behavior, stop — parity is a constraint (C4).
**Verify**: `bun test --isolate ./frontend/src/components/TicketViewer/TicketSidePane.test.tsx -t "TicketSidePane|SidePanePill"`
**Done when**: pane chrome unit tests GREEN (landmark, path, prose class, disabled bounds, error retention).

#### Task 4: Integrate into TicketViewer with scroll transfer (M1 — checkpoint)

**Skills**: mdt-frontend, playwright-cli
**Structure**: `frontend/src/components/TicketViewer/index.tsx`, `ticket-viewer.css`
**Scope**: provide delivery context; mount pane + pill; `size={paneVisible ? 'split' : 'xl'}`; `closeOnEscape` gating; split body variant with two internal scroll regions; overlay→column scrollTop transfer both directions (C2); focus moves to pane header on open.
**Boundary**: subdoc tabs, TOC, trace graph untouched; ToC must not overlap the pane (verify positioning).
**Creates**: None
**Modifies**: `index.tsx`, `ticket-viewer.css`
**Deletes**: None
**Must Not Touch**: `TraceGraphShell`, `useTicketDocument*` hooks
**Anti-duplication**: pane state via `useSidePane` only.
**Duplication Guard**: no second Escape handler outside the Modal+pane pair.
**Re-plan Trigger**: if the scroll transfer cannot preserve position exactly across the container identity switch, stop — that is architecture decision 1 being invalidated.
**Makes GREEN (Behavior)**: `doc_link_opens_pane_beside_ticket`, `pane_follow_link_stays_in_pane` → `tests/e2e/ticket/side-doc-pane.spec.ts`
**Verify**: `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts --grep "BR-1.1|BR-1.2"`
**Observe**: E2E output shows the two M1 tests passing; all other pane tests still RED (expected).

#### Task 5: History back/forward with scroll restore (M2)

**Skills**: mdt-frontend
**Scope**: wire back/forward controls to the hook; apply per-entry scroll on path change; disabled states with `cursor-not-allowed`.
**Boundary**: no history UI beyond the two controls (no trail, no dropdowns — rejected alternatives).
**Creates**: None — **Modifies**: `TicketSidePane.tsx`, `useSidePane.ts` (if capture timing needs it) — **Deletes**: None
**Must Not Touch**: subdoc tab history
**Anti-duplication**: single scroll map in the hook.
**Duplication Guard**: scroll restore happens in exactly one effect (pane body), not per control.
**Re-plan Trigger**: rapid-click history corruption (Edge-3) if observed — revisit commit semantics.
**Makes GREEN (Behavior)**: `pane_back_forward_restores_scroll` → e2e spec
**Verify**: `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts --grep "BR-1.3"`

#### Task 6: Esc chain, hide/reveal pill, discard (M2 — checkpoint)

**Skills**: mdt-frontend
**Scope**: pane-visible Escape listener → hide; `closeOnEscape={!trace && !paneVisible}`; pill render conditions + reveal; × discard; focus returns (pill on hide); open/hide/discard live-region announcements.
**Boundary**: trace shell Esc behavior untouched.
**Creates**: None — **Modifies**: `TicketViewer/index.tsx`, `TicketSidePane.tsx`, `ticket-side-pane.css` — **Deletes**: None
**Must Not Touch**: `Modal.tsx` escape implementation
**Anti-duplication**: exactly one pane-Escape listener.
**Duplication Guard**: pill visibility = `hasSession && !paneVisible` — no mirrored boolean.
**Re-plan Trigger**: if Modal's escape effect races the pane listener (ordering), stop and consolidate gating.
**Makes GREEN (Behavior)**: `escape_hides_pane_pill_reveals`, `pane_close_discards_session`, `escape_with_pane_hidden_closes_modal` → e2e spec
**Verify**: `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts --grep "BR-1.4|BR-1.6|BR-1.10"`

#### Task 7: Session survives ticket-column swaps (M3)

**Skills**: mdt-frontend
**Scope**: verify/fix that ticket-link swaps (route param change) keep the viewer mounted with pane state; no state reset on ticket prop change.
**Boundary**: no changes to ticket-link navigation itself (`?view=` carry untouched).
**Creates**: None — **Modifies**: `index.tsx` only if a reset path exists — **Deletes**: None
**Must Not Touch**: `viewModeDerivation.ts`
**Anti-duplication**: none expected.
**Duplication Guard**: none expected (verification-heavy task).
**Re-plan Trigger**: if the viewer remounts on ticket change (keyed remount), the session owner must move up — architecture decision 2 territory.
**Makes GREEN (Behavior)**: `ticket_link_swaps_column_pane_survives` → e2e spec
**Verify**: `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts --grep "BR-1.7"`

#### Task 8: Open-in-Documents hand-off (M3)

**Skills**: mdt-frontend
**Scope**: pane header control navigates to the current document's Documents URL (from the normalizer's webHref shape); closes the modal.
**Boundary**: Documents view arrival behavior untouched.
**Creates**: None — **Modifies**: `TicketSidePane.tsx` — **Deletes**: None
**Must Not Touch**: `documents-view-navigation.spec.md` contracts
**Anti-duplication**: reuse the link's normalized web route; do not hand-build the URL twice.
**Duplication Guard**: single URL builder path.
**Re-plan Trigger**: none likely.
**Makes GREEN (Behavior)**: `handoff_opens_documents_view` → e2e spec
**Verify**: `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts --grep "BR-1.8"`

#### Task 9: Responsive presentation (M4; original baseline below superseded by r17 TASK-18)

**Skills**: mdt-frontend, playwright-cli
**Scope**: `<1100px` media query: pane absolute overlay inside modal body; `‹ Ticket` return control (hidden ≥1100px); live crossing without session loss.
**Boundary**: no JS breakpoint listener unless CSS proves insufficient.
**Creates**: None — **Modifies**: `ticket-side-pane.css`, `TicketSidePane.tsx` — **Deletes**: None
**Must Not Touch**: app-level responsive rules
**Anti-duplication**: one breakpoint constant (CSS comment-linked to spec).
**Duplication Guard**: overlay vs split share the same pane DOM — no second overlay component.
**Re-plan Trigger**: if resize crossing loses scroll/session, revisit layout anchoring.
**Makes GREEN (Behavior)**: `narrow_viewport_pane_overlays` → e2e spec
**Verify**: `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts --grep "BR-1.9"`

#### Task 10: Full green + regression + docs sync (M4 — final)

**Skills**: playwright-cli
**Scope**: full unit suite GREEN; full pane E2E GREEN; regression: existing doc-link specs (`smartlink-doc-refs`, `inline-code-doc-links`), subdoc specs, `detail.spec.ts`; `MODALS.md` gains the split layout mode; `ticket-side-doc.spec.md`/`interactions.md` final sync check; `ticket-viewer.spec.md` verification anchors refreshed.
**Boundary**: no behavior changes while syncing docs — drift found means a fix task, not a doc patch over drift.
**Creates**: None — **Modifies**: `frontend/src/MODALS.md`, durable docs (sync only) — **Deletes**: None
**Must Not Touch**: `docs/CRs/MDT-249*`
**Anti-duplication**: docs state contracts once and cross-reference.
**Duplication Guard**: MODALS.md split mode must not restate the pane spec — it owns the modal pattern only.
**Re-plan Trigger**: any regression failure in the two doc-link spec families that can't be attributed to intended delivery change.
**Verify**:

```bash
bun test --isolate ./frontend/src/components/TicketViewer/TicketSidePane.test.tsx
bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts
bun run test:e2e -- tests/e2e/ticket/smartlink-doc-refs.spec.ts tests/e2e/ticket/inline-code-doc-links.spec.ts
bun run validate:ts && bun run lint
```

**Observe**: `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts` → 9/9 passed.

### Post-Implementation

- [x] No duplication (grep check — single delivery seam, single session owner, single prose variant)
- [x] Scope boundaries respected (MDT-249 untouched; server/shared/domain untouched)
- [x] Actual create/modify/delete paths match task mutation intent
- [x] All unit tests GREEN (13/13 pane suite; 1169/1169 full frontend)
- [x] All BDD scenarios GREEN (9/9 side-doc-pane E2E)
- [x] Milestone observable proofs pass with real execution
- [x] Fallback/absence paths match requirements (delivery without provider; flagged links)

Post-verify notes (2026-09-23): fixture links in the E2E spec initially resolved one
directory too deep (`../../docs/x.md` from a subdoc doubles `docs/`); corrected to
`../../x.md`. The BR-1.6 test caught a real overlap bug — the modal-level close ×
stacked over the pane × in split mode; fixed with `.modal__close--split` scoping
the close to the ticket column (spec rule: modal chrome never overlays the pane).

### Post-Verify Fixes (recorded by `mdt:implement`)

- None yet.

## Historical UAT r13 slice — TASK-14

Implement explicit same-project ticket-reference Open beside through the existing delivery seam; resolve actual Main/subdocument files with stale/error protection; make right root-ticket ownership and its document picker work. Repair shared dropdown search/ancestry, pane markers, keyboard operation and dismissal.

Owns SmartLink ticket-reference affordance/delivery, TicketViewer open intent, TicketSidePane owner selection, shared ticket path helpers, TicketDocumentPicker/tree helpers and their existing CSS/test owners. Direct GREEN targets: ticket_reference_opens_beside, document_picker_search_and_keyboard, TEST-reader-reference-entry. TASK-12a/TASK-13 remain supporting regression context; do not replay unrelated completed work. Preserve other worktree changes.

TASK-14 focused implementation/checks are complete: 31 regression E2E checks, 3 final entry checks (overlapping), 49 unit/component tests, build/lint/trace gates pass. User acceptance remains pending. R13 also repairs promotion-history transitional commits and legacy URL-to-picker row identity found by regressions. See uat.md for exact scope and evidence; no broad r12 completion or ticket closure is claimed.

TASK-14 follow-up: source-owned reference fetching must use existing CR root/subdocument APIs for ticket files outside documentPaths. Add ticket_reference_outside_document_paths to the direct GREEN gate; keep repository path policy unchanged. Correct split glyph dimensions, single search focus treatment, flat pane markers and full-row selection.

## Historical UAT r14 slice — TASK-15

One owner implements the symmetric toolbar and live styleguide case matrix. Refine BR-1.15; add BR-1.22. Own ReaderPaneToolbar/CSS, CopyPathButton toolbar variant, picker bilateral action/path labels, main delivery intent, corresponding source files/CSS, styling/token/primitive owner docs, shared surface spec and styleguide fixture entry. Preserve all r12/r13 navigation, configured-path dispatch, history and promotion behavior.

Direct GREEN targets: pane_toolbar_identity_and_actions, reference_picker_opens_in_main, toolbar_styleguide_cases and TEST-reader-toolbar. Supporting gates: configured-path reference reading, compact identity/copy, picker beside, main history and promotion; component tests; TypeScript; production/styleguide build; scoped lint; canonical trace stage validation. Human acceptance remains pending; no commit or push implied.

TASK-15 implementation and focused verification complete: 31 Chromium reader journeys, 57 unit/component tests, production/styleguide build, TypeScript, scoped lint, semantic/whitespace and all-stage trace validation pass. Existing Main-open metadata absence now resolves through the same authoritative ticket entry seam. Human acceptance remains pending; no ticket closure, commit or push.

## Historical UAT r15 slice — TASK-16

Implement approved ticket-reference chip correction: zero flow space, line-sized ghost chip with minimum 24px invisible target, safe line-end overlay, pane-aware inline/context glyphs and actual opposite-pane ticket delivery. Update the existing production styleguide matrix and verification. One editing owner. Preserve surrounding reader work and keep sample vocabulary ABC/JRP/Acme Balloon. No commit or push.

Own TicketReferenceLink, useReferenceChipPlacement, SmartLink CSS/context/wiring, main reference-scoped provider and existing resolver invalidation, styleguide fixture/entry/CSS, related design/spec/trace and tests. Direct GREEN: ticket_reference_chip_preserves_flow, reference_ticket_link_opens_in_main, TEST-reader-reference-chip. Supporting gates: reader journeys, configured-path reads, reference/main histories, focused component/unit tests, production/styleguide build, TypeScript, scoped lint, semantic/whitespace, trace validation. Mobile sheet/Use as main, ToC containment and table-navigation enhancements remain separate outstanding work; this slice does not close them.

TASK-16 regression correction also owns useTicketDocumentRealtime and its focused owner-transition/removal tests: skip predecessor-path deletion reconciliation only when the project-qualified owner changes. Keep true same-owner removals and SSE behavior intact. TEST-reader-reference-lifecycle is an additional direct GREEN target; rerun main-history/reference journeys plus the full reader spec.

TASK-16 focused implementation/verification complete: final reader Chromium 33/33 (1.0m), focused unit/component 72/72, production/styleguide build, frontend TypeScript, scoped lint/semantic/whitespace and all trace stages pass. Zero-flow geometry, mirrored inline/context delivery, touch reachability and owner-safe Back are covered. No commit/push. Human acceptance and the separately listed reader gaps remain open.

## Historical UAT r16 slice — TASK-17

Standardize file metadata above content on main/reference/Documents view through DocumentMetadata; label all timestamp tooltips Updated at / Created at. Retain file dates in reference fetch results, project-index metadata for repository files and exact source ownership; no parent-ticket fallback or per-document metadata endpoint. Update executable styleguide and owner docs.

Own shared metadata/timestamp components/CSS, existing main/reference/Documents composition, reference adapter, document index/repository timestamp hook, associated tests/specs. Direct GREEN: document_metadata_follows_displayed_source, TEST-reader-document-metadata. Preserve all previous reader behavior. No commit/push; mobile/ToC/table navigation gaps and human acceptance remain open.

TASK-17 implementation/focused verification complete: reader Chromium 34/34 (1.2m), unit/component 99/99, build/TS/scoped lint/semantic/whitespace and all-stage trace validation pass. Unknown-date omission and identical-path/date cross-project reset are covered by TEST-document-source-identity. No commit/push; human acceptance and prior reader gaps remain open.

## Historical UAT r17 slice — TASK-18

One owner repairs compact comparison access and complete-reader viewport bounds. Own useReaderPaneLayout, ReaderPaneSwitch/CSS, splitLayout, main/reference composition/CSS, main TableOfContents scoping/CSS, production styleguide matrix, selector/test updates and design/spec/trace sync. Preserve sources/history/scroll across switches/resize/fullscreen, keep global Close reachable, and reuse promotion for Use reference as main. Main uses a stable internal scroll container in every mode; ToC Top targets only main.

Direct GREEN: narrow_viewport_pane_overlays, compact_reader_switch_preserves_both_documents, reader_height_stays_within_viewport, TEST-reader-responsive-layout. Supporting: full reader Chromium, focused units, build/TS/scoped lint/semantic/whitespace and canonical validation. Mobile picker sheet, dedicated table-navigation enhancements and human acceptance remain open. No commit/push or server restart.

TASK-18 implementation/focused verification complete: Chromium 53 passed, 1 existing skip (36/36 reader journeys plus 17/18 subdocument-navigation checks, 1.2m); 99/99 units (272 assertions), build/TS/scoped lint/semantic/whitespace and all-stage trace validation pass. Complete-card and compact-state screenshots inspected. Portal/body lifecycle and cached-content history restore regressions are corrected. No commit/push; human acceptance remains pending. Mobile picker sheet and dedicated table-navigation enhancements remain separate open work.

## Historical UAT r18 slice — TASK-19

One owner applies the approved labelled, high-contrast floating Open beside button in both pane directions. Own TicketReferenceLink, useReferenceChipPlacement, SmartLink CSS, production styleguide note/cases, existing E2E and owner design/spec/trace updates. Preserve native link/context menu, path policy, directional delivery and main/reference history/scroll. Direct GREEN: ticket_reference_chip_preserves_flow, ticket_reference_action_is_discoverable, reference_ticket_link_opens_in_main and TEST-reader-reference-chip. Supporting: complete reader Chromium, existing focused units, build/TS/scoped lint/semantic/whitespace and canonical validation. No commit/push or server restart; human acceptance, mobile picker sheet and dedicated table navigation remain pending.

TASK-19 implementation/focused verification complete: final reader Chromium 37/37 (1.0m, retries enabled but none used), focused units 99/99 (272 assertions), production/styleguide build, frontend TypeScript, scoped lint/semantic/whitespace and all-stage trace validation pass. Production light/dark screenshots inspected for both directions. Actual inset positioning fixes the scrollable-overflow union caused by negative transforms; pointer-step, Tab, touch, contrast and clipping checks pass. Earlier full attempt's picker timeout coincided with startup styleguide page reload; the complete fresh run is green. No commit/push or human acceptance; earlier separate gaps remain pending.

## Historical UAT r19 slice — TASK-20

One editing owner implements ReaderDocumentOutline/useDocumentOutline/CSS, composes the same icon-only control in both ReaderPaneToolbars and production cases, removes the reader's floating main ToC, and checks generic repository/ticket opposite-pane SmartLinks through ReferenceLink. Own the affected main/reference composition, source-scoped DOM observation, timing-safe outline scroll, cross-mode history restore, styleguide/spec/selector/test updates and current trace sync.

Direct GREEN: reader_outline_is_pane_scoped, repository_smart_link_opens_in_main, TEST-reader-document-outline. Supporting: existing mirrored ticket actions/context menus, full reader/subdocument-navigation journeys, focused units, build/TS/scoped lint/semantic/whitespace and all canonical stages. Preserve unrelated dirty work. No commit/push or server restart; human acceptance, mobile picker sheet and dedicated table-navigation enhancements remain pending.

TASK-20 implementation/focused verification complete: final combined Chromium 56 passed, 1 existing skip (39/39 reader and 17/18 subdocument-navigation; 1.2m, no retries used), 103/103 focused unit/component checks (284 assertions), production/styleguide build, frontend TypeScript, scoped lint/semantic/whitespace and all-stage trace validation pass. Both-bottom-rows and compact reference-outline screenshots inspected. Shared icon-only Contents, DOM/source/live heading scope, conditional popup and bilateral ticket/repository actions are implemented. No commit/push or human acceptance; earlier separate gaps remain pending.

## Post-closure correction — TASK-21

Own useReferenceFragmentNavigation, reference scroll-root composition, the source-local heading/fragment regression and owner contracts. GREEN gates: reference_heading_anchors_stay_in_own_pane and TEST-reader-reference-fragments. Preserve main permalink behavior, source/visit history and unrelated shared-scrollbar work. Requirement refinement: BR-1.24; supporting constraints C2/C8.

TASK-21 complete: original URL-pollution reproduction is green; full reader/SmartLink-anchor Chromium 41/41 without retries, focused units 67/67, build/TS/lint/semantic/metrics and all canonical stages passed. Exact evidence is in uat.md.

## Post-closure correction — TASK-22

Separate source-pane ticket following from explicit opposite-pane comparison. Own DocumentDelivery/SmartLink, reference host wiring, shared ticket resolver/error wording, production styleguide cases and regression/spec/trace sync. GREEN: reference_ticket_following_stays_in_reference, ticket_file_ref_routes_to_ticket_view, ticket_link_swaps_column_pane_survives, reference_ticket_link_opens_in_main, TEST-reader-ticket-following and TEST-reader-ticket-following-unit. BR-1.7/BR-1.12/BR-1.21 refine the earlier either-pane-to-main decision.

TASK-22 implemented: ordinary root/nested right-pane following preserves main URL/document/scroll, own Back/Forward works, explicit comparison still opens opposite. Browser reader/subdoc/document-link regressions: 60 passed, 1 existing skip without retries; focused units 51/51; build/TS/lint/semantic passed. Current evidence is in uat.md. Unrelated MDT-206 work stays untouched.

## Post-closure correction — TASK-23

Repair main ticket subdocument frontmatter and reuse one raw metadata disclosure across main/reference/Documents, including promoted repository mode. Own DocumentFrontmatter, the extractor integration, existing consumers, owner contracts and regressions. GREEN: ticket_subdocument_frontmatter_stays_out_of_prose, TEST-reader-frontmatter, TEST-document-frontmatter-unit and existing TEST-side-doc-pane-unit. No edits to the reported MDT-179 draft or its separate search/cache work.

TASK-23 complete: 45/45 Chromium reader/Documents checks without retries; 53/53 focused units; build/TS/scoped lint/semantic/new-component metrics passed; all canonical stages validate with zero issues. UAT records the original failure and verified screenshot.

## TASK-28 — UAT r22 reader navigation density

One sequential editing owner. Refines BR-1.13/BR-1.15/BR-1.28 and adds BR-1.30. Preserve all earlier source/history, permissions, picker/settings, fullscreen, scroll, current-file idempotence and native drag contracts. No Settings shell redesign.

Creates: useReaderRecentDocuments.ts, compactPickerRows.ts in frontend/src/components/TicketViewer/; tests/e2e/ticket/reader-navigation-r22.spec.ts.
Modifies: existing ReaderDocumentNavigation/readerDocumentShortcuts; picker row/model/tree/navigation; ReaderPaneToolbar/CSS and ReaderMainToolbar/ReaderMainContent/index; DocumentMetadata/relative-timestamp.css; CopyPathButton/CSS; production ReaderToolbarCasePane; existing reader E2E/selectors only for the approved presentation; workflow and affected surface specs/mockups; CONFIG_USER_SPECIFICATION.md to correct current Settings location; PRIMITIVES.md for the metadata option. Designs: add r22 reader cases in designs/mdt-current-project-scopes.fig without changing existing project pages. Deletes: none.

GREEN: reader_recent_tabs_supplement_pins, reader_navigator_document_families, reader_single_pane_metadata_row, reader_reference_recents_survive_hide, TEST-reader-r22-navigation.
Verify: `bun run test:e2e -- tests/e2e/ticket/reader-navigation-r22.spec.ts --workers=1 --retries=0`; `bun run validate:ts`; `bun run build`; `bunx eslint <owned frontend files>`. Final preservation: `bun run test:e2e -- tests/e2e/ticket/reader-navigation-r22.spec.ts tests/e2e/ticket/reader-document-navigation.spec.ts tests/e2e/ticket/side-doc-pane.spec.ts tests/e2e/ticket/subdoc-navigation.spec.ts --workers=1 --retries=0`. Existing documented skip in subdoc suite is excluded by its concrete test title rather than expanding approval.
Observe: inspect screenshots of saved pins and final single/split/narrow layouts; verify path/date alignment, primary/trace identity, visible bulk controls and stable pin order. Re-plan if canonical source ownership, Settings persistence or source lifetimes must change.

- [x] R22 acceptance and reader preservation checks pass; the final terminal plan binds the frozen candidate.
- [x] Pencil, production styleguide and surface contracts match.
- [ ] User visual acceptance; the ticket remains In Progress.

Technical task closure additionally requires the frozen terminal MDT evidence and its validated independent completion review; the task tracker is updated only after both pass.

R22 bounded verification repair: TASK-28 also owns tests/e2e/ticket/subdoc-navigation.spec.ts to align legacy trigger-title/Main-only/singleton/SSE assertions with r20/r22. Keep the existing traversal skip explicit in the command exclusion.

R22 documentation closure also updates ux-design.md so its current summary and source-path rule agree with the shared surfaces. CopyPathButton uses static class mappings to preserve build-time CSS discovery for every variant.

R22-PV-1 correction: TASK-28 owns TicketSidePane as the stable reference recent-list host, plus the main/styleguide host wiring, the shared selected-file helper and a presentation-only ReaderDocumentNavigation recentPaths prop. Add reader_reference_recents_survive_hide to its direct GREEN targets. No visibility or history storage policy is changed.


## UAT r23 — grouped pinned document families

Current behavioral and ownership contract is in requirements.md / architecture.md; this slice preserves prior reader and pin-setting behavior.

### TASK-29 — UAT r23 grouped pins and source-path confirmation

One sequential owner. Creates domain-contracts/src/app-config/readerPinnedPath.ts; frontend/src/components/TicketViewer/readerPinMatches.ts, ReaderShortcutButton.tsx, useReaderPinCollection.ts; tests/e2e/ticket/reader-family-pins.spec.ts. Modifies existing pin schema/export/contract tests, shortcut matching/layout rendering, TicketDocumentPicker, compactPickerRows, pin-editor help/preview, production reader cases/styles, selectors if needed, current workflow/surface/config docs. Deletes none. Do not modify unrelated board scopes, ideas, STYLING or MDT-280.

Direct GREEN: reader_family_pin_menu, reader_family_pin_edges, reader_main_path_metadata, reader_family_pin_settings, TEST-reader-r23-navigation, TEST-reader-r23-contract. Verify exact RED before runtime edits; then owning browser + contract checks, existing reader/r22 preservation, builds, changed TypeScript, scoped lint, dependency/semantic/metrics and trace validation. Freeze terminal evidence and obtain independent read-only completion review. Update local Pencil after specs. Human visual acceptance remains pending; ticket stays In Progress.

TASK-29 bounded verification also modifies tests/e2e/ticket/subdoc-navigation.spec.ts: wait for its unchanged ordered-row expectation to become observable. No test skip or timeout expansion. Seven owning browser journeys cover four r23 scenario IDs.


## UAT r24 — anchored family dropdowns

A family tab opens a compact, non-modal dropdown anchored directly beneath that tab, using the existing Radix Popover interaction pattern. No backdrop, centred navigator shell, page-wide blocking, close button or footer. Show the family label and readable-file count, every matching document immediately in canonical source order, the current checkmark and a separate opposite-pane arrow on each row. Remove the redundant outer family folder; retain nested paths and disambiguate duplicate filenames visibly. Exact matching, grouping membership, pin order and saved settings are unchanged.

Small families (up to eight files) need no search field. Larger families add search and a bounded internal scroller; the dropdown grows only to its content and stays within available viewport space, flipping above or shifting at edges. Keyboard arrows/Home/End and letter navigation reach files; Tab reaches the opposite action; Escape/outside dismiss without hiding reference or closing the reader. Restore the invoking tab, or a safe live source control if it disappeared; outside clicks retain their destination focus. Opening another family or All documents closes the current dropdown.

All documents retains the roomy searchable navigator and full hierarchy. Its pinned-family shortcuts may scope that existing navigator; they do not create a second layer. No redundant root expansion is required in the tab dropdown.

### TASK-30 — UAT r24 compact anchored family navigation

One editing owner. Creates frontend/src/components/TicketViewer/ReaderFamilyMenu.tsx, readerFamilyMenuItems.ts, readerFamilyMenuNavigation.ts and reader-family-menu.css; tests/e2e/ticket/reader-family-dropdown.spec.ts. Modifies ReaderDocumentNavigation/useReaderPinCollection/TicketDocumentPicker, index.css import, existing r23 presentation tests/selectors, production styleguide as needed and affected workflow/surface/Pencil docs. Deletes none; matching/schema/storage/history remain unchanged.

GREEN: reader_family_dropdown_is_anchored, reader_family_dropdown_scales, TEST-reader-r24-dropdown. Capture original centred-modal behavior RED, then verify owning + r23 + reader/r22 preservation, build/types/scoped lint/semantic/dependency/metrics and canonical trace. Independent read-only completion review before technical closure. Keep MDT-248 In Progress for human visual acceptance.

R24 collision detail: dot/physical family siblings can share a legacy tree-row path. Dropdown keys and displayed current-file state use the authoritative filePath, never that alias. TicketSidePane and the styleguide case adapter pass the displayed source path; delivery keeps the original canonical row. No discovery, tree construction or fetch policy changes. TASK-30 also modifies TicketSidePane.tsx and ReaderToolbarCasePane.tsx for this source identity prop.

R24 source-resolution correction: existing readerTargets.findSubdocument must prefer an exact canonical filePath-derived API path before legacy tree aliases when dot and directory siblings coexist. ReaderMainToolbar forwards its displayed source.path to the dropdown, as the reference and styleguide adapters do. TASK-30 modifies readerTargets.ts and ReaderMainToolbar.tsx; existing package builds/boundary fixtures remain valid for unchanged packages and policies, while the final frontend build and reader journeys prove this correction.

R24-PV-1 correction: shared Modal snapshots whether an interactive Radix floating layer owned an outside pointer gesture before that layer unmounts. The gesture dismisses that layer, and both document-mousedown and backdrop-click modal closures ignore the same gesture. A later backdrop gesture closes normally. Tooltips are excluded; clicks inside the reader keep their normal action. Family state remains local/non-modal with no inertness or new global store. TASK-30 creates frontend/src/components/ui/useModalLayerDismissal.ts; modifies ui/Modal.tsx and frontend/src/MODALS.md. The owning dropdown test proves right-pane Escape and first/second backdrop-click priority while preserving the reference.
