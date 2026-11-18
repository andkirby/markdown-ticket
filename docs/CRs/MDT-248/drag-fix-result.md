# TASK-27 native pin drag result

Status: **technical fix accepted by root; shared gates pass; user visual acceptance remains pending**. Same approved MDT-248 r21/TASK-27, baseline `ceca1786e96beb121df8c5d9bace7d5001c1f873`. [Plan](drag-fix-plan.md) preceded production edits. No ticket status change, staging or commit by this teammate. Completed MDT-287/288/289/278 statuses remain untouched.

## Root cause and bounded fix

Two actual native browser defects were reproduced and distinguished from fixture timing:

1. **Held preview invalidated the native drop target.** Baseline events showed an accepted `dragover` on UAT, then preview moving Requirements beneath the stationary pointer, followed by an unaccepted `dragenter` on Requirements. Release produced `dragend` with `dropEffect=none` and **no drop event**. The hook correctly treated that as cancellation, so the staged parent never became dirty and Apply stayed disabled. Accepting only dragover was insufficient: the browser can retarget after layout and release before the next dragover.
2. **Center drop missed a fractional midpoint.** Native dragTo delivered `clientY=275` into the second row with top 246, height 59 and midpoint 275.5. Its drop event arrived normally, but strict comparison had kept target index zero. The existing move owner correctly ignored that no-op, leaving Requirements first.

`usePinnedDocumentDrag` now admits its own private-MIME transaction on entry as well as over. Entry only enables native dropping; it does not stage/reorder. Over retains midpoint-based preview, comparing against the containing native integer CSS pixel: floor downward, ceil upward. `PinnedDocumentsEditor` wires the existing keyed row's onDragEnter to that admission function. Only drop still calls the original staged move callback; dragend/Escape clears preview. Existing whole-row drag image, row keys, edited values, opacity, keyboard controls, private MIME plus text/plain compatibility and global HTML5 backend stay intact.

The Settings draft/dirty owner, Apply/Cancel, validation/failure retry, configuration store/API and reader return integration are unchanged. No new DnD framework, state store, dependency, CSS rule, DOM reorder strategy or global event listener is in the final patch.

During diagnosis a CSS-order preview experiment disproved source DOM movement as a sufficient explanation: it still produced the same unaccepted-entry/no-drop sequence. That experiment was removed completely. Real event logs also showed dropEffect remained move after accepted dragover, so no speculative board-backend propagation suppression was added. Temporary event tracing was removed from the final spec.

## Exact file inventory

Production modified:

- `frontend/src/components/SettingsModal/usePinnedDocumentDrag.ts`
- `frontend/src/components/SettingsModal/PinnedDocumentsEditor.tsx`

Tests:

- Created `frontend/src/components/SettingsModal/PinnedDocumentsEditor.test.tsx` (five focused owner regressions).
- Modified `tests/e2e/ticket/reader-document-navigation.spec.ts` (six additive readiness/post-drop assertion lines; existing assertions retained).

Documentation: [plan](drag-fix-plan.md), this result, current `uat.md`, `tasks.md`, `tests.md`, narrow native ownership text in `architecture.md`, and the drag row contract in `docs/design/surfaces/reader-document-settings.spec.md`.

Untouched: PinnedDocumentsSettings production and its existing test file, settings.css, Settings workspace browser spec, shared helpers/selectors, all reader/source/history owners, root package/config, canonical trace store and unrelated dirty Board/STYLING/ideas/MDT280 work. No deletes, staging, commits, dependency installation, deployment or live user-runtime restart. Only wrapper-owned ephemeral browser runtimes were used, one run at a time; no clean/build:all/shared-package output replacement was run.

## Executed before/after evidence

Logs, event traces, configs and screenshots live under `/tmp/mdt-248-drag-evidence/`; executed outcomes are distilled here.

| Lane | Command / scope | Result |
| --- | --- | --- |
| Fresh unchanged owner baseline | `bun test --isolate frontend/src/components/SettingsModal/PinnedDocumentsSettings.test.tsx` | Exit 0: 10 pass / 0 fail, 48 assertions |
| Fresh unchanged native baseline | `bun run test:e2e -- tests/e2e/ticket/reader-document-navigation.spec.ts --grep 'reader_pinned_documents_drag_reorder\|reader_pinned_documents_settings' --workers=1` | Exit 1: 0 pass / 2 fail, at original Apply enablement and requirements/tasks order assertions |
| Final new owner tests against ceca1786 production snapshots | `bun test --isolate /tmp/mdt-248-drag-evidence/baseline/frontend/PinnedDocumentsEditor.test.tsx` | Exit 1: 2 pass / 3 fail; exact admission/downward-midpoint/upward-midpoint failures, cancellation/value/foreign preservation cases pass |
| Final existing + new owner tests | `bun test --isolate frontend/src/components/SettingsModal/PinnedDocumentsSettings.test.tsx frontend/src/components/SettingsModal/PinnedDocumentsEditor.test.tsx` | Exit 0: **15 pass / 0 fail, 75 assertions**, no skips |
| Native candidate, before fixture-readiness additions | Same focused browser command, with temporary event tracing | Exit 0: **2 pass / 0 fail**; real drop move plus Escape cancellation observed |
| Repeat final native candidate | Same focused browser command plus `--repeat-each=3` | Exit 0: **6 pass / 0 fail**, 24.1 seconds; all held/drop/Cancel/reopen/Escape/persisted-state assertions retained |
| Full affected reader + Settings browser journeys | `bun run test:e2e -- tests/e2e/ticket/reader-document-navigation.spec.ts tests/e2e/ticket/side-doc-pane.spec.ts tests/e2e/settings/workspace.spec.ts --workers=1` | Exit 0: **61 pass / 0 fail**, approximately 1.8 minutes; no skips |

