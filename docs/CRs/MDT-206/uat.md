# UAT Refinement Brief

## Objective

Round 10: make an open epic board reflect externally persisted epic-level and membership changes without a page refresh.

## Approved Changes

- Reconcile persisted `level` and `phaseEpic` on live ticket changes. Promotion/demotion changes lane versus card presentation; assignment, reassignment and clearing update the child lane, counts and progress.
- Preserve simultaneous status changes, external-reference refresh, project-switch and stale-response protections, and optimistic-update behavior. Handle removed fields and overlapping changes.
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
- **Why**: the current event omits level and membership, and the follow-up canonical fetch only applies reference fields.

### Slice 2: Prove real live behavior

- **Objective**: exercise actual file writes through watcher, SSE, state and board; cover promotion/demotion and assignment/reassignment/clearing with an already-open board, counts/progress, simultaneous status, another client, reload agreement, stale responses, project changes and reference preservation.
- **Direct artifacts**: `tests/e2e/board/swimlane-board.spec.ts`, `tests/e2e/ticket/external-references.spec.ts` and appropriate existing test seams.
- **Direct GREEN targets**: `TEST-live-epic-grouping`, `TEST-live-epic-races` and the two new scenarios.
- **Canonical task**: `TASK-6`.
- **Why**: previous epic-board coverage starts with already-grouped fixtures and does not test changes while the board is open.

## Validation

- 2026-11-02: isolated Chromium diagnostic reproduced both stale level and stale membership: a simultaneous status change arrived live, grouping remained stale, and reload corrected it. The temporary diagnostic used an explicitly initialized test watcher and was removed; it is evidence of the defect, not a green acceptance test.
- Run the new production-path browser regression, relevant SSE and external-reference regression tests, and appropriate changed-code checks after implementation. Validate all trace stages again. No implementation or post-fix verification has occurred in this round.

## Watchlist

- Live updates are shared across board and other ticket consumers; avoid replacing complete state with a partial payload or regressing reference clear/add and delayed-response behavior.
- The current source ticket remains `Implemented` from the previous round. Round 10 is open work; the old status is not evidence of a fix.
- Prior UAT rounds are recorded in the CR's Section 8. No strict requirements lock was used for this round.
