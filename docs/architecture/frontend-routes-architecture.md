# Frontend Routes Architecture

Status: authoritative (source of truth for frontend route-level structure).
Established by the 2026-08-28 controlled refactor of `frontend/src/App.tsx`; see History.

## Scope

How the app shell routes URLs to handlers, how the project route composes
state, and where new frontend code belongs. UI mechanics of modals live in
`frontend/src/MODALS.md`; surface design contracts in `docs/design/surfaces/`; realtime
data flow in `docs/architecture/event-system/`.

## The map

```text
frontend/src/
  App.tsx                              # providers + <Routes> table ONLY
  main.tsx                             # sole consumer of the default export
  components/routes/
    ProjectRouteHandler.tsx            # composition shell: data hooks + route hooks + JSX
    ProjectOverlays.tsx                # overlay cluster, props-only, owns nothing
    ShareRouteHandler.tsx              # /share/:shareId — self-contained
    InviteRouteHandler.tsx             # /invite/:code — uses inviteExchange
    inviteExchange.ts                  # one HTTP exchange + in-flight dedupe cache
    viewModeDerivation.ts              # pure: URL → view mapping, close-path mapping
    hooks/
      usePinActions.ts                 # live pin metadata + open/unpin delivery; no state or I/O
      useAuthGate.ts                   # unlock/lock flows, owner-unlock modal, refresh-once
      useProjectRouteValidation.ts     # route code validation + route error state
      useViewModeRouting.ts            # default-view redirect + layout persistence
      useTicketModalRoute.ts           # ticket-from-URL state + open/close navigation
```

Each non-test module has a colocated `*.test.ts(x)` (bun:test; renderHook +
MemoryRouter pattern). `DirectTicketAccess.tsx` and `RedirectToCurrentProject.tsx`
(pre-existing) follow the same standalone-handler pattern.

## Where new code goes (decision rules)

| You are adding… | It belongs in… | Notes |
|---|---|---|
| A new route | `App.tsx` table + a handler file in `routes/` | route patterns come from `frontend/src/routes.ts` constants (MDT-184) — never inline strings |
| A new project-page concern | a NEW hook in `routes/hooks/` + colocated test | call it in `ProjectRouteHandler` at the position dictated by effect order (below); do not accrete `useState` in the shell for a concern that has a home |
| A persisted view/layout preference | `useViewModeRouting` — the ONLY writer of `lastViewMode`, `lastBoardListMode`, `mdt-board-mode`, Default View | single-writer rule; extend its tests |
| Unlock / lock / owner-token behavior | `useAuthGate` | shell passes capabilities in; `onBeforeLock` preserves close-then-lock order |
| Ticket URL / modal navigation | `useTicketModalRoute` | |
| Project pin metadata / activation / unpin delivery | `usePinActions` | consume existing pin capabilities; do not acquire another pin/project snapshot |
| Project code validation / selection | `useProjectRouteValidation` | |
| A pure URL↔view derivation | `viewModeDerivation.ts` (pure, tested) | keep it free of router imports |
| A new overlay/modal | `ProjectOverlays.tsx`, props-only | visibility state stays in the shell (see Known Follow-ups); UI follows `frontend/src/MODALS.md`; register `data-testid` in `tests/e2e/utils/selectors.ts` |
| An invite/share session exchange | `inviteExchange.ts` pattern | in-flight promise cache, delete-on-failure |

Boundary alarm: a hook whose return object exceeds ~15 fields, or a shell that
grows past ~500 lines, means the boundary is wrong — re-plan instead of
widening (the metric gate below makes this visible).

## Hook contracts (state ownership is the boundary)

Effect order is load-bearing and pinned (React runs effects in call order):

```text
useAuthGate → useProjectRouteValidation → useViewModeRouting → useTicketModalRoute
   (1–2)            (3)                        (4)                 (5)
```

When moving code between hooks, effect bodies and dependency arrays move
verbatim and each hook is called exactly where its effect(s) sat.

- `useAuthGate` — receives capabilities (`unlock`, `lock`, `markLocked`,
  `markOwnerAdmin`, `refreshProjects`, `onBeforeLock`); owns unlock error,
  owner-unlock modal state, `authRefreshInFlight`, the refresh-once guard.
- `useProjectRouteValidation` — owns the route `error` and the errorRef
  pattern; escalates read-only-no-projects to `markLocked()`.
- `useViewModeRouting` — owns `boardLayoutMode`, the bare-path default-view
  redirect, and all view persistence writes. The pure derivation
  (`viewMode`, `onEpicsRoute`, `effectiveBoardLayoutMode`) stays at its
  render-time position in the shell — moving it would break effect order.
- `useTicketModalRoute` — owns `selectedTicket`, `ticketError`, their refs,
  and open/close navigation (carries `?view=` so close returns to origin).