The snapshots use original production code with import locations rebased only; the final new test assertions are unchanged. Native browser baseline evidence is in `browser-baseline.log`; original window capture/bubble event evidence is retained under `events-baseline/` and `events-drop-diagnostic/`. Successful native evidence is under `events-green/`; repeat screenshots under `repeated-previews/`. `pin-drag-held-green.png` was visually inspected: ordered Tasks/UAT/Requirements, dimmed whole insertion row and compact fields. Page screenshots do not include the OS-composited drag ghost; existing setDragImage ownership is verified by the unchanged owner test and supplementary row-image assertion. User visual acceptance remains separate.

Intermediate runs are retained honestly: the fractional midpoint fix alone made dragTo pass while held release still failed; the CSS-order experiment did not fix native entry admission. One candidate attempt was interrupted by a development/styleguide reload during editor setup, not counted as final proof. The final repeated and full runs used stable production. Readiness additions wait for actual Paragraph 40 content and the absence of main loading before entering Settings, and both pane bodies before scroll measurement; they introduce no sleep and no weakened assertion. The production fix already passed both native cases before these fixture additions.

Root-provided shared baseline at ceca1786: frontend 1586/0; 19-spec/119-case browser set 117 pass and exactly the two native failures; build:all/types/affected lint/graph passed. Root owns repeat full frontend/shared build/static gates after handoff. Known boundary28/Knip2/OpenAPI2 debt remains separate; this focused result makes no new full-repository gate claim.

## Static checks and complete artifact metrics

- Exact-path ESLint on both changed production files and the new unit test, root `eslint.config.ts`, `--max-warnings 0`: exit 0.
- Contracted-component check: `CONTRACT_ONLY=1 node .git/info/lefthook-remotes/agent-commit-hooks-v0.5.0/scripts/enforce-semantic-classes.mjs frontend/src/components/SettingsModal/PinnedDocumentsEditor.tsx`: exit 0.
- `node scripts/parse-css.mjs frontend/src/components/SettingsModal/settings.css`: exit 0, one file parsed. CSS is unchanged, so no CSS/build-output mutation was necessary.
- `bunx tsc --project /tmp/mdt-248-drag-evidence/tsconfig.frontend-tests.json --noEmit --pretty false --listFiles`: exit 0; includes both changed production files and the new editor test, using frontend settings and clearing test excludes.
- Equivalent `tsconfig.browser-tests.json`: exit 0; extends the existing tests project with DOM libraries for browser-evaluated code and explicitly includes the changed spec. Inclusion is verified in the retained file lists. No repository config edits.
- Browser specs are excluded by the repository ESLint scope. An additional forced `--no-ignore` comparison reports **18 existing style errors before and 18 after**, unchanged rule counts; no broad test reformatting was done. This optional comparison is not reported as a green repository gate.
- `git diff --check` on the owned production/spec/docs paths: exit 0.
- Markdown lint over all seven owned documents: exit 0, zero errors. Two pre-existing missing blank lines around an older tasks.md command fence were repaired without changing its content. All 18 relative file links resolve.

Metrics use the same `.ts-metrics.rc`, file-level MI / CC / CoC. Production: `ts-metrics --json --all` on the two changed production paths, exit 0. New unit and changed browser test: `tsg --tsconfig <explicit test-inclusive config> --stdout metrics`, exit 0, selecting their exact records. Browser baseline uses the unchanged original file with its existing fixture/helper imports rebased through a temporary mirrored folder.

| Changed/new artifact | Baseline MI / CC / CoC | Candidate MI / CC / CoC | Zone |
| --- | --- | --- | --- |
| usePinnedDocumentDrag.ts | 45.69 / 10 / 19 | 44.00 / 11 / 22 | GRN → GRN |
| PinnedDocumentsEditor.tsx | 37.38 / 3 / 11 | 37.26 / 3 / 11 | GRN → GRN |
| PinnedDocumentsEditor.test.tsx | new | 35.53 / 4 / 0 | GRN |
| reader-document-navigation.spec.ts | 20.20 / 11 / 18 | 19.99 / 11 / 18 | YLW → YLW |

