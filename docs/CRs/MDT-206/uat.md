# UAT Refinement Brief

## Objective

Round 10: make an open epic board reflect create-then-assign, epic-level and membership changes without refresh; verify the existing reader according to what it actually displays.

## Approved Changes

- Reconcile persisted `level` and `phaseEpic` on live ticket changes. Promotion/demotion changes lane versus card presentation; assignment, reassignment and clearing update the child lane, counts and progress.
- Preserve simultaneous status changes, external-reference refresh, project-switch and stale-response protections, and optimistic-update behavior. Handle removed fields and overlapping changes.
- Include children created after the epic is opened; invalidate stale reads at event receipt, including creation reads still pending when assignment arrives.
- The epic reader displays authored Markdown and metadata, with no generated child list. Preserve its body on child assignment; order its own detail refreshes safely.
- Fix the shared live-update boundary; do not patch only the swimlane renderer or require a manual reload.

## Changed Requirement IDs

- `BR-2.6` — additive live grouping behavior; existing `BR-2.1` and `BR-2.3` remain intact.
- Scenarios `live_epic_level_change_updates_board` and `live_epic_membership_change_updates_board` are new.

## Affected Downstream Trace

- `OBL-live-epic-grouping`; `ART-live-watcher`, `ART-live-event-hook`, `ART-live-project-manager`, existing `ART-board-e2e`.
- `TEST-live-epic-grouping`, `TEST-live-epic-races`; `TASK-5`, `TASK-6` are the remaining round 10 work. Earlier task entries document prior completed work.

## Execution Slices

### Slice 1: Reconcile live ticket state

- **Objective**: carry authoritative board-relevant fields through the existing file-change path without treating partial SSE metadata as a complete ticket.
- **Direct artifacts**: `server/services/fileWatcher/index.ts`, `frontend/src/hooks/useSSEEvents.ts`, `frontend/src/hooks/useProjectManager.ts`; update the event-system owner documentation if the event contract changes.
- **Direct GREEN targets**: both new live-grouping scenarios and `TEST-live-epic-races`.
- **Canonical task**: `TASK-5`.
- **Why**: review found the partial event omitted level and membership, while the old follow-up detail fetch applied only reference fields.

### Slice 2: Prove real live behavior

- **Objective**: exercise actual file writes through watcher, SSE, state and board; cover promotion/demotion and assignment/reassignment/clearing with an already-open board, counts/progress, simultaneous status, another client, reload agreement, stale responses, project changes and reference preservation.
- **Direct artifacts**: `tests/e2e/board/live-epic-updates.spec.ts`, `tests/e2e/ticket/external-references.spec.ts` and appropriate existing test seams.
- **Direct GREEN targets**: `TEST-live-epic-grouping`, `TEST-live-epic-races` and the two new scenarios.
- **Canonical task**: `TASK-6`.
- **Why**: previous epic-board coverage starts with already-grouped fixtures and does not test changes while the board is open.

## Validation

- 2026-11-02: isolated Chromium diagnostic reproduced both stale level and stale membership: a simultaneous status change arrived live, grouping remained stale, and reload corrected it. The temporary diagnostic used an explicitly initialized test watcher and was removed; it is evidence of the defect, not a green acceptance test.
- Scoped results: **43/43 Chromium E2E**, **57/57 frontend**, **9/9 server**, **7/7 shared model**; the earlier implementation baseline also passed changed TypeScript, targeted lint and the full build. A later changed-TypeScript recheck reports an unrelated server auth-test error. Exact commands, baselines and limits: [verification.md](verification.md).

## Watchlist

- Live updates are shared across board and other ticket consumers; avoid replacing complete state with a partial payload or regressing reference clear/add and delayed-response behavior.
- The ticket is `Implemented`; round 10 has implementation and scoped verification evidence. User acceptance remains unrecorded.
- Prior UAT rounds are recorded in the CR's Section 8. No strict requirements lock was used for this round.

## Review findings (2026-11-03; before implementation)

- **MAJOR / FAIL**: code-bearing SSE metadata is classified as complete, although it omits grouping fields; canonical detail applies only refs (`useSSEEvents.ts`, `useProjectManager.ts`).
- **MAJOR / FAIL**: existing-ticket-only maps lose a child change before creation refresh finishes; unguarded list replacement can later overwrite newer detail or local state. Request deduplication can reuse an older in-flight list.
- **MAJOR / FAIL**: arbitrary first-echo suppression can swallow external edits; mutations and list responses lack shared ordering and project-selection protection.
- **MAJOR / FAIL**: reader detail fetches have neither project nor response-order cleanup, and merging metadata can retain removed fields.
- **PASS / scope clarified**: the reader renders the selected ticket Markdown/metadata, not a generated epic child list. There is no supported automatic epic-body edit to implement.
- Reviewed solution: authoritative unified snapshot reconciliation with immediate invalidation, generation-isolated requests, mutation settlement refresh and guarded reader detail reads. Preserve projected capabilities and forward existing canonical worktree fields.
- Baseline: clean `main`, HEAD `2139c5530b073b0719bd92fe8eef541e877a0e62`. No acceptance claimed; status unchanged.

Follow-up review before the final implementation adjustment: `handleProjectChangeRef` clears tickets on a project registry metadata refresh even when the selected project ID is unchanged. With snapshot reads deferred during a local write, that would erase optimistic cards until settlement. Preserve tickets on same-ID metadata refreshes; clear only on an actual project selection change. Add this case to the pending-write browser regression.

Production-path follow-up: the stronger metadata-refresh/pending-write test failed after the partial same-ID fix. `ProjectRouteHandler` supplies tickets, but `ProjectView.handleTicketUpdate` independently PATCHes them, bypassing the selected manager mutation guard. Route the existing update callback through that same manager (`updateTicket`, which applies immediate local state but awaits settlement/errors). Preserve Board error propagation. This is required to make the mutation guard effective on the actual lane path.

## Implementation and verification result

The user confirmed the affected surface is an epic lane on the Epics board; the
reader is a regression boundary. TASK-5 and TASK-6 changes are present in this
checkout, including production mutation callback wiring and same-project metadata
refresh handling. The final combined wrapper run passed all 43 tests; it includes
the six new live epic cases and all five previously failing reference cases.
The reader test independently changes the epic's own Markdown body and verifies
its separate event path, reordered details and deletion. Child assignment alone
preserves epic Markdown byte-for-byte.

Requirements, scenarios, obligations, artifacts, test plans and task ownership are
synchronized; generated projections were refreshed. The ticket remains
Implemented, with **no user acceptance recorded** for round 10.
No commit or user-server restart occurred. Full-suite/other-browser/live-cloud
lanes were not run. A separate existing external-registry notification transport
gap is documented in verification.md; project selection and UI metadata refresh
were verified without claiming that registry-delivery path.
