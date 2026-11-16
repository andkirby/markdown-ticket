# MDT-285 implementation evidence

Original baseline: `ef365ae4`; scope and preservation contract: [plan](plan.md).
The full project-navigation delivery remains owned by this ticket; MDT-286 stays
superseded and completed epic children retain their original evidence/status.

## Outcome

- Initial load and preference refresh consume one pure default/validation/accent
  migration/backend-browser merge policy. Project-state sanitization stays pure.
- The existing selector hook owns one access-qualified lifetime for acquisition,
  sync listeners and queued writes. Usage, favorite and accent commands share one
  project-entry update/persist/broadcast path instead of four repeated bodies.
- Browser preference I/O and the two existing event contracts have explicit
  owners. SettingsModal, ProjectAccents and useBackendConfig import those owners
  directly, without depending on the React state hook. Storage keys, JSON shapes,
  request count/endpoint, 300ms debounce and the hook return contract are retained.
- `usePinActions` owns live project-qualified metadata, ticket activation and
  unpin delivery. The shell consumes its capabilities directly through PinRail;
  usePins retains state/persistence/write gating. No pin action crosses
  ProjectOverlays, so its interface and lifetimes remain unchanged.

Initial-load failure still resets to defaults/empty state; refresh failure keeps
the last good backend values and applies current browser appearance overrides.
The existing selector instance remains the writable authority; no cache, store,
provider, generic controller, server/auth/schema change or new event bus is added.

Rendered Settings/ProjectAccents branches are byte-identical to the baseline.
Route rendered branches are identical after substituting the three PinRail
callback bindings; DOM, selectors, providers and route-hook ordering are retained.
The benefit is coherent ownership, less repeated command/policy wiring and direct
lifecycle proof. This is not a claim of measured runtime performance improvement.

## Separate lifecycle correction

Commit `b2f88238` corrects three existing access-lifetime defects before selector
consolidation: a queued POST after access is disabled; a departed refresh restoring
visibleCount 99 over reset 7; and an older refresh restoring 99 over a newly enabled
owner lifetime's 12. The original real-hook run passes four cases and fails these
three (41 assertions). The minimal correction passes all seven (39 assertions).
It invalidates departed refresh callbacks and cancels the pending timer on access
change. The broader refactor preserves that corrected behavior.

Initial attempts included five-second runner/async query timeouts and an
interrupted combined selector run; none were accepted as passing evidence. The new
lifecycle file uses a 20-second async allowance and the focused runner allows 60
seconds, preserving its expected values. Explicit test typing also caught Bun's
extended fetch signature and an ES2022 array helper; the fixture uses a typed
transport mock and ES2020 indexing before accepting its type check/commit. No
existing unit assertion or browser spec was changed, skipped or deleted.

## Metrics and retained debt

File-level `ts-metrics --json --all frontend/src`, unchanged repository thresholds:

| Production artifact | Original MI / CC / CoC | Final MI / CC / CoC | Zone |
| --- | --- | --- | --- |
| `useSelectorData.ts` | 18.28 / 39 / 91 | 28.88 / 20 / 55 | Existing RED |
| `selectorPreferences.ts` | — | 44.13 / 12 / 13 | Green |
| `selectorState.ts` | — | 47.88 / 8 / 17 | Green |
| `selectorBrowserPreferences.ts` | — | 61.47 / 3 / 2 | Green |
| `selectorEvents.ts` | — | 66.11 / 2 / 1 | Green |
| `ProjectRouteHandler.tsx` | 18.32 / 27 / 43 | 19.29 / 25 / 38 | Yellow |
| `usePinActions.ts` | — | 51.9 / 3 / 5 | Green |
| `SettingsModal.tsx` | 8.76 / 50 / 111 | 8.76 / 50 / 111 | Existing RED; import only |
| `ProjectAccents.tsx` | 23.71 / 18 / 35 | 23.69 / 18 / 35 | Yellow |
| `useBackendConfig.ts` | 32.4 / 13 / 35 | 32.4 / 13 / 35 | Yellow; import only |
| Combined changed/new production | — / 147 / 315 | — / 154 / 312 | Includes the separate cleanup correction and every added module |

All five new production modules are green; the frontend red-file inventory is the
same 26 files before/after. Selector orchestration remains existing debt at CoC
55, despite the reduction from 91. Function boundaries increase combined CC by
seven; combined CoC decreases by three against the original unfixed baseline.
Most existing decisions are preserved or relocated, rather than eliminated.

New test-file metrics use the same `tsg --stdout metrics` engine with an isolated
config extending frontend's config and explicitly including the three tests
(production tsc excludes them). Repository thresholds are unchanged:

