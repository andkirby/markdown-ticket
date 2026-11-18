# MDT-289 implementation result

Status: **implementation verified; root combined review complete**. Execute mode, source baseline `5e0619b7` (reader production unchanged through preflight). [Plan](plan.md) records mutation intent before production changes; the two additional props-only header/toolbar paths were recorded before creation. User authorization on 2026-11-18 supersedes the investigation-only hold. MDT-248 native pin/human acceptance remains pending. No stage/commit/status mutation was performed by this teammate; root owns metadata, final gates and serialized commits.

## Outcome and design

The full ticket is implemented across derived targets/commands, early committed-route observation, source-qualified viewport lifetime, reference resource lifetime, chrome/frame effects and distinct pane views. The host now composes these owners instead of embedding their coordination. No large reader controller, duplicated history/selection store, second cache, runtime dependency, URL/storage migration or DOM wrapper.

Existing authorities remain: `useReaderSourceSession`, `useMainPaneHistory`, `useSidePane`, source content/navigation/realtime hooks, layout/navigator models, delivery context, path/route builders and shared controls. Existing source/session/history files and existing test assertions are unchanged. The sole reference cache moved with its original component lifetime; its displayed resource now carries project identity beside PaneDoc, as one state snapshot. Settings integration props remain unchanged and were coordinated with the Settings teammate.

Navigation saves outgoing scroll before history stepping/open navigation; promotion captures reference scroll, resolves the canonical target, dispatches restore/navigation and then consumes the reference. Route visits commit immediately, even while a previous source is painted. Ticket selection waits for matching metadata/tree; viewport application separately waits for matching settled content. Main retains its 300 height-wait attempts/five held frames, reference its single-frame/live-map algorithm. Source generation and cleanup prevent departed work from applying.

## Acceptance

| ID | Result | Evidence |
| --- | --- | --- |
| AC-1 | PASS | Plan inventories callers/owners/order/lifetimes/paths, explicit superseding authority and fresh shared baseline. Root removed MDT-248 blocking dependency while preserving related/pending acceptance. |
| AC-2 | PASS focused | Shared target tests; commands exercised with real useMainPaneHistory; capture→step→restore/navigate ordering; committed-route observer; existing idempotent/reference/promotion cases unchanged. |
| AC-3 | PASS focused | Controlled frames wait for matching destination/content and reject close/project/superseded work; actual original/candidate host defect probe below. |
| AC-4 | PASS focused | Existing failure/project/cache cases, new hidden/delayed/unmount characterization, direct resource/cache cancellation tests and same-path A→B displayed-project viewport proof. |
| AC-5 | PASS — focused and integrated browser | Existing reader UAT/history/source/component tests plus chrome Settings/inert/Escape/close-hide tests; frame algorithms and DOM retained. Final root browser geometry/focus/fullscreen evidence is recorded below. |
| AC-6 | PASS local review | Narrow commands, viewport, resource, chrome and props-only views; old state owners intact. No generic controller/store/parser/dependency/wrapper. External TicketSidePane props retain compatibility; new content/header/toolbar interfaces are source-specific. |
| AC-7 | PASS — focused and integrated browser | Reader baseline 147/0 → candidate 168/0. Three added component characterizations first passed against unchanged reader production. No old assertion weakened/removed/skipped. MDT-248 pin failures remain separately owned. |
| AC-8 | PASS — local and integrated gates | All 21 owned TS artifacts lint/type-check, complete metrics below, 13 new production modules outside RED. Current owner docs reconciled; root owns full build/types/graph/fixtures/Knip and final review. |

## Executed baseline and candidate evidence

Baseline and candidate command:

```sh
bun test --isolate --timeout 60000 frontend/src/components/TicketViewer
```

Before reader production changes: **147 pass / 0 fail, 406 assertions, 20 files**, exit 0. Additional source-unchanged `referenceTransitions.mdt289.test.tsx`: **3 pass / 0 fail, 9 assertions**, exit 0. Final focused candidate: **168 pass / 0 fail, 475 assertions, 26 files**, exit 0, no skips. Logs: `/tmp/mdt-289-evidence/reader-baseline.log`, `characterization-baseline.log`, `reader-candidate.log`. Existing absent-server fetch/trace warnings and intentional error-boundary output remain non-failing diagnostics.

