# MDT-283 implementation evidence

Baseline: `1ed1ac10`; preservation and mutation contract: [plan](plan.md).

## Outcome

`useReaderSourceSession` is the production boundary for route-qualified ticket
acquisition, repository main loading/cancellation, project reference persistence
and main-history lifetime. It consumes the existing realtime/history/session
models and fetch/parser. Its reference discard command clears both durable and
live state for the selected project.

TicketViewer applies navigation, selection, promotion and scroll and retains its
layout, keyboard/focus, disclosure and rendering responsibilities. Its rendered
JSX is byte-identical to the baseline. No cache, global store, provider, DOM
wrapper, storage format, transport or dependency policy was introduced.

The benefit is a cohesive owner and directly testable lifecycle wiring. Combined
production cognitive complexity remains 388; this extraction does not delete the
host's remaining complexity or justify a broader controller refactor.

## Acceptance

| Criterion | Executed evidence |
| --- | --- |
| AC-1 | Baseline, sole production caller, state owners, relative source/session effect order and exact paths recorded before production edits in the plan |
| AC-2 | One consumed coordinator; existing `useTicketRealtime`, `useSidePane`, project store and `useMainPaneHistory` remain authoritative; final diff contains no new store/controller framework |
| AC-3 | 15 real-coordinator tests cover route qualification, delayed ticket/repository success/failure, project changes, unmount, independent main/reference lifetime, hidden hydration, discard and bounded persistence; unchanged browser journeys cover promotion/Back, hand-off, bilateral delivery, scroll and keyboard behavior |
| AC-4 | Frontend 1,417 → 1,432 passed; browser 50 passed plus the same two pre-existing pin-reordering failures before and after; no existing assertion/test was changed, skipped or deleted |
| AC-5 | New production coordinator is green; all changed/new TS files measured below; frontend red inventory remains the same 26 files |
| AC-6 | Frontend graph/fixtures, module scan, changed/full types, explicit new-test types, frontend lint, full build and owner-document checks pass; unrelated existing Knip findings are recorded separately |

## Verification

| Command / observation | Result |
| --- | --- |
| `bun run fe:test` baseline | 1,417 passed / zero failed; 3,144 assertions, 140 files |
| `bun test --isolate frontend/src/components/TicketViewer/useReaderSourceSession.test.tsx` | 15 passed / zero failed; 55 assertions |
| `bun test --isolate frontend/src/components/TicketViewer/TicketViewer.test.tsx frontend/src/components/TicketViewer/reader-uat.test.tsx` | 26 passed / zero failed; 92 assertions |
| `bun run fe:test` candidate | 1,432 passed / zero failed; 3,199 assertions, 141 files |
| `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts tests/e2e/ticket/reader-document-navigation.spec.ts --workers=1` | Baseline and candidate: 50 passed, two failed, exit 1; identical failed scenarios and assertions below |
| `bun run check:frontend:modules` | 364 modules / 1,320 dependencies / zero violations |
| `bun run test:frontend:modules` | 76 passed / zero failed; 595 assertions |
| `bun run check:modules` | 312 sources / 1,180 resolved edges / zero violations or exact exceptions |
| `bun run validate:ts` | Passed: frontend, all three changed/new TS files selected |
| `bun run validate:ts:all` after build | Passed: all six configured projects |
| New-test TypeScript check | Passed with an isolated config extending frontend's config and explicitly including the test (normally excluded from production tsc) |
| `bun run lint:frontend` and scoped lint | Passed, zero warnings |
| `bun run build:all` | Passed, including domain/shared/server/MCP/CLI/cloud/frontend and bundled production styleguide |
| Contracted TSX semantic-class check | Passed using the installed `agent-commit-hooks-v0.5.0` checker |
| Markdown, local references, whitespace and owner-claim reconciliation | Passed for changed documents; exact scope reviewed including new/untracked files |

## Known failures and execution corrections

The browser command remains red on two MDT-248 pin-editor cases in both runs:

1. `reader_pinned_documents_drag_reorder`: Save pins remains disabled after native
   drop (`toBeEnabled`).
2. `reader_pinned_documents_settings`: the first path remains `requirements.md`
   rather than changing to `tasks.md` after drag (`toHaveValue`).

These failures precede the refactor, concern the separately pending UAT r21 pin
editor, and are outside the production/test mutation boundary. All 41 side-pane
scenarios and the other nine navigation scenarios pass in both runs. This child
does not close MDT-248 or claim its human/native drag acceptance.

Full `bun run knip` reproduces the two known findings already recorded by MDT-282:
`validETag` in shared release discovery and `CRFileContent` in MCP section storage.
Their files and Knip configuration were not changed. No whole-repository green
claim is made from the scoped checks or commit hooks.

The first full type check overlapped `build:all` cleaning generated domain output
and temporarily failed MCP module resolution. After the build completed, the
serialized full type check passed all six projects. The first new-test attempt
also exposed an incorrect test-only schema import; it was corrected to the public
domain-contracts export before accepting any test result. The frontend skill's
manual semantic-check path omitted the installed hook version suffix; discovery
located the existing v0.5.0 checker, which passed without source changes.

## Metrics and retained debt

File-level `ts-metrics --json --all` with the repository thresholds:

| Artifact | Baseline MI / CC / CoC | Candidate MI / CC / CoC | Zone |
| --- | --- | --- | --- |
| `TicketViewer/index.tsx` | 0 / 228 / 388 | 0 / 218 / 364 | Existing RED |
| `useReaderSourceSession.ts` | — | 38.28 / 11 / 24 | Green |
| Combined production | — / 228 / 388 | — / 229 / 388 | One added function boundary; cognitive complexity is relocated |
| `useReaderSourceSession.test.tsx` | — | 27.65 / 16 / 3 | Green |

The new test is excluded by production tsconfig. Its metrics were obtained with
the same `tsg --stdout metrics` engine and an isolated test-inclusive config;
production thresholds were applied unchanged. The global red-file set is identical
before/after (26 → 26). The host's navigation, scroll, keyboard, layout and render
responsibilities remain existing debt outside this bounded source/session split.

## Scope and retained evidence

Three TS files change: the existing host and one new coordinator/test. Normative
ownership pointers change in route architecture, MDT-248's current ownership table
and the side-pane host integration row. MDT-283 and its parent record delivery;
MDT-248's acceptance/tasks and historical rounds stay with their existing owner.

Raw logs, source manifest, isolated test config and metrics are retained locally
under `/tmp/mdt-283-evidence/`; this result preserves the durable commands/counts,
failure comparison and limitations. Unrelated design, STYLING, ideas and MDT-278/280
work remain untouched. No live development server was restarted.
