# Independent review: MDT-288

**Verdict: ACCEPT — scoped source review.** No blocker or major production defect
found. Root must finish the already-pending integrated gates; this verdict does
not assert whole-repository or final browser readiness.

Reviewed working tree against `5e0619b75470f508f29a0caec489ca605ab338a8`:
DocumentsLayout, FileTree, PathSelector, the seven named colocated extractions,
configApiClient's optional project query, the five new frontend test files, new
path-configuration browser spec and its two selector registrations. Other dirty
streams were excluded. The four proposed owner-document changes were reviewed as
working-tree updates, not treated as immutable baseline requirements.

| # | Check / authority | Verdict | Concrete evidence |
| --- | --- | --- | --- |
| 1 | One inventory and selection authority; MDT-179 retained reader / MDT-162 module boundaries | PASS | DocumentsLayout.tsx:82 consumes useDocumentTree; :190 consumes useDocumentSelection; :278 retains filename-tab model. The new pure modules contain no acquisition/cache/selection state. ProjectView.tsx:351 remains the production caller. |
| 2 | Filter/sort/ancestry and immutable input; Documents navigation Filter Boundary | PASS | documentTreeProjection.ts:4 retains case-insensitive AND terms across name/title/path, matching folders and descendants; :31 sorts mapped copies recursively with prior title/date/missing-date/direction semantics. documentTreeTraversal.ts:25 preserves folder lineage/locate distinctions. documentTreeOperations.test.ts:16/:33 exercises nested/missing/ordering and source immutability. Baseline source comparison found no changed policy. |
| 3 | Favorite queue, newest intent, rollback and departed completions; MDT-179 architecture:60 | PASS | useDocumentFavorites.ts:20 resets on project/capability change and unmount; :30 derives from pending intent; :39 serializes captured project/full-state writes; :43/:49 restrict reconciliation/error/rollback to the newest live intent. useDocumentFavorites.test.ts:32/60/75/94 exercise queue, failure/retry, project/access/unmount and capability denial. |
| 4 | Picker source readiness and acquisition cancellation; path-selector spec:60/113 | PASS | usePathSelection.ts:12 owns one project-qualified draft lifetime, :26/:43 gate both acquisitions, :52 waits for both to settle, :56 retires departed completions. PathSelector.tsx:259/:277/:346 gates fields/save while loading. PathSelector.lifecycle.test.ts:28/:44 verifies delayed config and stale A completion after B. |
| 5 | Captured project query, structured outcome and operation ordering; plan's project-context correction | PASS | useDocumentConfiguration.ts:35 captures roots identity; :47 supplies that same project to each field; :50 checks structured rejection before refresh/close. configApiClient.ts:56 adds encoded optional query without changing existing bodies/unqualified calls; configApiClient.project.test.ts:7/:17 verifies both contracts. DocumentsLayout.commands.test.ts:36/:45 checks rejection/order. |
| 6 | Cancel/reopen and superseding command behavior; path-selector spec:115 | PASS | useDocumentConfiguration.ts:18/:27 qualifies command by project/capability/active lifetime and latest invocation; :37/:48/:54 guards later stages/close. DocumentsLayout.tsx:300 supplies actual modal activity; DocumentsLayout.commands.test.ts:67/:91/:118 exercises departure, repeated saves and reopened picker. Already-admitted writes are not cancelled/rolled back; neither code nor updated owner contract claims a transaction or latest-server-write arbitration. |
| 7 | DOM, capability and existing-test preservation; frontend AGENTS + Documents navigation contracts | PASS | FileTree.tsx:39 moves row presentation without adding a DOM wrapper or changing row classes/data paths/star propagation; :123/:173 retain expansion/collapse ownership. DocumentsLayout.tsx:327 mounts picker only with canWrite; :499/:522 hides mutation handlers otherwise. Baseline diff changes no existing tests/specs; the seven existing Documents browser files still contain all 26 cases. |
| 8 | New browser test proves persistence/isolation | PASS for test design / recorded focused run | path-configuration.spec.ts:16 reads persisted fields through the API, :20 compares another project's configuration, :23 reopens and checks durable values. Existing root evidence documents-save-browser.log ends with 2 passed (this case plus unchanged path-persistence). A complete final 27-case combined run remains pending. |
| 9 | Owner-doc truth and complete metrics | PASS source ownership; MINOR evidence refresh | MDT-162 architecture:66–81, MDT-179 architecture:60 and path-selector spec:111–115 accurately name the new owners/lifetimes. Fresh metrics cover all eleven production files; result.md:30–43/:49 still reflects an earlier checkpoint and needs the refresh below. |

## Findings

1. **MINOR — refresh final evidence after the approved project-context follow-up.**
   `result.md:30` says metrics include every changed/new production module, but the
   table omits configApiClient and retains pre-follow-up PathSelector/command
   values. `result.md:49` still says ten production paths/four new tests. Smallest
   fix: update the final inventory to eleven production paths, five frontend test
   files, the browser spec and selector registrations; add the client metric and
   current totals, and record the browser-discovered missing-project-context and
   delayed-config-overwrite corrections. This needs no production change.

## Independent executed checks

- `bun test --isolate --timeout 60000 frontend/src/components/DocumentsView frontend/src/config/configApiClient.project.test.ts`
  — exit 0; **80 pass, 0 fail, 309 assertions, 13 files**. Existing DOM/preview
  warnings are not counted as failures or new MDT-288 findings.
- `bunx tsc --noEmit -p /tmp/mdt-refactor-list-evidence/check-documents.tsconfig.json`
  — exit 0; explicitly includes the four new Documents tests. The optional-client
  test passed Bun's executed lane; final all-new-test-inclusive TypeScript remains
  root-owned.
- `ts-metrics --json --all frontend/src`, filtered to the exact eleven production
  files — exit 0. Baseline including the original client: **CC171 / CoC348**;
  current including all seven extractions and client: **CC177 / CoC283**.
  The ten-file Documents subset is now **CC169 / CoC279**. No new file is RED;
  DocumentsLayout retains its inherited RED (CoC173 → 51). Increased combined CC
  is accounted for by command/lifetime checks; no runtime speed claim is made.

Current rows requiring checkpoint correction:

| File | MI / CC / CoC | Zone |
| --- | --- | --- |
| PathSelector.tsx | 23.23 / 14 / 33 | Yellow |
| usePathSelection.ts | 44.89 / 12 / 37 | Yellow |
| useDocumentConfiguration.ts | 44.43 / 13 / 30 | Yellow |
| configApiClient.ts | 41.99 / 8 / 4 | Green |

## Pending shared gates

- Root's final full frontend run and test-inclusive TypeScript covering every new
  test, including configApiClient.project.test.ts.
- One final run of the seven unchanged Documents browser specs (all 26 cases)
  plus the new persistence/isolation case. Read logs show an intermediate 25/26
  run followed by a 2/2 corrective rerun, not one complete final pass.
- Integrated build/types/lint/graph/fixture/Knip and document checks from the
  plan. Unrelated inherited failures must stay separately attributed.

Reviewer changed only this review artifact. No production/test edits, staging or
commit; root received the minor finding and fresh metrics before this handoff.