Root shared baseline at 5e0619b7: frontend **1,477 pass / 0 fail, 3,361 assertions, 145 files**. Combined 15-spec browser baseline **91 pass / 2 known MDT-248 pin-drag failures**, exit 1. Preserve underlying expected order/path/enablement assertions; root separately authorized Settings entry/Apply-flow migration for MDT-278. The labels changing does not erase the two baseline pin failure causes or accept MDT-248. Shared logs: `/tmp/mdt-refactor-list-evidence/`.

### Demonstrated narrow corrections

`/tmp/mdt-289-evidence/baseline-defects.test.tsx` runs the original full host/reference pane snapshots with import locations rebased only, plus the original reference resource effect projected unchanged into a hook. The main-source mock fixes route B/loading with A still painted; history/router/actual viewport remain real. Run:

```sh
bun test --isolate /tmp/mdt-289-evidence/baseline-defects.test.tsx
MDT_CANDIDATE=1 bun test --isolate /tmp/mdt-289-evidence/baseline-defects.test.tsx
```

Original: **0 pass / 3 fail, 8 assertions**, exit 1. Candidate: **3 pass / 0 fail, 8 assertions**, exit 0. Exact logs `defects-baseline.log` / `defects-candidate.log`.

| Case | Original observation | Correction and preserved contract |
| --- | --- | --- |
| Cache A → pending B → cache A | Loading remains true because B's cancelled finally is ignored and cached branch never clears it | Cache hit settles loading; cache identity and last-good content unchanged |
| Same relative path, unkeyed A → B while B pending | B offset 99 applies to still-displayed A instead of retaining its 55 | Displayed project accompanies the existing doc state; viewport waits for full project/path identity. Actual TicketViewer additionally keys reference by project, so production already remounts on A→B. No speculative fallback behavior change |
| Repository main B loading while A painted | Pending restore applies 150 to A instead of waiting at 0 | Main readiness includes matching displayed path and settled load; target-qualified generation waits until B is ready. URL commitment remains early |

Permanent owner tests cover these boundaries, delayed success/failure/cancellation, previous-document retention, hidden acquisition, source project isolation and real history ordering. The temporary full-owner probes provide additional before/after wiring evidence. These are explicit readiness/resource corrections within AC-3/4, separate from the structural moves; URL, access, persistence and history semantics are preserved.

### Static and documentation checks

- `bunx eslint <the exact 21 owned TS paths below> --config eslint.config.ts --max-warnings 0`: exit 0. Any auto-formatting was limited to those owned files.
- `bunx tsc --project /tmp/mdt-289-evidence/tsconfig.tests.json --noEmit --pretty false`: exit 0. The temporary config extends frontend/tsconfig.json, includes all 15 production and six new test files and clears test excludes. A `--listFiles` run confirms exact inclusion; no root config change.
- Root owns combined frontend tests/browser/build/types/dependency scan/fixtures/Knip. Existing global Knip `validETag`/`CRFileContent` findings remain unrelated. Do not infer those gates from focused green evidence.
- `bunx markdownlint-cli2` over plan/result/ticket/MDT-248 architecture/ticket-viewer interactions: exit 0, five files, zero errors. A relative-link check verified all 22 local file destinations. `git diff --check -- <owned reader/docs paths>`: exit 0. No performance benchmark or improvement is claimed; request/cache lifetimes and frame budgets remain, with the demonstrated readiness corrections.

## Complete changed/new metrics

Production: same `.ts-metrics.rc`, `ts-metrics --json --all` over all 15 production paths. Exit 2 denotes retained existing RED. Tests: `tsg --tsconfig /tmp/mdt-289-evidence/tsconfig.tests.json --stdout metrics`, exit 0, selecting exact test records rather than dependency metrics. Normal frontend config excludes test files.

