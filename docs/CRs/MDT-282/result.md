# MDT-282 rollout evidence

- Source baseline: `3e608d01`; epic/ticket organization: `46ad333f`.
- Parent: [MDT-281](../MDT-281-frontend-architecture-ownership.md); scope: [plan](plan.md).
- Delivery: permanent frontend dependency validation, not a frontend runtime refactor.

## Delivered

- `.dependency-cruiser.cjs` is the single permanent frontend graph-policy owner. Root development tooling pins the trial's dependency-cruiser 18.7.2 and uses Bun 1.3.14.
- `check:frontend:modules` invokes the explicit local CLI file under Bun and validates the real graph with the upstream error reporter, so violations fail the process. `test:frontend:modules` exercises the actual configuration and package command.
- The root aggregate check includes the frontend scan before the existing decoder check. The boundary workflow builds domain/shared output and runs both new commands before its unchanged backend/decoder/Knip steps.
- The duplicate route-hook ESLint block is removed after 50 direct-import cases, including nested hook files, were confirmed against the old rule and passed the replacement. The global relative-shared restriction remains tested.
- Two concrete pure modules are declared; no blanket utils classification or frontend exception baseline. Framework/I/O, transitive/barrel, type-ownership, runtime-cycle and unresolved-target policies have executable evidence.
- Knip explicitly recognizes the configuration as an entry point; no dependency-ignore exception was added.
- MDT-279's experiment remains historical, with a link to the rollout. Current contracts and commands live in the route architecture and script inventory.

## Acceptance evidence

| Criterion | Result |
| --- | --- |
| AC-1 | One permanent configuration; no parallel route-policy definition or new exception inventory. |
| AC-2 | 19 original trial cases + 50 former ESLint cases + six additional framework/I/O/asset/export cases; one retained shared-import test. Evidence is a 74-test full pass plus two nested-hook regressions after the final recursive-scope extension. |
| AC-3 | Every graph fixture runs JSON analysis and the actual package command, with Node blocked in its PATH. Forbidden cases assert process exit 1 and rule diagnostics; valid cases assert exit 0. |
| AC-4 | Real scan passes: 363 modules / 1,315 dependencies, zero violations. Frontend/shared aliases, Mermaid package exports and asset leaves are exercised. |
| AC-5 | Workflow YAML, build ordering, pinned dependency and aggregate command verified. The new CI sequence passes from a clean isolated checkout. |
| AC-6 | The global shared-import restriction, backend/decoder implementations and exception inventories remain unchanged. Existing decoder diagnostics reproduce byte-for-byte against baseline. |
| AC-7 | Root/frontend types, tooling/frontend lint, frontend tests, module/decoder fixture suites, frozen install and build prerequisites pass. Existing repository-wide failures are separated below. |
| AC-8 | Route architecture and script inventory name the permanent owner; the historical experiment points here. Markdown and local-link validation are recorded at finalization. |

## Executed checks

- Local logs: `/tmp/mdt-frontend-epic/`; clean candidate checkout: `/tmp/mdt-frontend-epic-clean/`; unchanged source baseline: `/tmp/mdt-frontend-epic-baseline/`.
- The clean checkout contains archived baseline source plus the candidate tooling/configuration files. It has its own frozen installation and compiled domain/shared output; it does not reuse the working checkout's node_modules or generated build output.

| Command / observation | Result |
| --- | --- |
| `bun install --frozen-lockfile` in clean candidate | Exit 0; Bun lock unchanged by installation |
| `bun run build:domain-contracts` and `bun run build:shared` in clean candidate | Both exit 0 |
| `bun run check:frontend:modules` in working and clean candidate | Exit 0; 363 modules / 1,315 dependencies; zero violations |
| `bun run test:frontend:modules` in clean candidate | 74 pass / zero fail; 579 assertions; exact package command with Node blocked; 384.79 seconds under host load |
| `bun test scripts/check-frontend-boundaries.test.ts -t 'nested hook'` after recursive-scope extension | Two pass / zero fail; 16 assertions; current full suite contains 76 cases |
| Recursive-scope parity probe | The only policy delta expands hook-source matching to subdirectories. All 73 original graph fixtures retain identical source-role matches/captures; other configuration is identical. Existing full-suite evidence is reused for unchanged cases. |
| Original ESLint parity probe against baseline | 50 formerly forbidden import/type/re-export cases rejected, including the two nested cases |
| `bunx tsc --noEmit` and `bun run --cwd frontend tsc` | Exit 0 |
| Scoped tooling/config ESLint with `--max-warnings 0`; `bun run lint:frontend` | Exit 0 |
| `bun run fe:test` | Exit 0; 1,417 pass / zero fail; 3,144 assertions |
| `bun run check:modules` | Exit 0; 312 sources / 1,180 edges / zero violations or exact exceptions |
| `bun run test:modules` | Exit 0; 10 pass / zero fail |
| `bun run test:boundaries` | Exit 0; 46 pass / zero fail; 98 assertions |
| Workflow parse, command ordering, aggregate inclusion and version pin | Pass |

## Existing failures and proof limits

- `bun run check:boundaries` exits 1 on both baseline and candidate with identical output: 25 unvalidated diagnostic groups and 27 stale exception entries in untouched backend/shared/MCP code. The decoder checker and its inventory were not edited to hide this debt.
- `bun run knip` exits 1 for the same two existing findings: `validETag` in shared release discovery and `CRFileContent` in the MCP SectionRepository. No new unused dependency or frontend finding remains; existing configuration hints remain.
- The full aggregate check/whole boundary workflow is therefore not claimed green. The new frontend steps are proven locally and in a clean checkout. Remote GitHub execution has not been triggered; no push/deployment was requested.
- Final process testing exposed Node fallback when Bun launches a bare binary name. The command now uses an explicit local CLI file; package-command fixtures hide Node to prevent this portability regression. Initial interrupted slow runs are not counted as final verification.
- No task change touches frontend runtime TS/TSX, CSS or backend runtime source. Browser tests were not rerun for this tooling-only change; the frontend unit/lifecycle suite was rerun.
- Static dependency graphs do not prove effect ordering, controlled-state authority, computed dynamic import targets or external package internals. Existing lifecycle tests and review remain necessary.
- Bun is the repository's package manager and the CI frozen-install source of truth. The pre-existing npm lock is not regenerated as an unrelated package-manager migration.

## Epic status and scope review

- MDT-279 and MDT-282 are implemented children of MDT-281.
- MDT-283 reader sessions, MDT-284 document navigation, MDT-285 selector persistence and MDT-286 route pin actions remain Proposed; each depends on the permanent frontend guardrail child.
- The epic remains open/Approved according to MDT's usable-epic rule; child status records progress. Existing MDT-248 reader acceptance is preserved and remains separately owned.
- Unrelated dirty design, styling, ideas and MDT-278/280 work remain outside the commits. No server restart, global state library, custom graph engine or broader backend checker migration was introduced.

Finalization: Markdown validation covers 12 documents; 43 local links exist. The exact staged scope is checked before committing the rollout.