- `usePinActions` (MDT-285) — consumes route project code, live tickets, navigate
  and the existing remove-pin capability. It qualifies metadata by project, opens
  the owning project's ticket through the existing route builder and delegates
  unpin identity. It owns no effects, storage or selection; `usePins` retains
  project-scoped persistence and write gating. The shell passes the three actions
  directly to PinRail. No pin action crosses ProjectOverlays, whose interface and
  lifetimes are unchanged. The four ordered route hooks keep their positions.

## Dedicated document reader (MDT-248)

`ROUTE_PROJECT_READ` and `buildReaderPath` in `frontend/src/routes.ts` own `/prj/:projectCode/read?doc={encodedRelativePath}`. The route table selects the project handler; `ProjectRouteHandler` derives `readerDoc` and passes it through the props-only `ProjectOverlays` to `TicketViewer` document mode. `App.tsx` owns no reader state.

Repository reference promotion pushes this URL within the current viewer-open. Main/browser Back returns to the prior ticket and its complete subdocument URL. A direct link or reload opens one repository main document, with fresh main history and no active reference. Close replaces the reader URL with the source project's `/documents?file=` destination. Ordinary Documents links retain their workspace behavior. Existing path/read authorization remains authoritative.

`useMainPaneHistory` owns visits only for the viewer-open lifetime; `useSidePane` and the bounded project-keyed `sidePaneSessions` store own persistent reference sessions. Device-wide details disclosure belongs to browser reader preferences, independently of both histories. See [MDT-248 architecture](../CRs/MDT-248/architecture.md) for source isolation, promotion and restoration details.

`TicketViewer/useReaderSourceSession` coordinates those lifetimes (MDT-283): it
qualifies route ticket metadata before `useTicketRealtime`, cancels superseded
repository main loads through the existing fetch/parser, and hydrates/saves/discards
reference state through the existing project store and `useSidePane`. It creates
the existing main-history model with the reader-open lifetime.

