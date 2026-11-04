# Cloud Sync Operations

## Environment and Topology

V1 uses one production Cloudflare environment. There is no long-lived staging
Worker or D1 database. Risk is controlled with local D1 integration tests,
`wrangler deploy --dry-run`, a Time Travel bookmark before production
migrations, and a rollout limited to explicitly selected projects.

Temporary isolated D1 databases may be created for destructive restore drills.
They are drill resources, not an application environment, and must never reuse
production Access credentials.

```mermaid
C4Deployment
  title Cloud Sync Coordination - production deployment

  Deployment_Node(device, "Team member device", "Local workstation") {
    Container(localMdt, "Markdown Ticket", "Bun, browser, CLI, or MCP", "Reads and writes canonical local tickets")
    Container(localJournal, "Operation Journal", "Atomic JSON", "Persists non-secret recovery state")
  }

  Deployment_Node(edge, "Cloudflare edge", "Global network") {
    Container(access, "Access Application", "Cloudflare Access", "Applies identity-aware admission policy")
    Container(worker, "Coordination API", "Cloudflare Worker", "Runs authorization and routes project operations")
    Container(hub, "ProjectProjectionHub", "Hibernating Durable Object", "Coordinates project streams, delivery, and alarm recovery")
  }

  Deployment_Node(data, "Cloudflare managed data", "Production environment") {
    ContainerDb(d1, "Coordination Database", "Cloudflare D1", "Stores counters, membership, projections, and audit")
  }

  Rel(localMdt, localJournal, "Persists pending operation before network calls", "Filesystem")
  Rel(localMdt, access, "Calls protected API and opens one project stream", "HTTPS and WebSocket")
  Rel(access, worker, "Forwards admitted request with application assertion", "HTTPS and WebSocket")
  Rel(worker, hub, "Routes by cloud project UUID")
  Rel(worker, d1, "Runs prepared statements and batches", "D1 binding")
  Rel(hub, d1, "Commits and catches up projection state", "D1 binding")
```

The cloud service is the root `cloud/` workspace. Its Worker entry point and
Cloudflare implementation are under `cloud/src/cloudflare/`.
`cloud/wrangler.jsonc` is the deployment source of truth. It uses:

- one D1 binding named `DB`;
- one Durable Object binding named `PROJECT_HUB`, backed by the
  `ProjectProjectionHub` class and a `new_sqlite_classes` migration;
- separate read and mutation rate-limit bindings;
- one UTC Cron Trigger, every 15 minutes, invoking the Worker's `scheduled()`
  handler for bounded reservation expiry and audit-retention batches;
- Worker Logs and Traces;
- non-secret `TEAM_DOMAIN`, `COORDINATION_AUD`, and `OPERATOR_AUD` variables;
- a version metadata binding for diagnostic responses and logs.

The project hub uses the Hibernation WebSocket API and alarms. It must not use
`setInterval`, application-level heartbeat requests, or another mechanism that
keeps an idle object active. Protocol auto-response may handle liveness without
waking the object. The Durable Object migration uses `new_sqlite_classes` so the
hub's own alarm and socket metadata are backed by SQLite-backed transactional
storage; this is the DO's private storage and is distinct from the `DB` D1
binding. The hub never queries D1 while an idle project is connected — a hibernated,
armed alarm makes no D1 request. Binding types are generated with `wrangler types`; the implementation does not
hand-write a duplicate `Env` interface.

The Cron Trigger is declared only in `wrangler.jsonc`. Deployment validation
invokes the local scheduled-handler endpoint, then confirms the deployed Cron
event and resulting audit records before release.

## Secret Inventory

The Worker needs no Cloudflare API token at runtime. Its D1 and rate-limit
permissions come from bindings.

| Secret | Location | Consumer |
| --- | --- | --- |
| Wrangler deployment credential | CI secret store or operator OS keychain | Deployment only |
| Access service-token client ID | Headless process secret channel | MCP HTTP or automation |
| Access service-token client secret | Headless process secret channel | MCP HTTP or automation |
| Human Access application token | `cloudflared` store and process memory | Interactive local client |