| Artifact (all under TicketViewer/) | Baseline MI / CC / CoC | Candidate MI / CC / CoC | Zone |
| --- | --- | --- | --- |
| index.tsx | 0 / 218 / 364 | 5.32 / 128 / 189 | RED retained |
| TicketSidePane.tsx | 11.07 / 87 / 118 | 24.32 / 50 / 59 | RED retained |
| readerTargets.ts | new | 38.85 / 20 / 31 | YLW |
| useMainReaderNavigation.ts | new | 44.84 / 10 / 17 | GRN |
| useMainPaneViewport.ts | new | 38.23 / 16 / 30 | YLW |
| useReferenceDocumentResource.ts | new | 40.66 / 16 / 23 | GRN |
| useReferencePaneViewport.ts | new | 49.92 / 10 / 11 | GRN |
| useReaderChrome.ts | new | 40.38 / 11 / 25 | GRN |
| useReaderFrame.ts | new | 45.02 / 12 / 12 | GRN |
| ReaderMainContent.tsx | new | 34.59 / 15 / 19 | GRN |
| ReaderReferenceContent.tsx | new | 47.20 / 3 / 5 | GRN |
| ReaderHistoryButton.tsx | new | 42.62 / 10 / 10 | GRN |
| ReaderSplitControls.tsx | new | 38.89 / 7 / 12 | GRN |
| ReaderMainToolbar.tsx | new | 44.90 / 5 / 2 | GRN |
| ReaderHeader.tsx | new | 47.41 / 9 / 10 | GRN |
| referenceTransitions.mdt289.test.tsx | new | 46.89 / 4 / 0 | GRN |
| readerTargets.test.ts | new | 55.60 / 2 / 0 | GRN |
| useMainReaderNavigation.test.tsx | new | 45.98 / 2 / 4 | GRN |
| useMainPaneViewport.test.tsx | new | 41.33 / 5 / 9 | GRN |
| useReferenceDocumentResource.test.tsx | new | 38.57 / 10 / 19 | GRN |
| useReaderChrome.test.tsx | new | 46.92 / 1 / 0 | GRN |

Combined changed/new production CC **305 → 322**, CoC **482 → 455**. CC increases from per-module base paths and explicit source/readiness/cancellation branches; cognitive complexity decreases modestly across the complete delivery. Do not claim both totals improved or hide new modules. All new production files remain outside RED. Existing hosts retain JSX/picker/SSE and view-model derivation debt; no unrelated subsystem was refactored to manufacture a threshold result. New interfaces isolate actual responsibilities and behavioral owner tests, not merely scores.

`ts-metrics --json --red frontend/src`: exit 2, baseline 26 RED versus contemporaneous shared candidate 21, no new RED paths. Removed paths belong to concurrent Documents/Settings/link work, not this reader ticket; both reader hosts remain explicitly listed above. Root owns the final shared inventory. A final self-review kept the internal RestoreMainViewport type private to avoid an unused public export; no runtime change.

## Exact paths and boundaries

Modified production: `frontend/src/components/TicketViewer/index.tsx`, `frontend/src/components/TicketViewer/TicketSidePane.tsx`.

Created production, all under `frontend/src/components/TicketViewer/`:

- `readerTargets.ts`
- `useMainReaderNavigation.ts`
- `useMainPaneViewport.ts`
- `useReferenceDocumentResource.ts`
- `useReferencePaneViewport.ts`
- `useReaderChrome.ts`
- `useReaderFrame.ts`
- `ReaderMainContent.tsx`
- `ReaderReferenceContent.tsx`
- `ReaderHistoryButton.tsx`
- `ReaderSplitControls.tsx`
- `ReaderMainToolbar.tsx`
- `ReaderHeader.tsx`

Created tests, same directory: `referenceTransitions.mdt289.test.tsx`, `readerTargets.test.ts`, `useMainReaderNavigation.test.tsx`, `useMainPaneViewport.test.tsx`, `useReferenceDocumentResource.test.tsx`, `useReaderChrome.test.tsx`.

