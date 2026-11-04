# MDT-271 release discovery architecture

Status: implemented and independently reviewed on 2026-11-04. See [verification](verification.md).

## Ownership and public flow

`domain-contracts/src/release-discovery.ts` defines strict sanitized snapshots, stable candidates and portable upstream/persistence/request schemas, reusing MDT-270 build identity. It owns the existing Zod dependency; new shared/server release modules consume those schemas without adding a dependency. `shared/services/release-discovery/{policy,provider,store,ReleaseDiscoveryService}.ts` owns the feature. `server/bootstrap/createRuntime.ts` constructs one service, starts it explicitly and awaits its stop. Construction performs no I/O or scheduling. Offline discovery never gates normal startup. `server/modules/system/releases.ts` is a thin transport registered through the module public entrypoint.

Owner-only endpoints: GET `/api/system/releases`, POST `/api/system/releases/check` with empty body, PUT `/api/system/releases/settings` with exactly `{enabled:boolean}`. Queries are empty. All responses are no-store, sanitized snapshots; errors contain bounded categories, never raw upstream data, headers, credentials or local paths. Prefix policy is case-insensitive and covers every method. No SSE event or notification UI is added here. MDT-272 owns presentation/delivery.

The fixed source is `https://api.github.com/repos/andkirby/markdown-ticket/releases/latest`, anonymous, stable-only, without redirects. Neither caller nor provider may choose a fetch target, command or file path. A candidate must be non-draft, non-prerelease, have a bounded `vMAJOR.MINOR.PATCH` tag, positive safe integer release ID, valid timestamp and the exact corresponding official GitHub tag URL. Discard body/assets. Compare numeric components with BigInt; only clean release identities compare. Development/unknown identities are non-comparable. Equal and older candidates are up-to-date with respect to the checked feed, never updates.

## Configuration and lifecycle

Persist `[updates] enabled = false` by default in the existing global `config.toml`. Register `updates.enabled` as global editable Settings metadata with a strict boolean patch validator. Dedicated settings controls call the existing configuration application service and global adapter, then refresh discovery. Generic config writes also invoke refresh. No rendered Settings checkbox is claimed by this ticket. The service watches only config.toml in CONFIG_DIR so other same-host backends observe atomic replacements; it owns and closes that watcher.

Automatic cadence: six hours after a successful check. Manual hard cooldown: 60 seconds. Failure backoff: 60 seconds doubled per failure, capped at six hours. Provider Retry-After (seconds or HTTP date) and exhausted rate-limit reset can extend this bound and are never shortened. Both manual and scheduled checks honor the same nextAllowedAt. Scheduled checks additionally revalidate nextScheduledAt under the acquired lease when the timer fires; a timer armed before another backend advances the schedule cannot bypass that newer deadline. Timers clamp to the platform maximum and re-evaluate deadlines. An 8-second timeout covers headers and streamed body; body maximum is 256 KiB. Anonymous 304 is budgeted like every request.

Start registers ownership and schedules without awaiting upstream HTTP. Disable cancels timers, aborts and awaits owned work. Stop closes watchers, clears timers, aborts and awaits both checks and configuration refresh work; no detached Promise may write afterward. Generation checks fence completion after disable/stop. Aborted operations retain their durable reservation and an interrupted outcome. Native shutdown deadlines remain owned by MDT-277.

## Filesystem authority and process coordination

One installation namespace is CONFIG_DIR, identified by a persisted UUID. Multiple backend artifacts sharing it compare their own identity against the same candidate. This is local same-host filesystem coordination, not distributed or network-filesystem support.

`CONFIG_DIR/updates/control.json` holds schema version, installation UUID, attempt/success times, nextAllowedAt, nextScheduledAt, failure count and sanitized error. `cache.json` holds only validated candidate, bounded ETag and check timestamp. Cache size is at most 16 KiB; control and lease are at most 4 KiB. Files are mode 0600, directory 0700, reads require bounded regular files without following symlinks; writes use same-directory exclusive temporary files, sync and atomic rename. Control corruption fails closed (no HTTP), while metadata corruption yields unavailable and discards conditional ETag without erasing the separate budget. Missing control alongside existing metadata also fails closed. A genuinely empty installation initializes control lazily under lease.

A same-host exclusive lease records hostname, PID and random ownership token. Only the matching token releases it. Reclaim only a demonstrably dead same-host PID under an exclusive reclamation guard, rereading unchanged ownership before removal. Malformed, foreign-host and uncertain ownership fail closed. No process is killed. A busy lease returns the current snapshot, without queueing another upstream call. Same-process callers join one Promise.

Before HTTP, persist the attempt and minimum next deadline under lease; failure to reserve means no HTTP. Persist provider header deadlines before reading the body. Hold the lease through the operation. A crash therefore retains the budget; subsequent lease recovery never resets it. Cache and control are separate atomic records, with cache committed before successful control: interrupted writes may yield unavailable/stale data, never an invented success. Never report freshness without matching successful timestamps. Refresh/stop are awaited before lease release.

304 with a validated candidate refreshes checkedAt and lastSuccessAt, retaining ETag if omitted. 304 without usable metadata is invalid-response, clears any unusable conditional token and waits for the next eligible unconditional request. Corrupt metadata can be replaced by the next eligible valid 200. Corrupt control/uncertain lease requires operator repair with the backend stopped; no automatic budget reset.

## Snapshot semantics

State: disabled, available, unavailable. Comparison: update-available, up-to-date, non-comparable, or null when no comparable candidate exists. Candidate can be retained after failure, but state is unavailable and freshness stale; comparison describes that dated last-known candidate. Fresh requires an enabled successful check younger than six hours with no newer failed attempt. Otherwise stale (candidate exists) or empty. Expose current identity, installation UUID, checking, attempt/success times, next permitted/scheduled times and bounded error category. Up-to-date is never used as a substitute for unavailable.

Failures distinguish network, timeout, no-release (404), rate-limited (403/429), invalid-response, response-too-large, upstream (other non-success), cache-corrupt, storage, coordination and interrupted. Startup continues on all failures. No updater, asset download, CLI command, preview feed or persistent notice is included.

## Verification contracts and accepted tradeoffs

Before implementation, freeze behavior tests covering policy/provider boundaries, restart persistence, cross-process exclusion/reclaim, corruption, 200/304 variants, retries, single-flight, timers, disabling and stop settlement. API tests use the common app for owner/anonymous/scoped readers, strict inputs, persisted opt-in and ticket access during failed discovery. Browser acceptance may use the existing ephemeral E2E wrapper; no running user server is restarted. Independent final review checks each AC against recorded evidence.

The feature-specific lease mirrors the established local operation-journal safety protocol without coupling update discovery to cloud business logic. No generic lock refactor, database or new dependency is introduced. Hard crash between a response arriving and durable header recording cannot preserve information the process never committed; the pre-request reservation still bounds retries. Single-writer auth/config limitations remain governed by their existing owners; discovery coordination does not imply distributed auth support.

Provider policy sources: [GitHub rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api), [GitHub REST best practices](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api). Conditional quota exemption is documented for authenticated requests; anonymous requests retain the full budget policy.
