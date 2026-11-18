# MDT-288 implementation result

Status: implementation verified; integrated review complete. Baseline `5e0619b7`; [plan](plan.md) records authorities and exact scope. Root owns this patch alongside coordinated link, reader and Settings work.

## Outcome

DocumentsLayout composes pure tree traversal/filter/sort projections, a favorite command owner, the existing selection owner and a path-configuration command. FileTree reuses ancestry/locate policy and separates local row presentation from expansion/imperative state. PathSelector consumes a project-qualified acquisition/draft owner and pure configuration decoding/patch projection. No new inventory, cache, global store, API, persisted format, dependency or discovery/selection authority.

Favorites preserve serialized full-state writes, optimistic state, latest-intent reconciliation and latest-failure rollback. Departed project/access/unmount completions do not change live state or report unrelated errors; admitted writes retain their original project identity. Configuration preserves roots → optional fields → refresh → close ordering and preserves existing error presentation. Browser preferences, selected filename groups, DOM/selectors and folder/scroll interactions remain with their current owners.

## Characterization corrections

Two original defects were reproduced before consuming the new owners: a late A picker tree/config response replaces the current B draft; and a rejected `applyConfig` field result is ignored as success. The resource owner cancels departed acquisition results; the command checks structured field outcomes and qualifies each command by project/access/mounted lifetime and latest intent. Repeated save and departed completion tests verify later stages cannot run for a retired command. Browser verification additionally exposed that the old caller omitted the config router's already-supported project query and that editable defaults could be overwritten by a late config read. The client now supplies the captured project identity for document fields; the picker waits for both sources before accepting edits. Existing unqualified config calls remain unchanged. These corrections are distinguishable from the structural moves.

The initial new-test run had one additional fixture error: a newline in a single-line input is stripped by the browser. The fixture now uses the documented comma/space format. A proposed new assertion that the picker remains mounted on failure was rejected after inspecting the existing host error branch; the retained test verifies the existing error presentation and absence of success refresh. No pre-existing assertion was changed, skipped or deleted.

## Executed evidence so far

- Shared original frontend: `bun run fe:test`, 1,477 pass / zero failed, 3,361 assertions, 145 files.
- Shared original 15-spec browser baseline: 91 pass / two existing MDT-248 pin-drag failures; Documents cases green.
- `bun test --isolate --timeout 60000 frontend/src/components/DocumentsView`: 80 pass / zero failed, 309 assertions, 13 files (including configApiClient.project.test.ts). Covers real host/config error, acquisition race, tree immutability/filter/sort/ancestors/favorites, queue/latest response/rollback/retry/access/project/unmount and existing selection/view contracts.
- Explicit new-test-inclusive TypeScript: `bunx tsc --noEmit -p /tmp/mdt-refactor-list-evidence/check-documents.tsconfig.json`, exit 0; four new Documents tests included despite production exclusions; the optional-client test also passes the executed Bun lane and is included in the final all-new-test config.
- Exact changed/new Documents TypeScript ESLint: exit 0, zero warnings.
- An intermediate Documents browser attempt failed before server startup, executing no assertions, because the concurrently introduced shared config coordinator had not yet been built. This is not accepted browser evidence.

Final Documents browser command (the seven unchanged specs plus path-configuration.spec.ts) passes 27/27, including persisted optional fields and another-project isolation. An intermediate 25/26 run exposed missing project context; the new persistence test then exposed late-load draft overwrite. Both were corrected and rerun without changing old assertions. Full frontend/build/types/graph/fixtures/Knip and documentation final checks are recorded in the root integrated verification below. No whole-repository green or runtime performance claim.

## Metrics checkpoint

Same `.ts-metrics.rc`, file-level `ts-metrics --json --all frontend/src`. Metrics include every changed/new production module; original three hosts plus config client combined CC171 / CoC348. Candidate, including all seven extractions and client, CC177 / CoC283. Additional command lifetime/error checks are included, rather than hidden as extraction benefit.

| Artifact | Original MI / CC / CoC | Candidate MI / CC / CoC | Zone |
| --- | --- | --- | --- |
| DocumentsLayout.tsx | 4.89 / 75 / 173 | 15.07 / 38 / 51 | Existing RED |
| FileTree.tsx | 23.14 / 34 / 108 | 27.16 / 21 / 49 | RED → Yellow |
| PathSelector.tsx | 16.33 / 55 / 64 | 23.23 / 14 / 33 | RED → Yellow |
| documentTreeTraversal.ts | New | 49.14 / 14 / 18 | Green |
| documentTreeProjection.ts | New | 47.34 / 16 / 28 | Green |
| documentFavorites.ts | New | 54.83 / 4 / 6 | Green |
| useDocumentFavorites.ts | New | 45.75 / 8 / 14 | Green |
| pathSelectionModel.ts | New | 47.58 / 29 / 13 | Green |
| usePathSelection.ts | New | 44.89 / 12 / 37 | Yellow |
| useDocumentConfiguration.ts | New | 44.43 / 13 / 30 | Yellow |
| configApiClient.ts | 42.51 / 7 / 3 | 41.99 / 8 / 4 | Green |

The host retains existing rendering/layout/preference complexity; no new production module enters RED. Final inventory and test metrics are recorded below.

## Ownership and scope review

The eleven production paths, five new frontend tests, one browser spec, two existing-control selector registrations and four owner documents match the amended plan. [Independent review](review.md) accepts the scoped source patch; its evidence-refresh finding is addressed here. Current owner claims are reconciled in MDT-162 architecture (composition/tree/picker), MDT-179 architecture (favorite command), Documents navigation (internal ownership), and path selector (resource/draft/save lifecycle). Historical MDT-284 results remain historical; its selection/discovery/filename contracts remain authoritative.

Raw logs, immutable initial dirty manifest and metrics stay local under `/tmp/mdt-refactor-list-evidence/`; no scratch/PoC tree is committed. Initial unrelated Board, ideas, STYLING and MDT-280 work is preserved. Existing Settings drafts are separate, explicitly authorized MDT-278 inputs. No live development server restart, dependency install, deployment or push.

Final technical acceptance AC1–7 is supported by the root verification record below; reviewed commit is root-owned.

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

### Final test/support metrics

Explicit test-inclusive metrics cover all five new frontend tests, the new persistence journey and the shared selector inventory.

| Artifact | Baseline MI / CC / CoC | Final MI / CC / CoC | Zone |
| --- | --- | --- | --- |
| `frontend/src/components/DocumentsView/DocumentsLayout.commands.test.tsx` | New | 34.41 / 3 / 8 | GRN |
| `frontend/src/components/DocumentsView/PathSelector.lifecycle.test.tsx` | New | 39.42 / 7 / 24 | GRN |
| `frontend/src/components/DocumentsView/documentTreeOperations.test.ts` | New | 44.10 / 1 / 0 | GRN |
| `frontend/src/components/DocumentsView/useDocumentFavorites.test.tsx` | New | 38.07 / 3 / 8 | GRN |
| `frontend/src/config/configApiClient.project.test.ts` | New | 57.12 / 3 / 0 | GRN |
| `tests/e2e/documents/path-configuration.spec.ts` | New | 55.26 / 1 / 0 | GRN |
| `tests/e2e/utils/selectors.ts` | New | 16.98 / 3 / 4 | YLW |
