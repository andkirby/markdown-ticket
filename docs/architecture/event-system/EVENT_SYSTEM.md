# Event System Architecture

> Canonical description of the real-time update system: file watching → SSE
> broadcasting → frontend event bus → UI updates.
>
> Design history and decision rationale live in the CRs:
> [MDT-183](../../CRs/MDT-183/architecture.md) (lazy watchers, zombie
> detection, runtime project registration), MDT-142 (subdocuments/worktrees),
> MDT-128/106 (original SSE + e2e).

## Question This Doc Answers

How do on-disk changes (ticket `.md` files, documents, project registry
`.toml` files) reach open browser tabs in real time — and which module owns
each stage?

## System Overview

```text
 .md file changed on disk
        │
        ▼
 WatchBackend (shared FSEvents streams on macOS, chokidar elsewhere)
        │  reports add / change / unlink per watched target
        ▼
 PathWatcherService (targets per project)
        │  emits raw events, parses subdocument info
        ▼
 FileWatcherService facade (server/services/fileWatcher/index.ts)
        │  enriches with ticket metadata, debounces (100ms)
        ▼
 SSEBroadcaster (server/services/fileWatcher/SSEBroadcaster.ts)
        │  per-client scope filtering, heartbeat (30s), zombie removal
        ▼
 SSE stream  GET /api/events (server/modules/realtime/router.ts)
        │
        ▼
 sseClient (frontend/src/services/sseClient.ts)
        │  parses, dedupes by eventId, maps to EventBus events
        ▼
 eventBus (frontend/src/services/eventBus.ts)
        ▼
 useSSEEvents / TicketViewer hooks → UI update
```

## Backend Modules (`server/services/fileWatcher/`)

