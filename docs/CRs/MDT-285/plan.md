# MDT-285 implementation plan

Baseline: `ef365ae4`. Scope and AC-1 through AC-7 belong to the
[combined ticket](../MDT-285-project-navigation-preferences-ownership.md).

## Preflight and shared evidence

ProjectSelector is the selector hook's sole production caller. SettingsModal,
ProjectAccents and useBackendConfig import storage/event contracts through that
React hook without consuming its state. The hook mixes pure preference/state policy, browser I/O,
initial acquisition, preference resync, listeners, pending writes and commands.
Initial load and successful preference refresh repeat validation/merge logic.

Executed original baseline: `bun run fe:test` passes 1,446 tests / zero failures,
3,280 assertions, 142 files (91.24 seconds). The ticket's four browser specs pass
all 55 cases (2.2 minutes), using isolated wrapper-managed services. No live
development server is restarted. Raw evidence is under `/tmp/mdt-285-evidence/`.

File metrics (MI / CC / CoC): useSelectorData 18.28 / 39 / 91 (RED), route shell
18.32 / 27 / 43 (yellow), SettingsModal 8.76 / 50 / 111 (existing RED),
ProjectAccents 23.71 / 18 / 35 and useBackendConfig 32.4 / 13 / 35 (yellow).
The frontend red inventory contains 26 files. Measure every changed/new source
and test, combined production complexity and the final red set.

Characterize owner-access transitions, pending writes and delayed preference
refresh before moving lifecycle code. If a test exposes a violation of the
ticket's access/cleanup contract, retain RED evidence and correct it in a
separate fix commit before structural changes; do not silently treat it as a
preservation baseline. Initial-load failure and resync failure are intentionally
different and must stay so.

## Ownership and intended transformations

| Concern | Intended owner and preservation |
| --- | --- |
| Defaults, validation, legacy accent migration, backend/browser merge | Colocated pure `selectorPreferences.ts`; shared by initial load/resync and browser override decoding |
| Per-project state sanitization/default entry | Colocated pure `selectorState.ts`; keep existing field/drop rules and accent normalization |
| Browser preferences | `selectorBrowserPreferences.ts`; same key, JSON payloads, tolerated read errors and caller-owned write-error handling |
| Selector events | `selectorEvents.ts`; existing two names and state broadcast, imported directly by all writers/consumers |
| Acquisition, resync, listeners, pending writes and state | Existing `useSelectorData`; one snapshot per existing hook instance, one access-qualified effect lifetime and one raw fetch helper; no controller/store/cache |
| State commands | Existing selector hook; one shared project-entry update/persist/broadcast path removes duplicated command wiring while preserving usage/favorite/accent updates, broadcast timing, 300ms debounce and public return contract |
| Pin metadata, open and unpin delivery | `routes/hooks/usePinActions.ts`; consumes project code, live tickets, navigate and existing removePin capability; no acquisition/persistence or sibling route-hook imports |
| Pin storage and capability | Existing usePins and usePinRailPref; same project scope, gating and feature preference |
| Route/overlay state and rendering | Existing shell/four ordered route hooks and props-only overlays; pin callbacks delivered directly to PinRail, no pin action currently crosses ProjectOverlays |

Use the project's existing pure-policy and capability-injected hook patterns.
Do not combine distinct selector, project-selection and pin authorities merely
because they share a ticket. No external framework or new dependency is needed.
An unnecessary change to ProjectOverlays would create interface churn: leave it
unchanged unless actual wiring requires a new decision and amend this plan first.

## Exact mutation boundary

Production modifications:

- `frontend/src/components/ProjectSelector/useSelectorData.ts`.
- `frontend/src/components/SettingsModal.tsx` (event import only).
- `frontend/src/components/SettingsModal/ProjectAccents.tsx` (storage/event imports
  and existing write routed through the common storage adapter; no JSX changes).
- `frontend/src/hooks/useBackendConfig.ts` (event import only).
- `frontend/src/components/routes/ProjectRouteHandler.tsx` (pin decisions and
  callback delivery only; retain all route-effect ordering and other JSX).