| Test artifact | MI / CC / CoC | Zone |
| --- | --- | --- |
| `useSelectorData.lifecycle.test.ts` | 33.41 / 3 / 0 | Green |
| `selectorPolicy.test.ts` | 43.06 / 1 / 0 | Green |
| `usePinActions.test.tsx` | 43.71 / 1 / 0 | Green |

## Acceptance and verification

| Criterion | Executed evidence |
| --- | --- |
| AC-1 | Shared baseline, actual caller, authoritative state, ordering, exact mutation paths and owner-document impact are recorded in the plan before structural moves; the separate correction retains its original RED proof |
| AC-2 | Initial load/resync consume the same pure preference resolver; existing selector cases plus new policy/lifecycle cases cover invalid fields, legacy accent migration, browser-only precedence and distinct failure paths |
| AC-3 | Seven real-hook lifecycle cases cover initial/resync failure, latest-write coalescing and broadcast, unmount cleanup, access disable, delayed initial/refresh completion and disable/re-enable; existing command/storage tests remain green |
| AC-4 | Six pin-action cases use the real router to verify project-qualified live metadata, same/cross-project and missing targets, activation from ticket/Documents/reader routes, complete-source Back and permission-preserving unpin delegation; existing pin/browser cases pass |
| AC-5 | One consumed command/action owner per concern, unchanged selector return contract and existing state/capability owners; source comparison verifies rendered branches and the four route-hook order; ProjectOverlays is unchanged |
| AC-6 | Shared frontend baseline 1,446 → 1,477 passed; the same 55 browser cases pass before/after; 31 tests added, with no prior test/spec edited, skipped or deleted |
| AC-7 | All 13 changed/new TS files measured/reviewed; five new production modules green and red set unchanged; types, lint, full build, graph scan/fixtures and owner-document checks pass; unchanged Knip findings are separate |

| Command / observation | Result |
| --- | --- |
| `bun run fe:test` original baseline | 1,446 passed / zero failed; 3,280 assertions, 142 files; 91.24 seconds |
| `bun run fe:test` final | 1,477 passed / zero failed; 3,361 assertions, 145 files; 43.23 seconds |
| Focused selector, lifecycle, policy, pin actions and backend-config tests (`bun test --isolate --timeout 60000` on the five files) | 75 passed / zero failed; 271 assertions; 6.72 seconds |
| Shared browser command in the plan, via isolated `bun run test:e2e -- … --workers=1` | Original: 55 passed, 2.2 minutes; final: 55 passed, 1.3 minutes |
| `bun run build:all` | Passed: domain/shared/server/MCP/CLI/cloud/frontend and production styleguide |
| `bun run validate:ts` | Passed: 13 changed/new TS files selected |
| `bun run validate:ts:all` after build | Passed: all six configured projects |
| `bunx tsc --noEmit -p /tmp/mdt-285-evidence/tsconfig.tests.json` after build | Passed: all three new tests explicitly included |
| `bun run lint:frontend` and scoped lint | Passed, zero warnings |
| Contracted TSX semantic classes | Passed using the installed `agent-commit-hooks-v0.5.0` checker; rendered classes remain unchanged |
| `bun run check:frontend:modules` after build | 371 modules / 1,343 dependencies / zero violations; original graph 366 / 1,326 |
| `bun run test:frontend:modules` | 76 passed / zero failed; 595 assertions |
| `bun run check:modules` | 312 sources / 1,180 resolved edges / zero violations or exact exceptions |
| Markdown contract, local links, whitespace and owner reconciliation | Passed for the seven changed documents; final scope includes new/untracked task files and preserves unrelated changes |

`bun run knip` still reports the two existing findings already recorded by
MDT-282/283/284: `validETag` in shared release discovery and `CRFileContent` in MCP
section storage. Their sources and Knip configuration are unchanged. No new
finding or whole-repository green claim is introduced by the scoped checks.

## Scope and retained artifacts

Raw logs, the test-inclusive type config, source manifests and metrics remain
local under `/tmp/mdt-285-evidence/`; no PoC or generated log tree is committed.
Current ownership is reconciled in route architecture, MDT-129 architecture and
the pin-rail surface. MDT-168 refresh and MDT-248 reader contracts remain true.
The correction is `b2f88238`; selector policy/lifecycle/contracts are committed as
`f85b8fe7`; pin integration and final tracking form the final focused commit.
Unrelated Board/Settings design, STYLING, ideas and MDT-278/280 work are preserved.
No live development server is restarted or deployment performed.