| Module | Responsibility |
|--------|----------------|
| `PathWatcherService` | Decides what is watched: per-project ticket globs, document paths, worktrees, and the global registry watcher (`~config/projects/*.toml`). Turns backend events into raw file/document/registry events. Does not know which library watches. |
| `watchBackend.ts` | The `WatchBackend` port: `watch({ path, files })` returns a handle that emits `add`, `change`, `unlink`, `error` and `ready`. |
| `chokidarBackend.ts` | One chokidar watcher per target. Used on Linux and Windows, and on macOS when `fsevents` cannot be loaded or `MDT_WATCH_BACKEND=chokidar` is set. |
| `sharedStreamBackend.ts` | macOS: all targets share a small pool of FSEvents streams. See [Watch backends](#watch-backends-mdt-301). |
| `createWatchBackend.ts` | Picks the backend for the platform. |
| `WatcherLifecycleManager` | Lazy lifecycle: per-project refcount, provision watchers on first SSE subscriber, stop (debounced 5s) on last unsubscribe. Late registration provisions waiting subscribers (BR-7). |
| `projectRegistrationIntegration` | Runtime-owned wiring used by the common app: boot-time metadata registration + registry watcher init + runtime (registry-change) project registration with bounded retry; returns an owned disposal callback. |
| `SSEBroadcaster` | Client set, per-event scope filtering, 100ms debounce, 30s heartbeat with write-error zombie detection, last-50-event queue. |
| `index.ts` (facade) | Composes the above; enriches file events with ticket frontmatter metadata; owns client connect/disconnect (`addClient`/`removeClient`); re-subscribes connected write clients when a project registers at runtime. |

### Lazy watcher lifecycle (MDT-183)

- **Zero watchers with zero SSE clients** (registry watcher excepted) — memory invariant.
- Watchers are provisioned on the first subscriber for a project and released (after a 5s debounce) when the last subscriber disconnects.
- **Runtime project registration (BR-7, UAT 2026-09-02)**: a project whose registry `.toml` appears while the server runs is discovered by the global registry watcher, registered into the lifecycle (bounded retry covers a tickets dir that appears after the `.toml`), and connected write-access clients are re-subscribed without a reconnect. `ensureWatchers` never silently skips an unknown project — it logs and holds the subscription.
- Invariants and design decisions (D1–D5): see [MDT-183 architecture.md](../../CRs/MDT-183/architecture.md).

### Watch backends (MDT-301)

`PathWatcherService` asks a `WatchBackend` to watch a directory and a glob.
The lifecycle above is unchanged: no client, no targets.

**Why macOS has its own backend.** macOS delivers file events to at most 512
streams per process and shares a pool of about 1,024 between all processes.
A stream opened past the limit reports no error and no events. chokidar 3
opens about one stream per watched path, so many projects, document paths and
worktrees ran into the limit. Falling back to `fs.watch` for the overflow was
tried and reverted: it lost about one new file in five while watchers were
being added. Measurements: `scripts/watch-bench/README.md`.

**How the macOS backend works.**

- **Shared streams.** A target attaches to a stream whose root is its
  directory or an ancestor. Attaching changes nothing in the system, so adding
  or removing a target cannot disturb another one. A stream is opened only
  when none covers the directory. Above 64 streams, the two roots with the
  deepest common ancestor are replaced by one stream on that ancestor; the old
  streams keep running for one second beside it.
- **Events come from state.** Each target keeps a signature (modification
  time, size, inode) for every matching file, read once when watching starts.
  A system event only says "look at this path". Whether that is an add, a
  change or an unlink comes from comparing a fresh `lstat` with the signature,
  100 ms after the last event for the path. Duplicate, late or merged system
  events are harmless.
- **Rescan.** When the system reports dropped events, or a directory appears,
  moves or goes away, the affected subtree is compared again. Changes arrive
  late, not never. Rescans caused by dropped events are at least one second
  apart per target.
- **Resync.** What a rescan after dropped events finds is reported as one
  `resync` on the handle, with every difference in it, and not at all when
  nothing differs. For ticket, document and worktree targets
  `PathWatcherService` emits one `resync` for the project. The facade clears
  the server cache for each file and sends browsers one `resync` message per
  project (300 ms debounce). The registry and worktree `HEAD` targets do not
  listen for `resync` and get each difference as a single event.
- **Fallback.** If the `fsevents` module cannot be loaded, every target is
  handed to the chokidar backend. `fsevents` is installed as an optional
  dependency of chokidar 3; the server does not list it itself.

**Counters.** `GET /api/status` returns `watchers`:

| Field | Meaning |
|-------|---------|
| `backend` | `shared-stream`, `chokidar`, or `shared-stream (chokidar)` when the fallback is in use |
| `targets` | open watch targets: one per ticket folder, document path, worktree, worktree `HEAD` folder and the registry |
| `streams` | system watchers behind them. On macOS each counts against the 512 streams of the process; with the shared backend the number stays at 64 or below, plus streams being replaced |
| `droppedEvents` | times the system reported dropped events; `null` for chokidar, which hides them |
| `rescans` | directories compared again after dropped events or directory changes; `null` for chokidar |
| `streamsOpened`, `merges`, `rawEvents` | shared backend only: streams opened so far, root merges, system events received |

A rising `droppedEvents` means the server could not keep up with file changes
under a watched root (a build or install inside a project, or under a common
parent of several projects). Updates are then late by the rescan, not lost.

**Known limits.**

- A stream that the system silently refuses (the shared pool is exhausted by
  other applications) is not detected.
- A file that is moved into a directory during the few milliseconds of that
  target's first scan is recorded as existing and not reported.
- Memory grows with the number of matching files (about 1.2 KB per file: +13 MB at 10,000 files, +60 MB at 50,000), not
  with the number of projects.

## SSE Protocol (`GET /api/events`)

- `text/event-stream`; same origin via the Vite dev proxy (or a production reverse proxy); cross-origin via `VITE_BACKEND_URL`.
- Timeouts disabled for long-lived connections; heartbeat every 30s doubles as liveness proof — write errors or `false` returns remove the client (zombie detection).

### Message envelope

All messages: `data: {"type":"<event-type>","data":{...}}\n\n`

| Type | When | Key `data` fields |
|------|------|-------------------|
| `connection` | once on connect | `status`, `timestamp` |
| `heartbeat` | every 30s | `timestamp` |
| `file-change` | ticket `.md` add/change/unlink | `eventType`, `filename`, `projectId`, `timestamp`, `ticketData` (code/title/status/type/priority/lastModified), `subdocument` (MDT-142: `{code, filePath}` or null), `source` (`main`/`worktree`), `eventId` |
| `document-change` | document file add/change/unlink | `eventType`, `filePath`, `projectId`, `timestamp` |
| `resync` | the watcher rescanned a project after dropped file events and found differences (MDT-301) | `projectId`, `timestamp` |
| `project-created` / `project-updated` / `project-deleted` | registry `.toml` add/change/unlink | `projectId`, `timestamp`, `eventId`, `source` |

Read-only clients receive only events for projects in their scope;
write-access (owner) clients receive everything.

## Frontend (`frontend/src/`)

| Module | Responsibility |
|--------|----------------|
| `services/sseClient.ts` | Single `EventSource`; parses messages; dedupes by `eventId` (last 100 ids / 5s); maps SSE types to EventBus events; reconnects with exponential backoff (1s→30s, max 5 attempts), then surfaces `sse:error`. A `resync` message is emitted as `sse:reconnected`, so every consumer refetches as it does after a reconnect. |
| `services/eventBus.ts` | App-wide pub/sub (`ticket:created/updated/deleted`, `ticket:subdocument:changed`, `document:file:changed`, `project:*`, `sse:*`). |
| `hooks/useSSEEvents.ts` | Consumes ticket events for the current project: treats every add/change/delete as an invalidation, immediately rejects pending snapshots, and debounces an authoritative unified-list refresh (100ms). Partial `ticketData` is never a complete ticket; optimistic echoes are not skipped. |
| `hooks/useProjectManager.ts` | Composes project discovery with `useTicketReconciliation`: selection/request generations guard unified snapshots, including A/B/A selection; in-flight local writes protect optimistic state and trigger reconciliation on settlement. On `sse:reconnected`, refetches tickets and projects. |

**There is no polling fallback.** SSE is the only live channel; a dead stream
means stale UI until the EventSource reconnects (which triggers a resync).
AGENTS-level summaries must not claim a polling backup.

## Testing

- Unit: `server/tests/watcherLifecycle.test.ts`, `sseBroadcaster.zombie.test.ts`, `tests/unit/RegistryWatcher.test.ts`.
- Backend contract, run against every backend with real files: `server/tests/watchBackend.contract.test.ts`. Tests that mock chokidar pass `new ChokidarWatchBackend()` to the service.
- macOS backend under churn, flood, dropped events and 1,200 projects: `server/tests/watchBackend.scale.macos.test.ts` (skipped on other platforms). Two of its cases run `scripts/watch-bench/worker.mjs`, the harness that caught the reverted fallback.
- E2E (production path, no manual watcher init): `tests/e2e/sse/late-registration.spec.ts` — runtime-created projects, including a client connected before registration.
- E2E (dropped events, macOS): `tests/e2e/sse/resync.spec.ts` uses the `/_e2e/watchers/dropped-events` seam, which discards file events and then reports them as dropped.
- Controlled event stream, every platform: `server/tests/sharedStreamBackend.test.ts`.
- E2E (admin seam `/_e2e/watchers/*`, eager init for pre-existing scenario setups): `tests/e2e/sse/updates.spec.ts`. New specs should follow the production-path pattern.

## Application/runtime ownership

`server/app.ts` constructs the same HTTP/service graph for production and isolated
tests without starting watchers or heartbeat timers. The explicit runtime in
`server/bootstrap/createRuntime.ts` awaits registration on start and owns
observation/heartbeat/cloud activation. Registration disposal detaches its registry
listener, cancels bounded retry waits and drains in-flight registration before the
watcher facade awaits watcher closure. Start/stop are idempotent for one handle; a
stopped handle is not restarted. The E2E launcher awaits this lifecycle and closes
its own HTTP/SSE sockets. Component boundaries and lazy/SSE semantics above remain
unchanged.

### Runtime disposal

The common runtime invalidates registrations and watcher subscriptions, ends
active SSE responses and cancels timers before awaiting work. Stop drains active
identity observations, worktree discovery (including the watcher's own stale
Git refresh), document reconfiguration and already-started watcher closes. Late
SSE callbacks cannot schedule debounce or restore clients. These are local
resource ownership guarantees; ordinary disconnect debounce and per-project
watcher reuse keep their existing behavior.

The watcher facade remains the lifecycle coordinator, with watcher inspection
and event-fixture seams used by runtime tests. Unused single-path initialization
and forwarding compatibility methods are retired. This does not change lazy
subscriptions, SSE wire events, stop/drain ownership or per-project reuse.

### Ticket snapshot and reader ordering (MDT-206 round 10)

Board/list snapshots come from `/api/projects/:id/tickets/unified`; canonical rows include resolved refs and worktree location, and projection-only rows retain `kind`/`readOnly`/`stale`. Every selected-project ticket event invalidates reads before the debounce. Request deduplication is isolated by caller, selection and read generation, so a post-event read cannot reuse a pre-event promise. Only the latest current-selection read can replace state; absent fields and deletions are authoritative. The production `ProjectRouteHandler` passes its selected-manager update callback through `ProjectView` to Board; local mutation start invalidates reads; snapshots do not apply while writes are pending. The final settlement reconciles again, including failed writes. Same-project discovery refreshes preserve current tickets; selection clearing is keyed by project ID.

The existing ticket reader uses guarded full-detail reads for its own ticket. Identity, request order, cleanup and deletion prevent late reads restoring older content or another project's ticket. Child membership changes do not alter authored epic Markdown or create a generated child list. The Epics board owns live membership, counts and progress.

### Known registry-message validation gap

The backend registry watcher emits project events with `source: file_watcher`.
The current browser `services/sseSchema.ts` accepts main/worktree sources and does
not recognize `project-updated`; those registry messages are rejected before
EventBus dispatch. Backend runtime registration still occurs independently.
UI-triggered project metadata refresh emits `project:changed` directly and is a
separate working path. MDT-206's lane verification does not establish external
registry-to-browser project-list delivery; see its verification record.