Local development uses an ignored `.dev.vars` file only when a secret is
required. Production secrets use encrypted secret channels, never Wrangler
`vars`, TOML, command-line arguments, logs, or repository files.

## Migration Procedure

Every schema change is an ordered SQL migration under `cloud/migrations/`. Use
the immutable D1 database name, not only the binding name, in operator commands.

`MDT-226` adds a Durable Object `new_sqlite_classes` migration in
`cloud/wrangler.jsonc` but no D1 delivery table. The SQLite-backed class storage
holds alarm and socket metadata only — it is not a second projection authority
and does not change D1 idle-traffic behavior. Deploy the new class and binding
before enabling version 2 local streams. Never delete a Durable Object class
migration after production deployment.

Before production:

1. apply and test the migration against a fresh local D1 database;
2. restore a representative export into a temporary isolated drill database
   and apply the migration there;
3. run schema, foreign-key, allocation, idempotency, and projection tests;
4. retrieve and record the production Time Travel bookmark;
5. apply migrations with `wrangler d1 migrations apply`;
6. verify the applied migration list and schema version;
7. deploy code only after its required schema is present.

Migrations are forward-only during normal rollout. A migration that removes or
rewrites data must use expand/migrate/contract across separate releases.

## Deployment and Rollback

### Release

1. Pin and install the repository's Wrangler version.
2. Run type generation, TypeScript validation, lint, Workers-runtime tests, D1
   integration tests, and package build.
3. Run `wrangler deploy --dry-run` and inspect bindings and bundle output.
4. Record a production Time Travel bookmark.
5. Apply required production migrations.
6. Upload and inspect a Worker version or protected preview where available.
7. Verify the Durable Object binding/migration, WebSocket upgrade, hibernation,
   alarm recovery, and version 1 cursor compatibility.
8. Deploy to the selected-project production rollout with push delivery behind
   the local feature flag.
9. Monitor errors, denials, active streams, reconnect/catch-up, delivery
   latency, idle D1 reads, conflicts, and allocation outcomes.
10. Record Worker version ID, D1 and Durable Object migration versions, bookmark, source revision,
   operator, and verification result.

### Code Rollback

A Worker version rollback does not roll back D1. Roll back code only when the
previous Worker version is compatible with the current schema. Otherwise deploy
a forward fix.

For projection-delivery rollback, disable push in local connection rollout
state and use the compatible HTTPS cursor endpoint temporarily. Drain active
sockets and pending alarms before removing a binding. Do not attempt to roll
back or reuse D1 project revisions.

### Database Restore

D1 Time Travel restore is destructive, overwrites the database in place, and
cancels in-flight queries. It is an incident operation, not a normal
application rollback:

1. suspend coordination writes at the Access policy or project state layer;
2. record the current bookmark so the restore can be undone;
3. export coordination data;
4. identify and peer-review the target timestamp or bookmark;
5. restore with Wrangler;
6. verify schema, counters, reservation uniqueness, memberships, and projection
   revision monotonicity;
7. reconcile local journals created after the restore point;
8. resume writes only after two-person approval;
9. retain the before/after bookmarks and incident record.

Because Markdown/Git remains authoritative, a projection can be rebuilt after a
restore. Membership and counter history cannot be inferred safely from Git and
must be verified before allocation resumes.

## Backup and Export

D1 Time Travel is always on for the production backend. Current documented
retention is 30 days on Workers Paid and 7 days on Workers Free.

Time Travel is not the vendor-exit artifact. Production additionally creates a
weekly, encrypted export retained for 90 days outside the D1 database. The
export contains:

- cloud projects and counter state;
- memberships;
- reservations and terminal allocation history;
- projections and tombstones;
- audit records inside their retention window;
- migration version and export timestamp.

Quarterly, restore an export into a temporary isolated drill database and run
integrity checks. An untested export is not accepted as a backup.

## Rate Limits

Rate limiting is an abuse and runaway-client guard, not an allocation
correctness mechanism.

After JWT validation, the Worker calls a Workers Rate Limiting binding with a
key derived from principal kind, principal ID, cloud project UUID, and route
class:

