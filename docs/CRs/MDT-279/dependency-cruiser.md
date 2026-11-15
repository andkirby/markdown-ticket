# MDT-279 dependency-cruiser experiment

Recommendation: **adopt for a scoped frontend enforcement follow-up**, retaining the existing backend/package checker. This ticket installs no permanent gate or repository dependency.

Rollout: [MDT-282](../MDT-282-frontend-dependency-ci.md) promotes this experiment into permanent tooling. This report records the 2026-11-14 pre-rollout state; current enforcement is documented in the [route architecture](../../architecture/frontend-routes-architecture.md).

## Budget and environment

- Executed 2026-11-14; 45 minutes conservatively charged, including intervening Board work and rounded up from elapsed setup-to-report time. Setup, graph acquisition, fixture corrections, comparison and this report fit the four-hour maximum.
- Isolated installation: `dependency-cruiser@18.7.2` and `typescript@5.9.3`, Node 26.12.0. Root manifests and lockfiles are unchanged.
- Policy/configuration: [cruiser.config.mjs](poc/cruiser.config.mjs). Inputs and assertions: [cases.mjs](poc/cases.mjs), [run.mjs](poc/run.mjs). Portable results: [evidence.json](poc/evidence.json).

## Reproduce

Run from the repository root after building the existing domain/shared packages. Choose a fresh temporary install directory:

```sh
mkdir -p /tmp/mdt-279-cruiser
printf '%s\n' '{"private":true,"type":"module","dependencies":{"dependency-cruiser":"18.7.2","typescript":"5.9.3"}}' > /tmp/mdt-279-cruiser/package.json
bun install --cwd /tmp/mdt-279-cruiser
bun run build:domain-contracts
bun run build:shared
/tmp/mdt-279-cruiser/node_modules/.bin/depcruise frontend/src --config docs/CRs/MDT-279/poc/cruiser.config.mjs --output-type json > /tmp/mdt-279-graph.json
node docs/CRs/MDT-279/poc/run.mjs /tmp/mdt-279-cruiser /tmp/mdt-279-results
bun docs/CRs/MDT-279/poc/compare-current.ts > /tmp/mdt-279-current.json
```

The fixture runner consumes `summary.advisedExitCode` in JSON reports: valid fixtures must have no violations; forbidden fixtures must fail validation with the expected rule, source and target. It exits nonzero on a mismatched expectation. JSON reporting's process exit alone is not the validation verdict.

Before/after graphs use the same final configuration and CLI arguments. The before checkout is `git archive 66da8642 frontend package.json` extracted into `/tmp/mdt-279-baseline`, with `node_modules`, `shared` and `domain-contracts` linked to the same built dependencies. Run the identical graph command there with the configuration's absolute path. `preserveSymlinks` keeps boundary paths comparable across the two roots.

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

The only new production module is `useBoardTicketMoves.ts`. Board's runtime toast/domain-status imports move into it. New edges are Board → move hook, and move hook → toast, ticket types, existing position helper, domain statuses and React. Two edges are removed and six added; the full typed delta is in the evidence file. No other frontend edge changes.

Board still imports `useProjectManager` for the standalone adapter. A file-level graph cannot prove that controlled rendering does not execute that hook; the resource-lifecycle tests establish this separately.

Setup corrections were verified before accepting results: the first isolated install lacked TypeScript and scanned only one JS file; it is discarded. Explicit package export conditions resolved Mermaid's import-only entry point. Preserving symlinks and excluding generated styleguide bundles removed checkout/build noise. No unresolved package was hidden with a policy exception.

## Comparison and decision

[compare-current.ts](poc/compare-current.ts) invokes the existing exported checker unchanged, first with defaults and then explicit frontend aliases. It does not implement another analyzer.

- The existing production scan excludes frontend. Its default `@/` mapping silently resolves the alias fixture to `server/value.ts`; supplying frontend aliases fixes that edge.
- With corrected aliases, the current API catches runtime cycles and both unresolved cases, and correctly accepts the type-cycle fixtures.
- It still accepts nine forbidden frontend ownership/purity cases, including transitive barrels and literal dynamic reverse dependencies. Scanning frontend and fixing aliases alone do not provide the trial's coverage. Adding a generic reachability policy engine would enlarge the custom checker.
- Dependency-cruiser demonstrates the additional coverage through configuration and reproducible fixtures, with no unexplained real-graph gap. This meets the ticket's adoption rubric.

For a future frontend gate, make its configuration the single owner of these graph policies and retire the equivalent route-import ESLint restrictions when replacement validation/CI is proven. Keep backend capability/package rules in the current checker until separately evaluated; do not duplicate those policies here. This consolidation is a rollout prerequisite, not implemented current-state enforcement.

Current ESLint, module checks, exception inventories and CI remain unchanged. No broader tool comparison or further experiment is required for MDT-279.

Primary references: [dependency-cruiser](https://github.com/sverweij/dependency-cruiser), [configuration options](https://github.com/sverweij/dependency-cruiser/blob/main/doc/options-reference.md), [rules](https://github.com/sverweij/dependency-cruiser/blob/main/doc/rules-reference.md), [Deptrac concepts](https://deptrac.github.io/deptrac/concepts/).