Documentation: this result, [plan](plan.md), MDT-289 ticket authorization/checklist, the approved implemented-owner section in [MDT-248 architecture](../MDT-248/architecture.md#mdt-289--reader-interaction-ownership) and [ticket-viewer interactions](../../design/surfaces/ticket-viewer.interactions.md). No deletions. Historical proposal remains unchanged. Root independently owns ticket metadata, shared route-owner/config/fixtures and Settings/browser migration. No edits to existing reader tests, source/session/history/layout/content owners, Settings, CSS, package/config or unrelated dirty docs by this teammate.

## Documentation reconciliation and residual limits

Impact UPDATE_REQUIRED. Added the verified ownership map, early URL commitment versus display-ready viewport, sole reference resource/cache, source identity, existing chrome/frame contracts and props-only composition to the approved owners. Reconciled the old R13 wait-for-painted-source claim with the current early-route contract already recorded under Closure history corrections. Ticket Description/AC-1/Deployment now reflect explicit 2026-11-18 supersession without accepting MDT-248. Settings cross-owned props remain unchanged. Root handles the shared route-owner index.

Manual review compared each ownership claim with all 15 production files and unchanged source/session/history/content/layout/delivery models. DOM/provider/scroller/classes/selectors remain in their former order; views introduce no wrappers. Error fallback retains the prior display while the requested reference path is separate. Existing link syntax/context policy remains MDT-287's owner. Root browser geometry and full-suite evidence is recorded below; this result does not accept pin UAT or claim broad release readiness.

The historical handoff deferred combined gates and serialized commits to root; final verification is recorded below. No server restart, deployment, install, push or staging occurred.

## Root integrated verification (2026-11-18)

Final source review and integrated verification are complete. Implementation acceptance is recorded separately from MDT-248 pin/human acceptance and any deployment.

| Gate | Executed result |
| --- | --- |
| Full frontend | `bun run fe:test`: **1,586 pass, 0 fail**, 3,684 assertions, 164 files; baseline 1,477/0 |
| Combined browser | Original 15 baseline specs plus Documents path configuration, Settings workspace, sharing and type-icon journeys: **117 pass / the same two MDT-248 drag failures**, 119 cases, 19 specs, 2.8 minutes |
| Final Settings presentation follow-up | After the settled visual review corrected selected theme hover: frontend/styleguide rebuild passes and all **9 Settings journeys pass** again; includes actual narrow Tab/Shift+Tab and selected category/theme hover assertions |
| Affected backend/shared tests | Fresh root run: **104 server tests / 16 suites** and **18 shared tests**, all pass |
| Builds/types | `bun run build:all` passes; `validate:ts:all` 6/6; root scripts, 20 changed frontend test files, root fixture tests and seven changed browser/support files explicitly type-check |
| Lint/semantic classes | Full frontend and exact server/shared/tooling ESLint pass with zero warnings; installed semantic-class checker passes all 30 changed production TSX paths |
| Dependency policy | Frontend **417 modules / 1,511 dependencies / 0 violations**; backend/shared **314 sources / 1,188 edges / 0 violations**. Policy fixtures 86/0 and boundary fixtures 50/0 passed after their final policy/scanner edits |
| Complexity | All 64 changed/new frontend production files measured; all 20 changed frontend tests measured. RED inventory **26 → 21**, no new RED paths; both reader hosts and DocumentsLayout retain explicit debt |
| Documentation | 35 owned Markdown files lint successfully; 115 local file destinations resolve. Current owners manually compared with source; whitespace check passes |

The combined browser command is the baseline command recorded above (or in the linked ticket results), plus `tests/e2e/documents/path-configuration.spec.ts`, `tests/e2e/settings/workspace.spec.ts`, `tests/e2e/sharing/read-access-journey.spec.ts` and `tests/e2e/ticket/type-icon-options.spec.ts`, with `--workers=1`. Root logs/configs/raw metrics remain local under `/tmp/mdt-refactor-list-evidence/`; no scratch, PoC, generated bundle or screenshot is committed.

Residual global gates are bounded and unchanged: Knip reports only existing `validETag` and `CRFileContent`; the corrected boundary scanner reports the **same 28 baseline/candidate manifest errors**, with only the exact new accent maintenance guard registered. The original scanner reported 52 errors. The two old OpenAPI 500-response schema defects remain; the additive accent operation validates. None is represented as a whole-repository green check. No performance benchmark, cross-process write lock, live server restart, push or deployment is claimed.

Root reviewed the complete integrated patch and addressed the discovered project/route/resource/focus lifetime defects. Existing preservation assertions remain intact; the four Settings compatibility journeys changed only obsolete entry/commit presentation. Unrelated initial Board, ideas, STYLING and MDT-280 work remains byte-identical and unstaged. Accepted Settings design inputs are included with their implementation.
