# MDT-287 implementation result

Status: **implementation verified; root review complete**. Baseline `5e0619b75470f508f29a0caec489ca605ab338a8`; Execute mode. [Plan](plan.md) was written before production mutation. Root released the source freeze with `BASELINE READY` after shared baseline completion. The teammate made no commits; root owns the reviewed ticket commit and metadata.

## Result and architecture

The complete link flow now shares pure target facts and contextual document resolution. Protection captures syntax without resolving paths; a distinct pass resolves captured references while placeholders remain hidden from prose recognition. SmartLink derives normalization from current props and delegates reader actions to a context-only hook. Existing link models, route builders, configuration/index subscriptions, reader context, reference components and DOM remain authoritative. No new parser, dependencies, cache, target store or state authority.

The shared resolver retains syntax-specific index fallback and the intentionally different legacy normalizer contract. This is broader than moving one helper: all inline/explicit/prose resolution adapters consume the contextual resolver, classification/normalization consume shared target facts, missing status consumes the existing coverage-bounded index, and rendering no longer owns effect-derived normalized state.

## Acceptance

| Criterion | Result | Evidence |
| --- | --- | --- |
| AC-1 | PASS | Plan records callers, owners, stage order and exact paths. Local baseline 207/0; shared baseline and release below. |
| AC-2 | PASS | Original preprocessor assertions unchanged; new cross-syntax/protection characterization, explicit capture→resolution stage and 112,320-case baseline differential. |
| AC-3 | PASS | MDT-150/155/237/265 focused cases plus configured-area, HTML, encoded path and anchor characterization; zero differential mismatches. |
| AC-4 | PASS | Existing coverage tests plus index arrival/reseed/project switch and delayed global-config tests; disabled flags and adapter differences retained. |
| AC-5 | PASS — focused and integrated browser | Existing pane/view/modifier/source identity assertions unchanged; new encoded HTML delivery and accessible-name checks. Existing reference components/context unmodified. |
| AC-6 | PASS — focused and integrated browser | 261 pass/0 fail/530 assertions/17 files. Final root frontend/browser comparison is recorded below. |
| AC-7 | PASS — local and integrated gates | All 12 TypeScript artifacts lint/type-check; complete metrics below, no new RED; documentation reconciled. Final root build, graph/fixture and static evidence is recorded below. |

## Executed evidence

Source-unchanged focused baseline:

```sh
bun test --isolate frontend/src/utils/markdownPreprocessor*.test.ts frontend/src/utils/linkProcessor*.test.ts frontend/src/utils/linkNormalization*.test.ts frontend/src/utils/linkBuilder*.test.ts frontend/src/utils/linkValidator*.test.ts frontend/src/components/SmartLink/index.test.tsx frontend/src/utils/documentExistenceCache.test.ts
```

Exit 0: **207 pass, 0 fail, 397 assertions, 13 files**. Existing config-fetch ECONNREFUSED warnings occurred without a live server. Before production changes, the two new characterization files passed **15/0, 40 assertions**. An initially assumed cross-syntax equality was disproved by original code; the new test records the observed prose limitation, without changing any existing assertion.

Root shared baseline (source 5e0619b7): `bun run fe:test`, **1,477 pass, 0 fail, 3,361 assertions, 145 files**. Combined 15-spec browser baseline: **91 pass / 2 known MDT-248 pin-drag failures**, exit 1, approximately 2.5 minutes. Logs: `/tmp/mdt-refactor-list-evidence/frontend-baseline.log` and `browser-baseline.log`. Those failures and human/pin acceptance remain pending and separate; MDT-248 is not accepted by this ticket.

Final focused command:

```sh
bun test --isolate frontend/src/utils/markdownPreprocessor*.test.ts frontend/src/utils/linkProcessor*.test.ts frontend/src/utils/linkNormalization*.test.ts frontend/src/utils/linkBuilder*.test.ts frontend/src/utils/linkValidator*.test.ts frontend/src/utils/linkTargetPolicy.test.ts frontend/src/components/SmartLink/*.test.tsx frontend/src/utils/documentExistenceCache.test.ts frontend/src/components/MarkdownContent/useMarkdownProcessor.test.ts
```

Exit 0: **261 pass, 0 fail, 530 assertions, 17 files**, no skips. Includes actual MarkdownContent render/sanitize owner tests, not a substitute parser. Log `/tmp/mdt-287-evidence/focused-candidate.log`. The new immediate-derivation/context-removal test verifies the explicitly requested removal of stale normalized state.

Additional executable differential probe: `/tmp/mdt-287-evidence/compare-preprocessor.ts` imports an unchanged baseline preprocessor with only import locations adapted and compares baseline/candidate outputs. **112,320 comparisons, zero mismatches** across source modes, configured tickets paths, all eight link flag combinations, absent/unknown/false/positive/unique index lookups, explicit/prose/inline/fenced forms, ticket filenames, HTML, spaces/encoding and anchors. It exposed an encoded prose ticket-filename distinction during implementation; repaired the candidate and added a focused regression. This is sampled preservation evidence, not proof over all Markdown inputs or a performance benchmark.

`bunx eslint` on the exact nine production and three new test paths listed below, `--config eslint.config.ts --max-warnings 0`: **exit 0**. Formatting-only fixes were scoped to those files. `bunx tsc --project /tmp/mdt-287-evidence/tsconfig.tests.json --noEmit --pretty false`: **exit 0**. The temporary config extends frontend/tsconfig.json, includes the three named new tests and clears excludes; `--listFiles` confirmed all nine production modules and all three tests are included. No root/config change. `git diff --check -- <four modified production paths>`: exit 0.

