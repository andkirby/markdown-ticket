# MDT-284 document-selection implementation plan

Baseline: `d2e98b84`; scope and acceptance: [ticket](../MDT-284-document-navigation-ownership.md).

## Preflight and sequence

The user requested the next epic child. MDT-282 dependency readiness passes.
`ProjectView` is the sole production caller of DocumentsLayout; it supplies project
identity and `canWrite`. The host has 1,058 lines, file-level MI 0.95 / CC 87 /
CoC 208. URL initialization, selection, deletion fallback and realtime preview
state are mixed with favorites, settings, sorting and panel composition.

Executed baseline: `bun run fe:test` passes 1,432 tests / zero failures (3,195
assertions, 141 files). The seven document browser specs below pass all 26 cases.
New real-host characterization tests pass nine existing-behavior cases and expose
three failing pending-deletion cases: another selection is replaced by the old
fallback; an old project's path is written under the new project's URL; and a
completion after unmount still changes URL/history/recents.

These regressions violate the ticket's explicit pending-navigation/project
isolation criterion and the existing rule that non-current document updates must
not interrupt reading. Correct them as S0 before claiming a preservation baseline.
S1 is a GREEN-to-GREEN structural refactor of that corrected behavior. The guard
correction and extraction get separate commits and evidence.

## Ownership and design

| Concern | Existing authority / preservation |
| --- | --- |
| Eligible tree | `useDocumentTree` / `DocumentTreeReader`; do not replace discovery, access verification, cache, request deduplication or favorite enrichment |
| Selection transitions | New colocated `useDocumentSelection`; one selected physical path, URL initialization, explicit activation, selected-file deletion/update and reconnect handling |
| URL path checks | Move the existing lexical checks into a small colocated helper, retaining decoding, warnings, rejection and normalization; backend authorization is unchanged |
| Filename groups | Existing `documentFilenameTabModel` remains authoritative for grouping/fallback; retain root-first and sorted-sibling semantics |
| Favorites / recents / sort | Existing services/config helpers and host preference state; a selection callback retains the current recent-document write and preference reload |
| Presentation / configuration | DocumentsLayout retains filters, panel settings, favorites mutations, path configuration, page title and rendering; no layout/provider/store changes |

The transition hook consumes existing refresh and activation/error callbacks. It
does not acquire another tree, write favorites/configuration, or invent a new
document cache. State and callback responsibilities form the boundary, not the
goal of reducing the original file's metric score.

S0 uses a lightweight identity token qualified by project, route source and
selected path, plus its mounted lifetime. A delayed deletion result may select a
fallback or mark deletion only while that token is current and active. This also
rejects A → B → A stale intent without changing discovery or public routing.

S1 preserves the selected-path/reset effect before URL initialization and realtime
subscriptions. Keep route-over-query precedence, zero-delay URL initialization,
existing URL encoding/history pushes (including repeat activation), transient
status timing, and selection-side recent writes. Settings/favorite errors retain
their existing host owner. Read-only file activation stays available while write
controls and mutations remain gated by the host.

## Allowed mutations and artifacts

- S0 production: `frontend/src/components/DocumentsView/DocumentsLayout.tsx` only,
  limited to selection-lifetime qualification of delayed fallback completions.
- S0 tests: new `DocumentsLayout.selection.test.tsx`, exercising the real host,
  router, event subscription, filename model and browser preference helpers.
  Presentation and discovery/content I/O are controlled test seams.
- S1 production: the same host plus new colocated `useDocumentSelection.ts` and
  `documentSelectionPath.ts`. Reuse all existing tree/model/config services.
- Normative documents: current module/state ownership in
  `docs/CRs/MDT-162/architecture.md`, and ownership/source pointers in
  `docs/design/surfaces/documents-view-navigation.spec.md` and
  `docs/design/surfaces/documents-view-file-updates.spec.md`.