| Route class | Initial limit per principal/project | Response |
| --- | --- | --- |
| Projection stream-session authorization | 5 requests per 60 seconds | `429 rate_limited` before D1; repeated activation IDs use the hub decision cache |
| Grant-bearing stream upgrades and cursor catch-up | 60 requests per 60 seconds | `429 rate_limited` or rejected upgrade; no membership query |
| Mutations | 60 requests per 60 seconds | `429 rate_limited` |
| Operator mutations | Shared mutation budget: 60 requests per 60 seconds | `429 rate_limited` |

Workers rate limits are location-local, permissive, and eventually consistent.
They must not be used to issue numbers, enforce quotas, or replace D1 unique
constraints. Tune initial limits from measured limited-production traffic;
reconnect storms must open the local activation circuit and reuse a valid grant.
WebSocket messages
are not an allocation or quota enforcement boundary.

## Observability

### Structured Worker Event

Every request emits one redacted structured completion event:

```json
{
  "event": "cloud_sync_request",
  "requestId": "018f5e7f-22bc-78a2-a436-157885a207a8",
  "workerVersion": "version-id",
  "route": "reservation.create",
  "status": 201,
  "durationMs": 18
}
```

The project hub emits the same redacted shape for delivery diagnostics:
`hub_alarm_pass` (socket count), `hub_socket_close` (close code, reason,
acknowledged revision), and `hub_ws_close`/`hub_ws_error` on transport
termination. `reason: ack_timeout` is the bounded-replay containment closing a
socket that made no acknowledgement progress (see data-and-consistency.md).

Do not log raw request bodies, projected titles, assignee values, email beyond
the durable audit requirement, filesystem paths, tokens, cookies, assertions,
or SQL parameters. Project, principal, outcome, and resource attribution lives
in the durable D1 audit record; D1 query and storage metrics come from
Cloudflare's platform telemetry.

### Durable Audit

Success and denial audit events are written to D1 for:

- project provisioning and coordination-state changes;
- membership add, change, revoke, and final-owner denial;
- allocation, replay, acknowledgement, abandonment, and recovery;
- projection update, conflict, tombstone, and restore;
- authorization denial and rate limiting.

Audit writes that establish a mutation outcome are in the same D1 batch as the
mutation. A Worker log is not a substitute for durable audit.

### Metrics

Track:

- request count, status, and latency by route;
- authentication and authorization denials;
- allocation success, replay, and batch failure;
- reservation age and count by state;
- projection writes, conflicts, stream handshakes, closes, active hibernating
  sockets, reconnects, and catch-up pages;
- commit-to-browser delivery p50/p95/p99 and reconnect-catch-up p50/p95/p99;
- per-socket acknowledgement lag plus Durable Object alarm schedules, retries,
  recovered revisions, and failures;
- project-stream count compared with enabled local project count;
- local connection attempts, pending reconnect timers, credential resolutions,
  active `cloudflared` children, resolution timeouts, and token-cache hits by
  trusted origin;
- D1 reads during tagged idle windows, with zero as the required result;
- browser requests to the legacy local `/cloud-projections` endpoint, with zero
  required before compatibility retirement;
- D1 read/write query count, rows read/written, latency, response bytes, and
  database size;
- rate-limited requests;
- client projection-journal count by state, oldest due operation, retry rate,
  and terminal/unmanaged count;
- Worker version and migration version.

Cloudflare D1 metrics are retained for 31 days according to current
documentation. Export longer-term operational metrics if the service needs a
longer baseline.

## Initial Alerts and Release Gates

Initial thresholds are conservative and must be recalibrated from production
evidence:

