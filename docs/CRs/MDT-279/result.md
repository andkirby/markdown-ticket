# MDT-279 implementation evidence

Baseline: `66da8642`; implementation commit: `08fb7dd1`. Scope/ownership decisions: [plan](plan.md). Experiment and recommendation: [dependency-cruiser](dependency-cruiser.md).

## Delivered behavior and architecture

- Controlled Board consumes its caller's project, tickets, loading, error, refresh and awaited mutation. Explicit null/empty state remains controlled. Its props union rejects partial project-data ownership.
- Standalone Board has one existing project manager and uses that manager's awaited `updateTicket`. The previous fire-and-forget wrapper could not report rejection to Board; awaiting the real mutation fixes that wiring without changing shared hook semantics.
- One focused `useBoardTicketMoves` hook owns temporary pending intent and reuses the existing position ledger. Project-keyed content and per-ticket intent identity prevent old-project/older-write settlement from changing current presentation.
- Controlled sorting is derived directly at every reader. Caller interactions go upstream; only unsupplied preferences use Board's existing local storage slot. No new store, context/provider framework, persistence format or visual redesign.
- The route's existing data manager remains the reconciliation/SSE authority. Auth, route-hook order, view persistence owners, DOM/selectors and DnD hierarchy remain intact. Other roadmap refactors are excluded.

## Acceptance map

| Criteria | Evidence |
| --- | --- |
| AC-1 | Before/after owner map and caller inventory in the plan. Production caller remains ProjectView; omitted selection is standalone and explicit null is controlled. |
| AC-2 | Controlled manager spy stays at zero across rerenders. Real-hook Strict Mode test observes zero project reads and zero event listeners; null/empty and reconnect remain empty. Writable drop once; unchanged/read-only zero. |
| AC-3 | Real standalone lifecycle: one discovery/config/ticket load, one ticket listener and one reconnect listener; switching/reconnect works and unmount releases all. Successful hold ledger round trip passes against both baseline and final code. Awaited standalone rejection rolls back pending presentation. |
| AC-4 | Controlled columns and swimlane sort readers change synchronously before timer flushing, with no storage write; controls call upstream. Standalone sort ordering persists across remount. |
| AC-5 | Pinned isolated trial, 19 fixture results, scope/exclusions and before/after graph in the experiment report and portable evidence JSON. |
| AC-6 | Unchanged production route restrictions, module checker, exception inventories, CI, manifests and locks. Frontend lint, eight route import probes and module checks pass. |
| AC-7 | Per-file metrics below; Board exits red, no new production/helper/test artifact is red. Existing ProjectView debt remains unchanged in CC/CoC. |
| AC-8 | Zero experiment graph violations before/after, explicit two-removed/six-added edge delta. Permanent exception inventories unchanged. No policy baseline or broad violation suppression. |
| AC-9 | Baseline characterization/browser results and final checks below. All existing tests/assertions retained. Added controlled A/B/A failure isolation, older-write rejection, real old-project PATCH response, confirmation settlement, denied writes and ledger cases. |
| AC-10 | Route architecture now documents the verified controlled/standalone integration. The experiment report clearly separates future rollout from current enforcement. |
| AC-11 | Experiment fits four-hour budget; justified scoped frontend adoption recommendation. Neither adoption rollout nor roadmap rows 2–5 is required or implemented. |

## Executed checks

Logs/graphs are retained locally under `/tmp/mdt-279-evidence/`; these tables are the durable results. All successful commands below exited zero unless explicitly noted.

