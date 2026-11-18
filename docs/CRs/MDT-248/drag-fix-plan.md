# TASK-27 native pin drag completion plan

Baseline `ceca1786e96beb121df8c5d9bace7d5001c1f873`, 2026-11-18. Continue approved r21/TASK-27; no new feature/UAT round. Root owns commits, primary ticket status and final shared gates. This teammate owns diagnosis, the bounded fix, focused browser/unit/static evidence and narrow current workflow reconciliation. Technical completion does not imply user visual acceptance.

## Authorities and invariants

`PinnedDocumentsSettings` owns the staged rows/dirty state and existing atomic Apply/Cancel/failure-retry seam. `usePinnedDocumentDrag` owns only the local native preview transaction; `PinnedDocumentsEditor` renders stable row IDs, whole-row drag image and dimmed tentative order. The board's existing HTML5 backend also observes document-level native events. Diagnose actual propagation and transaction state before changing ownership.

Preserve BR-1.27/BR-1.28 and C2/C3/C8/C9, current trace/TASK-27, held preview before release, cancellation without staged/persisted mutation, stable row identity and edited values, keyboard Up/Down, defaults/discard/retry, accepted focused Settings Apply/Cancel/source-focus/dual-scroll return and reader histories. No new DnD system, store, package or broad Settings/reader changes.

## Executed unchanged baseline

- `bun test --isolate frontend/src/components/SettingsModal/PinnedDocumentsSettings.test.tsx`: exit 0, **10 pass / 0 fail, 48 assertions**.
- `bun run test:e2e -- tests/e2e/ticket/reader-document-navigation.spec.ts --grep 'reader_pinned_documents_drag_reorder|reader_pinned_documents_settings' --workers=1`: exit 1, **0 pass / 2 fail**. Held preview/dimming and disabled-before-drop assertions pass, then Apply stays disabled after mouse-up; the other case retains requirements.md before tasks.md after native dragTo. Existing assertions untouched. Logs `/tmp/mdt-248-drag-evidence/`.
- Root supplied shared baseline: frontend 1586/0, combined 19 specs/119 cases 117 pass and exactly the two native drag failures, builds/types/affected lint/graph pass. Boundary28/Knip2/OpenAPI2 debt is separate.
- `ts-metrics --json --all` existing three candidate production owners: drag hook **45.69 / 10 / 19 GRN**, editor **37.38 / 3 / 11 GRN**, settings **28.58 / 20 / 34 YLW** (MI/CC/CoC).

## Exact allowed writes

Production candidates (edit only where diagnosis requires):

- `frontend/src/components/SettingsModal/usePinnedDocumentDrag.ts`
- `frontend/src/components/SettingsModal/PinnedDocumentsEditor.tsx`
- `frontend/src/components/SettingsModal/PinnedDocumentsSettings.tsx` (only necessary integration)
- `frontend/src/components/SettingsModal/settings.css` (only if necessary)

Tests:

- `frontend/src/components/SettingsModal/PinnedDocumentsSettings.test.tsx`
- `frontend/src/components/SettingsModal/usePinnedDocumentDrag.test.tsx`
- `frontend/src/components/SettingsModal/PinnedDocumentsEditor.test.tsx`
- `tests/e2e/ticket/reader-document-navigation.spec.ts`

Browser diagnosis may temporarily record real native event propagation/state in this owned spec, retaining its assertions; remove incidental instrumentation after diagnosis and retain useful proof in `/tmp`. Readiness changes must be evidenced and bounded. Existing settings/workspace.spec.ts is excluded unless a regression and exact additional assertion are recorded first. Shared helpers/selectors and other production owners require an evidenced scope expansion before editing.

Artifacts/docs: this plan; `docs/CRs/MDT-248/drag-fix-result.md`; current TASK-27 notes in `tasks.md`; current `uat.md`/`tests.md`; narrow drag-ownership text in `architecture.md` and `docs/design/surfaces/reader-document-settings.spec.md`. Do not change canonical requirement IDs or rewrite trace to bless code; validate existing all-stage trace and record whether any trace mutation is needed. No primary ticket status/history finalization by this teammate. No unrelated dirty Board/STYLING/ideas/MDT280 edits.

## Verification and handoff

1. Capture real native dragstart/over/drop/end propagation, source connection and before/after order. Distinguish DOM/native delivery, preview state and staged dirty state.
2. Add meaningful owner regressions for the demonstrated boundary; preserve all original assertions.
3. Apply the narrow fix through one existing staged-row owner and local preview/drop/cancel transitions.
4. Execute real Chromium held/drop/Escape and dragTo proof, repeat it, then wrapper-owned reader plus Settings journeys with workers=1 (one browser run at a time). Ephemeral wrapper runtimes only; never restart user runtimes.
5. Run focused owner units, explicit new/changed-test types, exact-path ESLint/semantic/CSS checks as applicable, complete changed/new artifact metrics and doc/trace validation. No clean/build:all or shared-output replacement; root owns final shared gates.
6. Reconcile actual ownership claims and record exact files, root cause, before/after commands/counts/failures, retained debt, trace status and remaining visual acceptance. No staging, commits, install, deployment or push.