## Complete artifact metrics

Same `.ts-metrics.rc`, file-level MI / CC / CoC. Production command: `ts-metrics --json --all` over all nine production paths, final exit 0. Test metrics: `tsg --tsconfig /tmp/mdt-287-evidence/tsconfig.tests.json --stdout metrics`, exit 0, selecting exact test records (normal frontend config excludes tests).

| Artifact | Baseline MI / CC / CoC | Candidate MI / CC / CoC | Zone |
| --- | --- | --- | --- |
| utils/markdownPreprocessor.ts | 7.22 / 80 / 137 | 41.30 / 10 / 13 | RED → GRN |
| utils/linkProcessor.ts | 28.58 / 22 / 31 | 29.92 / 20 / 30 | YLW → YLW |
| utils/linkNormalization.ts | 21.64 / 22 / 33 | 22.75 / 20 / 32 | YLW → YLW |
| SmartLink/index.tsx | 21.16 / 63 / 77 | 28.59 / 21 / 29 | RED → GRN |
| utils/linkTargetPolicy.ts | new | 39.50 / 18 / 22 | GRN |
| utils/documentReferenceResolver.ts | new | 33.17 / 26 / 36 | YLW |
| utils/markdownProtection.ts | new | 34.92 / 11 / 20 | GRN |
| utils/markdownReferences.ts | new | 36.73 / 19 / 31 | YLW |
| SmartLink/useSmartLinkDelivery.ts | new | 45.06 / 26 / 21 | GRN |
| utils/markdownPreprocessor.mdt287.test.ts | new | 46.90 / 2 / 3 | GRN |
| utils/linkTargetPolicy.test.ts | new | 46.56 / 1 / 0 | GRN |
| SmartLink/resolution.test.tsx | new | 38.74 / 1 / 0 | GRN |

Combined changed/new production CC **187 → 171**, CoC **278 → 234**; extraction is counted rather than hidden. New modules remain outside RED. Unused private scratch validation/demo functions were removed from touched modules; public interfaces remain. Existing yellow normalization/classification and source resolver/prose complexity are retained debt, bounded by their current contracts.

`ts-metrics --json --red frontend/src`: exit 2 (existing debt). Root baseline has 26 RED modules; the contemporaneous shared candidate has 22, with Documents refactoring occurring concurrently. Attribute only the two link hotspots' removal to MDT-287; root owns the final combined inventory. Raw metrics are under `/tmp/mdt-287-evidence/` and root's baseline directory.

## Exact mutation inventory

Modified production:

- `frontend/src/utils/markdownPreprocessor.ts`
- `frontend/src/utils/linkProcessor.ts`
- `frontend/src/utils/linkNormalization.ts`
- `frontend/src/components/SmartLink/index.tsx`

Created production:

- `frontend/src/utils/linkTargetPolicy.ts`
- `frontend/src/utils/documentReferenceResolver.ts`
- `frontend/src/utils/markdownProtection.ts`
- `frontend/src/utils/markdownReferences.ts`
- `frontend/src/components/SmartLink/useSmartLinkDelivery.ts`

Created tests:

- `frontend/src/utils/markdownPreprocessor.mdt287.test.ts`
- `frontend/src/utils/linkTargetPolicy.test.ts`
- `frontend/src/components/SmartLink/resolution.test.tsx`

Documentation/artifacts: this result, [plan](plan.md), [current link architecture](../../architecture/markdown-link-resolution.md), and the MDT-287 ticket checklist. No deletions or other owned paths. Existing test files are unchanged. DocumentsView, TicketViewer, Settings, root package/config, broad owner docs and unrelated dirty documents were left to their owners.

## Documentation reconciliation and limits

Impact UPDATE_REQUIRED: root approved the narrow current owner. [Markdown/link architecture](../../architecture/markdown-link-resolution.md) documents the implemented protection/resolution boundary, pure target policy, compatibility adapters, subscriptions, reader delivery and retained regex limitations. Manually compared each ownership claim against the nine production modules plus unmodified useMarkdownProcessor/useHtmlParser, routes, index and documentDelivery. Historical ticket architecture remains historical; root will reconcile the shared route-owner index. `bunx markdownlint-cli2` over plan/result/ticket/current architecture: exit 0, four files, zero errors. A local Markdown-link check verified all 25 relative destinations exist.

Self-review repaired the differential encoding mismatch and confirmed no existing assertion changes, source/context loss, duplicate resource owner or new dependency. Retained defects: prose ticket-prefixed HTML paths can partially link; explicit-link recognition precedes fence protection. Neither is claimed fixed. Performance improvement is not claimed; existing synchronous passes and index acquisition remain, with no timer-driven normalized-state update.

Root review refined the pure policy's index input to the structural `DocumentCoverage` port (`has`/`coversPrefix`), removing its type dependency on the I/O cache owner. Existing index values satisfy the same interface; behavior is unchanged. Re-measured all nine production artifacts after this refinement: only linkTargetPolicy MI changes to 39.50; CC/CoC and aggregate totals remain unchanged. Root owns the corresponding declared-policy graph/fixture refinement and shared validation.

Remaining: root's combined final frontend/browser/build/types/graph/fixtures/Knip evidence, independent patch review and serialized commits. Existing global Knip findings `validETag`/`CRFileContent` are unrelated. No deployment or server restart occurred. Reader MDT-289 is subsequent authorized work: latest user instruction to implement the full list supersedes the earlier investigation-only sequencing hold, while MDT-248 human/pin acceptance stays pending.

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