`TicketViewer` composes navigation, viewport, chrome/frame and pane views
(MDT-289). `readerTargets` derives canonical destinations;
`useMainReaderNavigation` and its route-visit observer preserve command order and
early URL commitment. Main/reference viewport hooks wait for matching displayed
source identity; `useReferenceDocumentResource` owns the existing pane-lifetime
cache and last-good document. Source/session/history authorities above remain
unchanged. See the implemented owner map in
[MDT-248 architecture](../CRs/MDT-248/architecture.md#mdt-289--reader-interaction-ownership).

## Settings presentation intent (MDT-278)

`useSettingsIntent` owns the `settings` category and optional `setting` target in
the current project URL. It preserves pathname, reader `doc`/view parameters,
hash and return history. Its navigate adapter lets the existing default-view
hook retain this intent without changing the four ordered route hooks. The
reader remains mounted and its chrome is inert while Settings owns interaction.
The captured project-edit target opens the existing form above Settings. That
form owns its draft and update command. Settings yields interaction to it and
restores focus to the edit action on return. The board's project edit entry
uses its own existing visibility state.

`SettingsModal` is a compatibility export of `SettingsWorkspace`. Its bounded
presentation catalog owns category/search/target metadata; backend descriptors,
domain schemas and existing browser writers remain value/exposure authorities.
The workspace-lifetime scalar session owns drafts, revisions and admitted
writes across category changes and dismissal. Pins, sharing and access keep
their feature-specific command owners. Current interaction and persistence
contracts live in [Settings interactions](../design/surfaces/settings.interactions.md)
and [preference storage](preference-storage-architecture.md).

Documents composition/tree/picker ownership is recorded in
[MDT-162 architecture](../CRs/MDT-162/architecture.md); its inventory, selection
and filename-tab owners remain separate from the extracted pure projections,
favorite command and project-qualified configuration draft.

## Board data ownership (MDT-279)

`ProjectRouteHandler` owns the project manager for the routed view.
`ProjectView` passes its selected project, tickets, loading, error, refresh and
awaited ticket mutation to controlled `Board`. An explicit `null` selection is
controlled empty state. This path starts no Board-local project discovery,
configuration/ticket fetch or event subscription lifecycle.

Omitting `selectedProject` selects the standalone adapter in `Board.tsx`.
That adapter alone calls `useProjectManager`, preserving standalone discovery,
selection and reconnect reconciliation. Both modes render the same Board
content; neither adds a DOM wrapper or DnD provider. The props union prevents
partially supplied project data from falling back to a second manager.

`useBoardTicketMoves` owns pending drag presentation and reuses
`Column/useTicketPosition` for the interaction ledger. The caller's manager
remains the ticket snapshot and write/reconciliation authority. Standalone
also uses its manager's awaited `updateTicket`, allowing rejection to roll back
pending presentation. Board content is keyed by selected project identity;
switching projects discards its pending intent/positions, and an unmounted
write completion cannot change the new project's presentation.

Supplied sort preferences drive controls, column ordering, Column and
SwimlaneBoard directly. Changes are sent upstream through `ProjectView` to the
existing route sort owner. Only an unsupplied sort preference uses Board's local
state and existing `board` storage slot; there is no prop synchronization timer.
Collapse/mobile state remains local, with existing persistence keys intact.

## Invariants (do not break)

1. `App.tsx` default-exports `App`; `main.tsx` is its only consumer.
2. Route table: paths from `frontend/src/routes.ts` constants, stable order.
3. `data-testid` anchors are E2E contracts — preserve them verbatim on moves.
4. localStorage single-writer rules (see decision table).
5. `exchangeInviteCode` cache: reuse in-flight promise, evict on failure.
6. Effect order 1–5 (above).
7. Preserve the rendered DOM/selectors and DnD/provider hierarchy. Board's
   controlled/standalone adapters add no DOM or DnD wrappers.

## Dependency rules

Hooks import config/utils/pure modules — never the shell, never each other.
The root `.dependency-cruiser.cjs` is the single permanent frontend graph-policy
owner (MDT-282). Route hooks cannot reach sibling hooks, `App`,
`ProjectRouteHandler` or `ProjectOverlays`, including through aliases, re-exports,
barrels, type imports and literal dynamic imports. Shell-to-hook composition is
allowed. The equivalent route-specific ESLint restrictions have been retired;
ESLint's global restriction on relative shared-package imports remains.

The same configuration explicitly declares the route/view and ticket-level
policies, link target facts, and Documents traversal/path-draft
models as pure policy: domain/data types are allowed; React/router,
UI and I/O adapter coupling is rejected. Runtime cycles and unresolved imports
fail the gate. Type-only cycles are not runtime cycles, but type imports still
obey ownership rules. Pure-module declarations are explicit; the name `utils`
does not classify an entire directory. The explicit list lives in
`.dependency-cruiser.cjs`; declared decision cores may compose each other.
Boundary fixtures cover these owners as well as shell/hook rules.

Markdown/link protection, resolution adapters and render/delivery ownership are
documented in [Markdown/link architecture](markdown-link-resolution.md).

Run `bun run check:frontend:modules` and `bun run test:frontend:modules` after
`bun run build:domain-contracts` and `bun run build:shared`. The root aggregate
check invokes the graph scan; the boundary workflow runs both scan and fixtures
with those build prerequisites and the pinned Bun version. Backend/package
and decoder checks retain their existing scripts and exception inventories.

Analysis covers authored frontend sources, with dependencies in node_modules
and compiled workspace output treated as leaves. Tests, declarations, test
setup and generated styleguide bundles are excluded from production scanning;
fixture tests exercise forbidden imports separately. Computed dynamic imports
and external package internals require review/runtime evidence. Static graphs
cannot establish controlled-state ownership or effect ordering; keep the Board
and route lifecycle tests for those contracts.

## Metric gate

Project `ts-metrics` thresholds (`.ts-metrics.rc`): red at MI ≤ 13, CC ≥ 50,
CoC ≥ 50. No file under `frontend/src/` may enter the red zone; new files should land
green or yellow. Run `ts-metrics --red frontend/src` before committing structural
change; compare at the real granularity across every changed file (extraction
relocates complexity, it does not delete it).

## History (why this shape)

Before 2026-08-28, `frontend/src/App.tsx` was a 1037-line monolith — MI 1.16 / CC 88 /
CoC 209 (worst-tier complexity × highest churn: 70 commits, most in `frontend/src/`),
mixing routing, auth gating, view persistence, ticket modal state, pins, and
seven overlays. The controlled refactor (8 staged slices, verbatim moves,
effect-order pin, characterization tests) produced:

| file | MI | CC | CoC |
|---|---|---|---|
| App.tsx | 46.6 | 1 | 0 |
| ProjectRouteHandler.tsx | 20.0 | 20 | 36 |
| ProjectOverlays.tsx | 32.0 | 5 | 14 |
| hooks (all four) | 36.6–41.5 | 6–13 | 14–26 |

Unit tests grew 956 → 1020; the E2E subset held exact parity at every stage.
Full evidence lives in `.refactoring/runs/20260828T163524Z-app-tsx/`
(gitignored run artifacts; this section is the distilled durable record).

## Known follow-ups (recorded, not drift)

- `ProjectOverlays` props interface is ~30 fields; the principled fix is
  lifecycle split + pushing modal-visibility ownership down into each dialog
  (settings open state must stay in the shell — its trigger is in the header).
- `useAuthGate.handleUnlockClick` queries the DOM directly
  (`document.querySelector`) — inject or move to the component layer.
- `ShareRouteHandler` sits in the yellow zone (CoC 36), accepted.