Combined changed production CC **13 → 14**, CoC **30 → 33**: one explicit native-entry guard is added to correct behavior; no complexity-reduction claim. No new RED artifact. Existing Settings draft complexity and browser style debt remain where they were; no unrelated refactoring or test-assertion displacement.

## Documentation, trace and acceptance boundary

Reconciled current r21/TASK-27 execution, native admission/midpoint semantics and actual evidence in the allowed owner documents. Earlier timeout-only evidence remains labelled historical. No new UAT round or requirement IDs. Existing canonical TASK-27, BR-1.27/BR-1.28, OBL-reader-r21-acceptance, ART-reader-pin-drag-preview/editor and GREEN test identities remain valid. The adjacent unit file is supplementary regression evidence under existing TEST-reader-pins-editor intent; canonical owners and requirements did not move.

`spec_trace_validate(ticket=MDT-248, stage=all)` passes all five stages with zero issues. No trace mutation is required or performed; the store remains Git-unchanged, SHA-256 `3df08c04dfc50582319f92094cbc26c8ab6076d11744ae99197f4f21eedcbba1`. A strict diagnostic reports only the pre-existing missing requirements lock in requirements/BDD; the approved current brief explicitly requested no strict baseline lock, so no lock was fabricated and no requirement was rewritten.

The teammate handed off focused implementation/native proof without staging or closing the ticket. Root integration is recorded below; the user's visual acceptance of the native drag image remains pending.


## Root review and integrated verification — 2026-11-18

**Verdict: ACCEPT — bounded technical fix.** No blocker or major source/test finding. Source scope is the two production files and two test artifacts above; the new MDT-290/291 proposals and unrelated dirty work are excluded. Root also updates this result, current technical task/UAT status and primary ticket notes/history. User visual acceptance is a separate lane; MDT-248 stays In Progress.

| Check | Verdict | Evidence inspected |
| --- | --- | --- |
| One native preview and one staged draft owner | PASS | usePinnedDocumentDrag.ts entry/over only qualify native admission/preview; drop alone calls onMove. Unchanged PinnedDocumentsSettings.move/edit own draft/dirty and Apply persistence |
| Actual native failure mechanisms | PASS | Original event captures show accepted dragover followed by unaccepted retargeted entry and dragend without any drop; the other case delivers y=275 at midpoint=275.5. Both changed guards match the demonstrated causes |
| Midpoint, drop/cancel and foreign-event coverage | PASS | Five new actual-editor cases cover both directions, native target entry, no staging before drop, stable row/edited-field identity and foreign/unowned rejection. Original ten settings-owner tests are unchanged |
| Browser assertion preservation and integration | PASS | Spec diff adds only readiness and post-drop assertions; held preview/drop/Cancel/reopen/Escape/persistence and both-pane source/focus/scroll expectations remain. Independent root 61-case run passes |
| Scope, owners and trace | PASS | No CSS, API, provider, global listener, dependency or state-owner change. Native/drag contract updates match source; all five standard trace stages pass, with store/IDs unchanged |
| User visual acceptance | UNVERIFIED | Actual held-page screenshot inspected; the OS-composited drag ghost and final interaction feel require the user's observation |

Fresh root checks after handoff:

- `bun run fe:test`: **1,591 pass / 0 fail**, 3,711 assertions, 165 files; prior baseline 1,586/0.
- `bun run build:all`: exit 0, all packages and production/styleguide builds. Existing Rollup annotation/chunk/logo warnings remain.
- `bun run validate:ts -- <both production paths and new owner test>`: exit 0; explicit frontend-test and browser-test TypeScript configurations also pass.
- `bun run lint:frontend`: exit 0, zero warnings. Browser file remains outside configured ESLint scope; its explicit types and browser assertions execute.
- `bun run check:frontend:modules`: exit 0, **417 modules / 1,511 dependencies / 0 violations**.
- `bun run test:e2e -- tests/e2e/ticket/reader-document-navigation.spec.ts tests/e2e/ticket/side-doc-pane.spec.ts tests/e2e/settings/workspace.spec.ts --workers=1`: **61 pass / 0 fail**, 2.0 minutes, no skips; both original failures are resolved.
- Standard `spec_trace_validate` all stages: zero issues. No requirements lock or trace mutation was added.
- Knip still reports the same two existing findings (`validETag`, `CRFileContent`); boundary28/OpenAPI2 debt remains with MDT-290. No whole-repository green claim.
- Owned Markdown, local links, whitespace and final staged scope are checked before the normal-hook commit. Logs/configs/screenshots stay under `/tmp/mdt-248-drag-evidence/`; none is staged.

Root inspected the successful held preview: Tasks/UAT/Requirements order, dimmed insertion row and compact fields are present. Source unchanged since agent handoff; the complete four-artifact metrics above remain applicable. The existing user acceptance boundary is preserved, and no additional scope was implemented.
