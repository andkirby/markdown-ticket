# MDT-279 dependency-cruiser experiment

Recommendation at experiment completion: **adopt for a scoped frontend enforcement follow-up**, retaining the existing backend/package checker. MDT-279 installed no permanent gate or repository dependency.

Rollout: [MDT-282](../MDT-282-frontend-dependency-ci.md) implemented permanent tooling. This report records the 2026-11-14 pre-rollout findings; current enforcement is documented in the [route architecture](../../architecture/frontend-routes-architecture.md).

Retention: the superseded `poc/` configuration, fixtures, runners and raw results were removed after adoption. Their original versions and reproduction instructions remain in Git at `3e608d01`. Maintained policy lives in the [root configuration](../../../.dependency-cruiser.cjs), with [fixtures](../../../scripts/frontend-boundaries.fixtures.ts) and [tests](../../../scripts/check-frontend-boundaries.test.ts) under `scripts/`.

## Budget and environment

- Executed 2026-11-14; 45 minutes conservatively charged, including intervening Board work and rounded up from elapsed setup-to-report time. Setup, graph acquisition, fixture corrections, comparison and this report fit the four-hour maximum.
- Isolated installation: `dependency-cruiser@18.7.2` and `typescript@5.9.3`, Node 26.12.0. Root manifests and lockfiles were unchanged by the experiment.
- Archived policy: `cruiser.config.mjs`; inputs/assertions: `cases.mjs`, `run.mjs`; raw results: `evidence.json`, all under `docs/CRs/MDT-279/poc/` in the original commit.

## Current checks and historical reproduction

Run the maintained gate from the repository root:

```sh
bun run build:domain-contracts
bun run build:shared
bun run check:frontend:modules
bun run test:frontend:modules
```

Retrieve the original isolated-install recipe and artifact paths with:

```sh
git show 3e608d01:docs/CRs/MDT-279/dependency-cruiser.md
```

The trial runner consumed `summary.advisedExitCode` in JSON reports: valid fixtures required no violations; forbidden fixtures required failing validation with the expected rule, source and target. It exited nonzero on a mismatched expectation. JSON reporting's process exit alone was not the validation verdict. Maintained tests additionally assert the actual package command's process exit.

For the recorded before/after comparison, both scans used the same final trial configuration and CLI arguments. The before checkout was `git archive 66da8642 frontend package.json` extracted into `/tmp/mdt-279-baseline`, with `node_modules`, `shared` and `domain-contracts` linked to the same built dependencies. The archived graph command ran there with the configuration's absolute path. `preserveSymlinks` kept boundary paths comparable across the two roots.

Scope: scan frontend production TS/TSX and authored styleguide sources; retain external/workspace dependency leaves, without traversing `node_modules` or shared/domain compiled output. Exclude colocated tests/specs, test setup, declarations and generated `frontend/src/styleguide/dist/`. CSS/assets are leaves, not analyzed program modules. There are no violation baselines or exception ignores.

## Fixed matrix results

All **19 expectations passed**: 12 forbidden cases, six valid cases, and one explicitly demonstrated computed-import limitation.

| Matrix | Executed cases and observation |
| --- | --- |
| Frontend aliases/TSX/shared | `frontend-alias-tsx` resolves `@/value` to frontend even with a same-named server file; `shared-alias` resolves its workspace target. Both pass. |
| Composition versus reverse ownership | Shell → hook passes. Hook → shell fails for relative, alias and barrel paths. Type-only sibling and sibling-barrel edges fail. |
| Declared policy purity | Domain type import passes. React, UI and I/O-adapter coupling fail. Real declarations name `viewModeDerivation.ts` and `ticketLevels.ts`; no blanket `utils` classification. |
| Runtime versus type cycles | Dynamic/re-export runtime cycle fails. Pure type and mixed type/runtime cycles pass. `viaOnly` is necessary to require an entirely runtime cycle; ordinary `via` falsely classified the mixed fixture during setup. |
| Dynamic and unresolved imports | Literal dynamic hook → shell fails. Missing relative and alias targets fail. Computed `import(name)` has no resolvable static target in either engine and requires review/runtime evidence. |
| Diagnostics/false positives | Every forbidden case includes its expected rule/source/target and a failing advised exit. All valid cases have zero violations. No exception list was introduced. |

## Real graph and Board edge changes

| Result | Before | After |
| --- | ---: | ---: |
| Frontend modules | 302 | 303 |
| Total modules including dependency leaves | 362 | 363 |
| Dependencies | 1,311 | 1,315 |
| Violations | 0 | 0 |
| Unexplained resolution/environment issues | 0 | 0 |

The only new production module is `useBoardTicketMoves.ts`. Board's runtime toast/domain-status imports move into it. New edges are Board → move hook, and move hook → toast, ticket types, existing position helper, domain statuses and React. Two edges are removed and six added; the full typed delta is in the archived `evidence.json`. No other frontend edge changes.

Board still imports `useProjectManager` for the standalone adapter. A file-level graph cannot prove that controlled rendering does not execute that hook; the resource-lifecycle tests establish this separately.

Setup corrections were verified before accepting results: the first isolated install lacked TypeScript and scanned only one JS file; it is discarded. Explicit package export conditions resolved Mermaid's import-only entry point. Preserving symlinks and excluding generated styleguide bundles removed checkout/build noise. No unresolved package was hidden with a policy exception.

## Comparison and decision

The archived `compare-current.ts` invoked the existing exported checker unchanged, first with defaults and then explicit frontend aliases. It did not implement another analyzer.

- The existing production scan excludes frontend. Its default `@/` mapping silently resolves the alias fixture to `server/value.ts`; supplying frontend aliases fixes that edge.
- With corrected aliases, the current API catches runtime cycles and both unresolved cases, and correctly accepts the type-cycle fixtures.
- It still accepts nine forbidden frontend ownership/purity cases, including transitive barrels and literal dynamic reverse dependencies. Scanning frontend and fixing aliases alone do not provide the trial's coverage. Adding a generic reachability policy engine would enlarge the custom checker.
- Dependency-cruiser demonstrates the additional coverage through configuration and reproducible fixtures, with no unexplained real-graph gap. This meets the ticket's adoption rubric.

The adoption recommendation required one frontend graph-policy configuration and retirement of equivalent route-import ESLint restrictions once replacement validation/CI was proven. Backend capability/package rules were to remain in the existing checker. MDT-282 implemented that consolidation; its [result](../MDT-282/result.md) records the rollout evidence and limitations.

At experiment completion, ESLint, module checks, exception inventories and CI were unchanged. No broader tool comparison or further experiment was required for MDT-279.

Primary references: [dependency-cruiser](https://github.com/sverweij/dependency-cruiser), [configuration options](https://github.com/sverweij/dependency-cruiser/blob/main/doc/options-reference.md), [rules](https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md), [Deptrac concepts](https://deptrac.github.io/deptrac/concepts/).