| Signal | Alert |
| --- | --- |
| Allocation duplicate or unique-constraint invariant failure | Page immediately; suspend affected project |
| Allocation or acknowledgement 5xx rate | More than 1% for 5 minutes |
| Allocation p95 latency | More than 1 second for 10 minutes |
| D1 overloaded errors | Any sustained occurrence for 5 minutes |
| Oldest `reserved` operation | More than 30 minutes warns; more than 24 hours alerts |
| Projection conflict rate | More than 5% for 15 minutes |
| Projection write retry amplification | Any drain triggered by a browser/read request, or any attempt before `nextAttemptAt` |
| Unmanaged projection journal | Any new entry or growth without an explicit import/recovery operation |
| Connected projection delivery | p95 exceeds 2 seconds for 10 minutes |
| Projection reconnect catch-up | p95 exceeds 5 seconds for 10 minutes |
| Idle D1 statements after live/terminal settlement | Any statement caused only by elapsed time |
| Project stream reconnect rate | More than 5 reconnects/project in 5 minutes |
| Stream authorization request budget | More than one D1 membership decision or denial audit for one unchanged non-live activation fingerprint |
| Local connection single-flight | More than one handshake or reconnect timer for one project |
| Credential subprocess bound | More than one active `cloudflared` child, or a signalled child that does not exit |
| Project hub acknowledgement/alarm recovery | Any active socket behind after exhausted alarm retry |
| Browser projection endpoint use | Any request after the selected client is migrated to the unified ticket API |
| Service-token expiry | Warn 30 days and 7 days before expiry |
| Database size | Warn at 60%, alert at 75% of the current D1 per-database limit |
| Export or restore drill | Any missed weekly export or failed quarterly restore |

The first production rollout is limited to explicitly selected projects. Do not
broaden adoption until deployed tests record allocation and projection-delivery
p50/p95/p99, error/overload behavior, D1 rows read/written, active stream and
reconnect counts, idle-window request shape, revocation, and alarm recovery.
The local POC is correctness evidence, not a capacity result.

## Incident Runbooks

### Coordination or D1 Unavailable

1. Confirm Access, Worker, and D1 health separately.
2. Keep cloud-bound allocation blocked; never enable local fallback.
3. Notify clients that existing Markdown remains usable and projections are
   stale.
4. Inspect journal backlog and reservation age.
5. Recover the dependency, replay idempotent operations, and verify counters.
6. Resume project streams and verify cursor catch-up before new allocation.

### Projection Stream or Hub Failure

1. Separate Access upgrade failures, Worker errors, Durable Object errors, and
   D1 errors in telemetry.
2. Keep last applied projections visible as stale; do not enable a tight polling
   fallback.
3. Inspect D1 project revision, each active socket's acknowledged revision,
   reconnect rate, and alarm retry state.
4. If an active socket is behind, allow the armed alarm to send bounded catch-up
   from its acknowledged cursor; a socket with no acknowledgement progress is
   closed `ack_timeout` after three passes and recovers by reconnecting. If
   disconnected, verify reconnect catch-up. Duplicate delivery is safe and
   sparse catch-up revisions are expected.
5. If reconnects are storming, open the activation circuit. Do not rely on
   backoff to contain request volume.
6. Verify one typed session decision, grant reuse without membership reads, one
   stream per local server/project, and zero idle D1 reads before restoring the
   rollout flag.

### Projection Session or Reconnect Amplification

1. Disable the local rollout flag for the affected installation (automatic
   streams are off unless the local server runs with
   `MDT_PROJECTION_STREAM_ROLLOUT=true`); keep the last projection visible as
   stale, and read the pause reason from
   `GET /api/projects/{localProjectId}/cloud-sync/status`.
2. Group Worker telemetry by activation fingerprint and distinguish
   `projection.stream.session` from `projection.stream`.
3. A `401`/`403`/`404` session result must persist authorization pause. A `426`
   upgrade must persist incompatible state. Neither may schedule a timer.
4. Verify the same paused state survives server restart and browser activity.
5. Re-arm only after a connection/credential/protocol change, explicit
   membership reconciliation, successful explicit cloud operation after a
   transport-only failure, or operator retry. Routine token refresh is not a
   re-arm event.
6. Canary one project: expect one membership decision at session issue, no D1
   membership reads on grant reconnect, `101`, `ready`, and zero idle statements
   for at least 30 minutes.

### Local Credential or Reconnect Amplification

1. Stop the affected local server process tree; do not treat DNS failures after
   process exhaustion as the primary cause.
2. Record parent/child process counts and group `cloudflared access token`
   children by server PID and trusted origin without logging tokens.