- Tracking: MDT-284 ticket, MDT-281 delivery/checklist, this plan and `result.md`.
- Raw logs, comparison metrics and optional temporary test configs live under
  `/tmp/mdt-284-evidence/`. No second `.refactoring/` evidence tree or committed PoC.
- Preserve unrelated board/Settings/STYLING/idea and MDT-278/280 work. No dependency,
  lockfile, server, auth, reader, favorite-persistence or styling changes.

Documentation impact: UPDATE_REQUIRED. The three owners currently locate selected
document coordination and subscriptions in the host; point them to the consumed
transition hook while retaining the existing user-visible contracts.

## Acceptance and verification

- AC-1: record callers, owners, effect order, original baseline and exact paths in
  this plan before production edits. Retain the three RED race reproductions.
- AC-2: review the consumed hook/interface and complete diff for a single selection
  authority, no new acquisition/store/controller framework and no unrelated moves.
- AC-3: real-host tests cover path/query precedence, encoding/rejection, repeated
  activation, browser Back, selected/non-selected events, grouped/no-group fallback,
  project changes/unmount and read-only activation. Preserve recent/favorite/sort
  formats and owners. Add directly relevant race cases when needed.
- AC-4: S0 closes the three RED cases, then rerun the 26 browser cases to establish
  S1's green baseline. After extraction rerun real-host tests, full frontend tests
  and the same browser cases without weakening any assertion.
- AC-5: measure changed/new production and tests at file granularity; compare
  combined complexity and the frontend red set. New production modules must remain
  outside red; report retained host debt and any relocation honestly.
- AC-6: frontend graph scan and policy fixtures, changed/full types (explicitly
  include tests excluded by production tsconfig), frontend lint and semantic-class
  check, full build, owner-document Markdown/local links and final scope review.
  Run type checks after builds that clean generated contracts, not concurrently.

Browser command (baseline, S0 and S1): `bun run test:e2e --
tests/e2e/documents/view.spec.ts tests/e2e/documents/path-style-routing.spec.ts
tests/e2e/documents/path-persistence.spec.ts tests/e2e/documents/filename-tabs.spec.ts
tests/e2e/documents/live-updates.spec.ts tests/e2e/documents/navigation.spec.ts
tests/e2e/documents/favs.spec.ts --workers=1`.

Re-plan if the intended behavior requires discovery/cache/auth changes or another
hotspot. Do not repair unrelated existing debt or change live server state.

## S0 execution checkpoint

- Guard correction committed as `3d2bf6e0`; S1 starts from that corrected revision.
- Original RED capture: nine characterization cases pass and three delayed-result
  regressions fail with observed wrong paths/history. Two additional cases then
  cover A → B → A and stale no-fallback deletion state.
- Corrected real-host suite: 14 passed / zero failed, 81 assertions. Full frontend:
  1,446 passed / zero failed, 3,278 assertions. The same 26 browser cases pass.
- Changed-file and explicit test-inclusive TypeScript, scoped lint, semantic-class
  check, frontend dependency scan and `build:all` pass. The new test uses standard
  DOM properties with Bun matchers so its assertions also typecheck directly.
- S0 adds only the selection identity/lifetime guard to production. File metrics:
  MI 0.4 / CC 89 / CoC 215; no new production file. This is the corrected baseline
  for S1; the structural result must distinguish it from original CoC 208.

## S1 execution checkpoint

- `useDocumentSelection` is the consumed selection/URL/realtime boundary; existing
  acquisition, filename-model and preference owners remain authoritative. Rendered
  branches are byte-identical to S0. No dependency, storage or layout change.
- Final frontend: 1,446 passed / zero failed; browser: 26 passed; dependency policy
  fixtures: 76 passed. Full types, explicit test types, lint, full build and final
  graph scans pass. Both new production modules are outside RED; the existing
  frontend red inventory remains 26 files.
- [Result](result.md) records all commands/counts, the original RED races, initial
  timing failures, generated-output graph overlap and unchanged Knip findings.
