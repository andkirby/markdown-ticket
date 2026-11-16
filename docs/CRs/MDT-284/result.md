# MDT-284 implementation evidence

Original baseline: `d2e98b84`; corrected preservation baseline: `3d2bf6e0`.
Scope, owners and sequence: [plan](plan.md).

## Outcome

`useDocumentSelection` owns the selected physical path, URL initialization,
explicit activation, selected-file realtime state, reconnect handling and deletion
fallback. It consumes the existing tree refresh and host activation/error
callbacks. `documentSelectionPath` retains the existing lexical checks and warnings.

DocumentsLayout keeps presentation, filtering, settings, favorites, sorting and
the existing recent-document persistence callback. Discovery/cache/access remain
with `useDocumentTree`; grouping/fallback remain with `documentFilenameTabModel`.
There is no second tree, global store, provider, controller framework, storage
format or dependency policy. Rendered output from `pathSelectorModal` through the
end of the component is byte-identical to the corrected baseline.

Characterization exposed three existing delayed-deletion races: replacing a newer
selection, writing a departed project's fallback under the new project's URL, and
changing history/recents after unmount. The ticket explicitly requires pending
navigation/project isolation. Commit `3d2bf6e0` corrects those races separately from
the structural extraction. Its identity/lifetime guard also rejects A → B → A
and a stale no-fallback deleted state.

## Acceptance and verification

| Criterion | Executed evidence |
| --- | --- |
| AC-1 | Plan records the sole production caller, authoritative state, transition/effect order, original baseline and exact mutation paths before production edits |
| AC-2 | One consumed selection hook; existing tree, filename model and host preference callbacks remain authoritative; no new store/controller framework |
| AC-3 | Real-host tests cover path/query precedence, invalid paths, repeat activation, browser Back, selected/non-selected events, fallback/deleted state, project changes, unmount, A → B → A and read-only activation; unchanged browser specs cover missing content, persistence, sorting and favorites |
| AC-4 | Original baseline 1,432 frontend tests; corrected S0 and final S1 each pass 1,446. All 26 browser cases pass before correction, after correction and after extraction; no assertion is weakened, skipped or deleted |
| AC-5 | All four changed/new TS files measured below; both new production modules remain outside RED; the same 26 existing frontend files remain RED |
| AC-6 | Dependency scan/fixtures, module scan, changed/full and test-inclusive types, frontend lint, semantic classes, full build and owner-document validation pass; existing Knip findings are separate |

| Command / observation | Result |
| --- | --- |
| `bun run fe:test` original baseline | 1,432 passed / zero failed; 3,195 assertions, 141 files |
| Real-host RED capture before S0 | Nine passed, three failed with observed wrong paths/history; two further guard cases added before accepting S0 |
| `bun test --isolate --timeout 60000 frontend/src/components/DocumentsView/DocumentsLayout.selection.test.tsx` S1 | 14 passed / zero failed; 82 assertions |
| `bun test --isolate --timeout 60000 ./frontend/src` final S1 | 1,446 passed / zero failed; 3,279 assertions, 142 files; 35.23 seconds |
| Seven browser specs listed in the plan, via `bun run test:e2e -- … --workers=1` | Original baseline: 26 passed; corrected S0: 26 passed; final S1: 26 passed, 32.2 seconds |
| `bun run check:frontend:modules` after build | 366 modules / 1,326 dependencies / zero violations; original 364 / 1,320 |
| `bun run test:frontend:modules` | 76 passed / zero failed; 595 assertions |
| `bun run check:modules` | 312 sources / 1,180 resolved edges / zero violations or exact exceptions |
| `bun run validate:ts` | Passed: three changed/new production TS files selected |
| `bun run validate:ts:all` after build | Passed: all six configured projects |
| `bunx tsc --noEmit -p /tmp/mdt-284-evidence/tsconfig.tests.json` after build | Passed: explicit test-inclusive config extending frontend's config |
| `bun run lint:frontend` and scoped lint | Passed, zero warnings |
| Contracted TSX semantic-class check | Passed using the installed `agent-commit-hooks-v0.5.0` checker |
| `bun run build:all` | Passed: domain/shared/server/MCP/CLI/cloud/frontend and production styleguide |
| Markdown contract, local references, whitespace and owner-claim reconciliation | Passed for changed documents; final mutation scope and unchanged rendered branches reviewed |

## Metrics and retained debt

File-level `ts-metrics --json --all` with unchanged repository thresholds:

| Artifact | Original MI / CC / CoC | Corrected S0 MI / CC / CoC | Extracted S1 MI / CC / CoC | Zone |
| --- | --- | --- | --- | --- |
| `DocumentsLayout.tsx` | 0.95 / 87 / 208 | 0.4 / 89 / 215 | 4.89 / 75 / 173 | Existing RED |
| `useDocumentSelection.ts` | — | — | 33.46 / 12 / 35 | Yellow, outside RED |
| `documentSelectionPath.ts` | — | — | 60.58 / 4 / 4 | Green |
| `DocumentsLayout.selection.test.tsx` | — | — | 28.85 / 2 / 0 | Green |
| Combined production | — / 87 / 208 | — / 89 / 215 | — / 91 / 212 | Structural change relocates most complexity |

The guard adds seven cognitive-complexity points to the original unfixed behavior.
Extraction reduces three points against that corrected baseline; it remains four
above the original. The benefit is a cohesive transition owner with lifecycle
proof, not a claim that splitting a file eliminates its complexity. The host's
remaining presentation/configuration/filtering responsibilities remain existing
debt outside this child. No performance improvement is claimed.

The frontend red-file inventory remains identical: 26 → 26. The new test is
excluded by production tsconfig; its metrics use the same `tsg --stdout metrics`
engine with a temporary test-inclusive config and unchanged production thresholds.

## Execution corrections and limits

An initial S1 full frontend run completed with 1,445 passed and one unrelated
Settings pin-editor retry-message timeout. That unchanged test file then passed
all ten cases in isolation (48 assertions). A subsequent full run became slow
and timed out in the selection suite; it was interrupted with exit 130 rather
than accepted as a passing result. The focused selection suite passed all 14
cases with a 60-second runner limit and 20-second RTL async limit. Only this new
test file's async wait allowance changed; its assertions stayed identical to S0.
Once checks were responding normally, the final full frontend run passed all
1,446 tests in 35.23 seconds with the same source and assertions.

The first S1 browser attempt timed out before Vite became ready; it executed no
browser assertions. The unchanged wrapper/spec command then passed all 26 cases
in 32.2 seconds. No server-start or assertion timeout policy was changed.

The first graph scan overlapped `build:all` cleaning generated domain-contracts
output and reported unresolved public-contract imports. After the build finished,
the same graph command passed: 366 modules, 1,326 dependencies, zero violations.
Full TypeScript checks were also run after the build and passed all six projects.

`bun run knip` reproduces the two known findings already recorded by MDT-282/283:
`validETag` in shared release discovery and `CRFileContent` in MCP section storage.
Their sources and Knip configuration are unchanged. No whole-repository green
claim follows from the scoped verification or commit hooks.

## Retained evidence and scope

Raw logs, comparison metrics and the explicit test-inclusive TypeScript config
live locally under `/tmp/mdt-284-evidence/`. This result records durable executed
commands, counts and limitations; no PoC or generated log tree is committed.
Unrelated Board, Settings, STYLING, ideas and MDT-278/280 changes remain untouched.
No live development server was restarted.