| Check | Baseline | Final |
| --- | --- | --- |
| `bun run fe:test` | 1,399 pass, zero fail; 138 files | 1,417 pass, zero fail; 140 files; 3,144 assertions |
| `bun test --isolate frontend/src/components/Board.ownership.test.tsx frontend/src/components/Board.lifecycle.test.tsx` | Six preservation cases pass before production changes. Three original ownership/sort/isolation targets fail as expected. | 18 pass, zero fail; 67 assertions |
| Real standalone selection/reconnect and hold ledger cases in baseline archive | Two pass against `66da8642` with the same test assertions | Included in final 18 |
| Four named E2E specs through `bun run test:e2e -- …` | 37 pass | 37 pass; final serial run 50.7 seconds |
| `bun run lint:frontend` | Existing preparation baseline green | Pass, zero warnings |
| `bun run validate:ts` | Existing preparation baseline green | Pass; full package/frontend compilation also passes |
| `bun run build:all` | Existing preparation baseline green | Pass |
| `bun run check:modules` | 312 sources / 1,180 edges / zero violations or exceptions | Same counts, pass |
| `bun run test:modules` | Existing checker unchanged | 10 pass, zero fail |
| ESLint API route-rule probes | Existing restrictions unchanged | Seven forbidden import forms rejected, one valid import allowed |
| Dependency-cruiser fixture runner | Isolated trial | 19 expectations pass, zero mismatches |
| Semantic-class checker on all changed production TSX | No style changes planned | Pass |
| Markdown lint and local links | Ticket preparation passed | Five Markdown files pass; 31 local links exist |

Browser files: `board/drag-drop.spec.ts`, `board/board-filter.spec.ts`, `board/swimlane-board.spec.ts`, `navigation/view-mode-switcher.spec.ts` under `tests/e2e/`.

A parallel build/browser rerun failed before tests started because the build temporarily replaced domain-contract package output during styleguide startup. The completed build and serial browser rerun resolve this orchestration race; no source change or weakened test was used.

`bun run knip` exits **1** for two untouched existing findings: `validETag` in `shared/services/release-discovery/provider.ts` and exported type `CRFileContent` in `mcp-server/src/services/SectionManagement/SectionRepository.ts`. It reports no new frontend finding. Existing configuration hints also remain. This is not a clean repository-wide Knip claim.

## Metrics at file granularity

Existing `ts-metrics` configuration, production file-level MI / CC / CoC:

| File | Before | Final | Final zone |
| --- | --- | --- | --- |
| Board.tsx | 11.43 / 42 / 108 | 17.07 / 32 / 37 | Yellow |
| useBoardTicketMoves.ts | New | 38.35 / 19 / 44 | Yellow |
| ProjectView.tsx | 20.75 / 35 / 64 | 20.55 / 35 / 64 | Existing red |
| ProjectRouteHandler.tsx | 18.55 / 27 / 43 | 18.32 / 27 / 43 | Yellow |
| Board.ownership.test.tsx | New | 25.72 / 1 / 0 | Green |
| Board.lifecycle.test.tsx | New | 31.88 / 11 / 11 | Green |

Production command: `ts-metrics --json --all <the four changed production paths>`. The normal frontend tsconfig excludes tests; test metrics use the same underlying `tsg --stdout metrics` engine with a temporary config extending frontend/tsconfig.json, including the two tests and clearing its excludes. Dependency-file metrics are not substituted for the named test files.

`ts-metrics --json --red frontend/src` reports 27 baseline red files and 26 final red files (exit 2 denotes existing debt). The baseline archive uses the identical `.ts-metrics.rc`. No new red module is introduced. Total Board-plus-helper CC is 51 versus Board's original 42; total CoC is 81 versus 108. The payoff is the removed lifecycle and explicit ownership, supported by resource/behavior tests, not merely moving a metric between files.

## Review and boundaries

- All existing assertions are preserved; tests are additions. No production file outside Board, ProjectView and the route's narrow capability wiring changes; the only new production module is the consumed move hook.
- Architecture documentation describes actual ownership; event-system/auth contracts are unchanged. The dependency report records proposed policy ownership separately from current CI.
- Root dependency files, permanent checks/exceptions and unrelated dirty design/styling/ideas/MDT-278/280 work remain outside the commits.
- Permanent frontend enforcement and the four roadmap refactors remain separate work. Computed dynamic imports and external package internals are explicitly outside the static graph proof.

Finalization: all AC-1–11 have supporting evidence; implementation commit hooks passed, including their scoped Knip check. The separate full Knip limitation above remains explicit. Completion documentation and trial artifacts are committed separately from production code.