Production additions under ProjectSelector: `selectorPreferences.ts`,
`selectorState.ts`, `selectorBrowserPreferences.ts`, `selectorEvents.ts`.
Route addition: `routes/hooks/usePinActions.ts`.

Tests: add `ProjectSelector/useSelectorData.lifecycle.test.ts`,
`ProjectSelector/selectorPolicy.test.ts` and `routes/hooks/usePinActions.test.tsx`.
Existing assertions/specs remain unchanged. Tests use the real selector hook,
storage/events and router with controlled transport; no production test seam.

Documentation impact: UPDATE_REQUIRED. Update current selector ownership and
same-browser refresh in `docs/CRs/MDT-129/architecture.md`; update route pin owner
and known follow-up in `docs/architecture/frontend-routes-architecture.md`; update
the implementation ownership pointer in `docs/design/surfaces/pin-rail.spec.md`.
MDT-168 refresh behavior and MDT-248 reader contracts remain true and unchanged.

Tracking/evidence: this plan, `docs/CRs/MDT-285/result.md`, the MDT-285 ticket and
MDT-281 delivery/checklist. MDT-286 stays superseded. Completed child records,
unrelated Board/Settings design, STYLING, ideas and MDT-278/280 work are preserved.
No package/dependency/policy, auth, server, storage schema, styling or reader edits.

## Execution and verification

1. Add missing real-hook lifecycle characterization and run it against original
   production. Correct demonstrated in-scope access/cleanup defects separately.
2. Consolidate policy, browser/event contracts and the existing selector lifecycle;
   run existing selector/backend-config tests plus new policy/lifecycle tests.
3. Add the consumed pin-action boundary and simplify callback delivery. Test
   project-qualified live metadata, same/cross-project navigation, missing target
   routing and unpin delegation through the real router. No pin async boundary
   exists; pin fetch/write lifetime remains in usePins.
4. Run one shared final frontend suite and the same 55 browser cases. Keep focused
   step checks; broaden/repeat only for subsequent relevant changes or failures.
5. Run changed types, full build, then full/test-inclusive types and frontend graph
   scan/fixtures. Do not overlap any generated-output build with resolving checks.
   Run frontend lint, contracted semantic classes, backend/package module scan and
   Knip; record known unrelated findings separately.
6. Measure final source/test metrics, compare the red set, reconcile owner claims,
   validate changed Markdown/local links/whitespace, review the entire mutation
   scope and map executed evidence to every ticket criterion before closure.

Commit focused fix/policy/action steps under this one ticket. Stop and re-plan if
the actual change requires excluded auth/storage/reader behavior or a generic
framework. No performance improvement is claimed without measurement; requests,
debounce and acquisition counts are preservation contracts.

## Characterization checkpoint

Seven new real-hook cases run against original production: four pass and three
fail (41 assertions). Observed failures are an extra queued POST after access is
disabled, late preference refresh restoring visibleCount 99 instead of reset 7,
and an old refresh restoring 99 over the new owner lifetime's value 12.
The ticket explicitly requires access-mode and pending-write cleanup. Correct
those defects separately before policy/lifecycle consolidation. The initial
five-second attempt also had timing failures; the reliable RED capture uses a
60-second runner limit and 20-second async wait allowance without changing
expected values. The shared original frontend/browser baseline remains the one
recorded above.

The minimal correction passes all seven lifecycle cases (39 assertions). It
invalidates departed refresh listeners and clears queued writes when owner access
changes. The original selector-test file also hit async timing failures during a
combined attempt; that attempt was interrupted and is not accepted as green.
Final verification must include that unchanged file and the complete frontend.

## Delivery checkpoint

- Lifecycle correction: `b2f88238`; selector policy/lifetime/shared contracts:
  `f85b8fe7`. Pin actions and direct callback delivery are the final commit under
  this same ticket. No additional child or per-helper evidence tree was created.
- Final focused suite: 75 passed; full frontend: 1,477 passed; browser: the same
  55 cases pass. Full build, all six type projects, explicit test types, lint and
  dependency checks/76 policy fixtures pass. Knip retains its two unrelated
  findings. All five new production modules are green; red inventory stays 26.
- [Result](result.md) maps all seven acceptance criteria to executed evidence,
  compares every changed/new TS file and records retained debt and failed attempts.