3. Keep cloud projection streams disabled for that runtime until child count
   returns to zero and the shell can fork normally.
4. Verify each project has at most one connection attempt and one reconnect
   timer; coalesce `error` plus `close` and intentional catch-up close.
5. Verify credential cache hits, non-interactive background refresh, one
   in-flight resolution per origin, one active child process globally, and that
   a timed-out child blocks replacement acquisition until exit.
6. Re-enable one project and force transport failure, compound `error`/`close`,
   catch-up replacement, and credential timeout. Child and reconnect counts
   must remain bounded before broader rollout.

> **C-1 status:** failed in the 2026-08-15 incident. An idle 30-minute window
> recorded 238 membership reads and 111 denied-audit inserts. It remains a
> release blocker until live and terminal grant-gated canaries record zero
> elapsed-time D1
> statements and terminal outcomes remain paused for the full window.

### Projection Journal Amplification

1. Disable the read-triggered drain; do not delete journal files blindly.
2. Snapshot the journal and group entries by typed state/error.
3. Pause project-wide retries for authentication, membership, or project errors.
4. Quarantine missing projections as `unmanaged`; recover only from an original
   reservation or an explicit import.
5. Resume the bounded runner and verify attempts respect `nextAttemptAt`.
6. Hold the project through five former poll intervals and confirm zero
   timer/read-triggered projection or membership D1 reads.

### Suspected Duplicate Number

1. Suspend the cloud project immediately.
2. Preserve D1 audit, reservation, and counter rows plus involved local files.
3. Check project scoping, unique constraints, idempotency hashes, and migration
   state.
4. Do not rename or delete either ticket automatically.
5. Repair only through a reviewed incident decision; number reuse is forbidden.

### Lost Acknowledgement

1. Read the local operation journal and reservation endpoint.
2. If the canonical file exists, recompute its projected hash.
3. Replay acknowledgement with the same reservation.
4. If the reservation is abandoned, mark it `orphaned` for operator review;
   never allocate the number again.

### Projection Conflict Storm

1. Keep local Markdown authoritative.
2. Stop automatic projection retries for the affected tickets.
3. Inspect client versions, content hashes, and local Git divergence.
4. Reconcile canonical files through Git.
5. Explicitly republish against the latest cloud version.

### Credential Exposure

1. Delete the affected Access service token; session revocation alone is not
   sufficient.
2. Revoke its project memberships.
3. Search redacted logs and audit events for its `common_name`.
4. Create a replacement with least privilege and a new expiry.
5. Validate attribution before re-enabling automation.

## Disable and Vendor Exit

Disabling one client does not stop cloud allocations by other clients. Follow
the project-wide suspend and detach sequence in
`data-and-consistency.md` before resuming local numbering.

For vendor exit:

1. suspend every cloud project;
2. drain or retire reservations and synchronize canonical Git repositories;
3. export all D1 tables, migrations, Access membership mapping, and audit data;
4. verify each local repository's highest ticket number against the cloud
   counter;
5. remove CONFIG_DIR cloud connections from clients;
6. retain the export according to organizational policy;
7. decommission Access applications, service tokens, Worker routes, and D1 only
   after Markdown continuity and export readability are verified.

Ticket content remains usable without the cloud service. Lost membership or
counter history may not be reconstructed from Git, which is why export precedes
decommissioning.

## Official Platform Sources

Platform behavior is mutable. These primary sources were checked on
2026-08-15 and must be rechecked during `MDT-226` implementation:

- [D1 batch transaction and Worker API](https://developers.cloudflare.com/d1/worker-api/d1-database/)
- [D1 migrations](https://developers.cloudflare.com/d1/reference/migrations/)
- [D1 Time Travel and backups](https://developers.cloudflare.com/d1/reference/time-travel/)
- [D1 limits and throughput model](https://developers.cloudflare.com/d1/reference/faq/)
- [D1 metrics and analytics](https://developers.cloudflare.com/d1/observability/metrics-analytics/)
- [Validate Cloudflare Access JWTs](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/)
- [Access application token claims](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/application-token/)
- [Access service-token lifecycle](https://developers.cloudflare.com/cloudflare-one/access-controls/service-credentials/service-tokens/)
- [Interactive Access CLI tokens](https://developers.cloudflare.com/cloudflare-one/tutorials/cli/)
- [Workers rate-limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)
- [Workers Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)
- [Durable Objects WebSocket hibernation](https://developers.cloudflare.com/durable-objects/best-practices/websockets/)
- [Durable Objects alarms](https://developers.cloudflare.com/durable-objects/api/alarms/)
- [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/)
- [Workers WebSockets](https://developers.cloudflare.com/workers/examples/websockets/)
- [Workers Request API](https://developers.cloudflare.com/workers/runtime-apis/request/)
- [Bun WebSocket client](https://bun.sh/docs/runtime/http/websockets)
- [Workers secrets](https://developers.cloudflare.com/workers/configuration/secrets/)
- [Workers versions and deployments](https://developers.cloudflare.com/workers/versions-and-deployments/)
- [Workers Logs](https://developers.cloudflare.com/workers/observability/logs/workers-logs/)

## October ticket-identity stabilization rollout

Execution evidence for2026-10-26 is in
[MDT-200 production acceptance](../../CRs/MDT-200/production-rollout-2026-10-26.md):
migration0005 and Worker `88738304-310a-41fa-983c-1e2da8050153` deployed; original
MDT project reconciled and resumed at counter264/revision176. This is an
explicit reviewed project repair, not automatic adoption of other projects.
The procedure below remains the operational contract for future incidents.


The source now implements allocation protocol v2 and migration
`0005_creation_identity.sql`; this is not evidence of production deployment.
Deploy required schema before the Worker, then update all allocation clients.
The v2 Worker rejects older reservation writers, including clients without
creation identity or a local minimum. Keep the affected project suspended
through this compatibility window and through reviewed incident repair.

Follow [counter-reconciliation.md](../../../cloud/test/operations/counter-reconciliation.md)
for inventory, read-only preview, reviewed apply, and verification. For the
October incident inspect cloud257/local261 and cloud258/local262 associations,
real257/258, manual259/260, and every pending journal. A counter-only bump leaves
misassociated identities/projections unresolved. Do not fabricate legacy
creation IDs during ordinary replay, remove journals to unblock allocation, or
recreate the cloud project. Preserve before/after exports and a Time Travel
bookmark under the existing release procedure.

The local server caches manual-file diagnostics at the owner-only
`GET /api/projects/{localProjectId}/ticket-identities` endpoint.
Physical file paths stay internal; responses expose authorized relative paths.
Startup, watcher-ready/error, and file events request a bounded read-only
observation using non-interactive credentials. One pass performs at most64
claim lookups; later explicit/event-triggered passes rotate through eligible
files. There is no timer or interactive login and no write side effect.
Failed or unavailable evidence stays verification_pending. An observation error
never authorizes use of a reserved key.

MDT-201 remains the connection/binding owner; disabled/malformed/untrusted
bindings fail closed. MDT-202 may add operator-facing import/repair commands
later, consuming these core contracts. MDT-226 projection streams are unchanged.

## Explicit retained-creation recovery (MDT-200)

Use the existing local server owner authentication. Public readers and scoped
read sessions cannot access these endpoints, including HEAD and OPTIONS:

- GET `/api/projects/{localProjectId}/cloud-sync/creation-recovery` lists current
  and known legacy routes, safe metadata, exact-byte digest when readable,
  held number/receipt, lock PID/createdAt/status and the next safe action. It
  obtains no cloud credential and makes no cloud or filesystem mutation.
- POST the same path plus `/resume` with
  `{"journalId":"<discovered ID>","expectedDigest":"<inspection SHA256>"}`.
  It resumes an unfinished stored intent through RecoveryRunner. A locally
  acknowledged entry must use terminal reconciliation instead. A stale digest is a
  conflict; inspect again before deciding. `resumed` means ACK/cleanup completed;
  `retained` means the original intent remains for another explicit retry.
- POST the same path plus `/reconcile` with those two fields plus a fresh UUID
  `operationId` and reviewed `reason`. Only a verified terminal original receipt
  can be archived. `archived` returns a relative archiveId; preserve its
  `original.json` and `decision.json` under the configured journal root. Same
  operation/inputs replay idempotently. This endpoint does not bump the cloud
  counter, adopt a manual file, reserve a number or acknowledge a creation.

`manual-review-required` means no safe automated disposition was proved. Keep
all files and journals, investigate the original receipt and canonical identity,
and use the separately reviewed incident reconciliation procedure if needed.
Malformed/unreadable/oversized/receipt-less state is visible but cannot be
blindly retired. A live or unverifiable lock remains blocked: inspect its PID
and timestamp against the actual process; PID liveness alone cannot prove the
original owner. Never steal a lock based on age or delete it to bypass recovery.

Inventory errors retain valid scanned files and name the relative failure path,
its typed cause and next action. Restore unavailable worktrees/mounts or inspect
configuration/permissions. Review `git worktree list --porcelain` and
`git worktree prune --dry-run` only after confirming a root is permanently gone;
there is no automatic pruning or unsafe-number renumbering. Creation remains
fail-closed until inventory is complete.

Cached manual-file diagnostics expose lastVerifiedAt and stale. Rotating beyond
64 probes preserves unchanged evidence. File/identity/binding/credential changes
and observed authorization denial invalidate it; timestamps alone do not emit
another semantic notification. Cached evidence grants no mutation authority.

### Recovery Limits

Terminal archival requires reachable coordination even when the local journal
says acknowledged. Unprovable/receipt-less legacy state and uncertain locks stay
manual-review-required. A verified-dead legacy lock-only artifact has no shipped
retirement verb; inspection is available, but there is no safe generic clear.
Partial archives are retained without automatic GC. Retry after partial archive
failure requires re-inspection and a fresh reviewed operation UUID; existing
archive directories are never overwritten. Replaying an archived decision when
a different live intent occupies its route returns 409 and preserves that intent.
These are source limits, not instructions to delete state or steal a lock.


### Creation delivery and disable verification

Initial ACKs and later projection mutations both enter the existing project hub
queue and arm recovery before D1 commit. A successful ACK must be followed by
create delivery to already-connected clients; a later status update alone does
not prove the initial creation path. The 2026-10-26 live drill found and fixed
that bypass. No polling fallback or new Durable Object authority was added.

Ordinary disable attempts cloud suspension and retains disabled device state
even when credentials/coordination are unavailable. Confirm the actual remote
state and allocation denial before treating a project as globally suspended or
detaching installations. The deployed drill also fixed a lost resolver receiver
that had prevented this cloud call while silently retaining local disabled state.

## Local server lifecycle

The local executable remains `server/server.ts` with the existing start commands.
It builds the common application and awaits the explicit runtime start handle in
`server/bootstrap/createRuntime.ts`; only the executable owns process signals and
listener sockets. Runtime stop detaches callbacks and disposes streams, observation,
retry runners and watchers. Tests use the same application/runtime with isolated
configuration and explicit start/stop; they do not enable deployed acceptance or
change `MDT_PROJECTION_STREAM_ROLLOUT` policy.

Local runtime stop invalidates stream ownership before draining activation and
persistence. A rollout-enabled start overlapping stop cannot restore a stream or
retry timer. The journal runner drains flushes launched by its interval; explicit
foreground operations retain their own lifetime. Active identity observations
are drained without publishing after stop. No timeout race substitutes for owned
work settlement.

### Foreground shutdown admission (MDT-277)

Native executable shutdown now rejects new API admission and settles the returned promises of admitted handlers before disposing the background runtime described above. Socket closure/client disconnect is not mutation completion. After foreground settlement, runtime stop still owns projection/observation/journal/watchers/SSE disposal. A shutdown deadline or failed disposal is a nonzero recovery outcome; it does not certify that data is safe to downgrade. Configure the executable deadline with MDT_SHUTDOWN_TIMEOUT_MS (default 10000ms, range 1..300000). Do not change cloud rollout or migration policy for a native local update.
