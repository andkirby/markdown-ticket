---
status: frontend-approved-backend-proposed
date: 2026-11-02
ticket: MDT-179
---

# Cache document trees and refresh changed metadata

## Status and approval record

**Current delivery: shared frontend retention approved and implemented in MDT-179. Incremental backend caching remains Proposed MDT-275, subject to its PoC and required review corrections.**

The user approved implementation with maintainable architecture first on 2026-11-03. D1/D2 are the frontend delivery; D3–D7 remain the separate backend proposal. Historical technical review verdicts below remain evidence, not backend implementation approval. Rejected and deferred choices remain visible so they are not accidentally reintroduced.

| ID | Decision | Status | Reason |
|----|----------|--------|--------|
| D1 | Cache a loaded document tree rather than reload it while typing. | **Approved — user direction** | Matching is already fast; acquisition is the cost. |
| D2 | Retain bounded, in-memory project entries across palette close and project switching. | **Approved — this delivery** | Returning to a known project can reuse its tree. Scope entries to the current backend/access context. |
| D3 | Add one backend metadata/tree cache owner shared by document discovery consumers. | **Recommended — approval pending** | Frontend caching alone does not remove extraction on background validation. |
| D4 | Refresh known changed files using existing watcher events; merge changes before publishing. | **Recommended — approval pending** | Supports sliced filesystem work without new tracker/index services. |
| D5 | Use conditional GET with a representation ETag, after authorization and freshness checks. | **Recommended — approval pending** | An unchanged ready snapshot needs no body download. |
| D6 | Return the complete current tree when it changed; defer wire-level patches. | **Recommended — approval pending** | The measured tree is about 60KB; patch history, ordering and replay add unnecessary maintenance now. |
| D7 | Recover from unknown watcher coverage with full reconciliation, including metadata rereads. | **Recommended — approval pending** | A lost event cannot be reconstructed from an unchanged cache revision. |
| D8 | Use `mtime > lastRefreshTimestamp` as the sole refresh algorithm. | **Rejected — technical review** | Misses deletion, retained timestamps and refresh-cutoff races; still requires directory discovery. |
| D9 | Discard every project entry on each ordinary project switch. | **Rejected — technical review** | Defeats the requested benefit. Access/config changes still invalidate affected entries. |
| D10 | Treat SSE history or a wall-clock timestamp as a reliable replay cursor. | **Rejected — technical review** | Current reconnects are lossy; there is no durable document delta/replay contract. |
| D11 | Keep watchers alive solely because a project is cached. | **Rejected — technical review** | Violates the existing zero-project-watchers-with-zero-SSE-clients invariant. |
| D12 | Persist trees in localStorage, IndexedDB, disk or a database in this round. | **Deferred** | Adds schema, access-change, cross-tab and cleanup work without measured need. A page/process restart may rebuild. |
| D13 | Introduce a document delta endpoint, durable event journal, new cache library or global cache migration. | **Deferred** | Reconsider only from measured payload/scale needs. MDT-105 is Proposed, not installed infrastructure. |
| D14 | Revalidate once per minute by a new frontend polling loop. | **Rejected for this round** | Preserve SSE/reconnect lifecycle. Age may trigger an on-access check; it is not a new live polling channel. |

## Independent Astra review — 2026-11-03

**Verdict: CONFIRM WITH REQUIRED CHANGES.** This is conditional design confirmation, not user approval or implementation acceptance. The reviewer inspected draft SHA256 `c22e2044712cef34753cf2c1a3af426b7ad869075d9183731259fb6fcd45c710` against current source. No code edits or suites were run; the findings are source-derived risks, not reproduced defects in an implemented cache.

Required corrections remain open:

1. **Make access/config validity enforceable.** Specify who owns the access generation and its invalidators. Current auth mode equality does not establish unchanged remote authorization. Require authorized revalidation before showing retained protected rows after uncertain access/config or an unverified interval; state the accepted stale-display/detection window. Do not promise immediate revocation detection or safe offline private reuse.
2. **Define complete watcher coverage and bounded recovery.** A ready watcher alone is insufficient: the current single-file watcher recognizes `.md`, while discovery also admits configured `.html` files. Verify expected paths and all watcher generations/readiness; invalidate coverage before stop/reconfiguration. Settle bounded-age full reconciliation on access even under apparently healthy coverage, rereading metadata despite retained timestamps. Without an event/access trigger, a continuously idle view has no bounded silent-miss recovery. A watcher correction must be acknowledged separately from preservation.
3. **Preserve failure provenance across the whole discovery path.** ConfigRepository can turn read/parse failures into defaults, and PathSelectionStrategy can return a partial tree after failed enumeration. Config, traversal and metadata need complete/incomplete/error outcomes before anything is declared fresh or returned as 304. A returned array from the uncached path is not proof of completeness. Record any changed public failure semantics explicitly.

**Delivery recommendation from Astra:** start with the shared frontend reader, retained per-project snapshots and single-flight/coalesced existing GET refresh. Treat incremental backend caching as a separate measured slice if reducing backend I/O is accepted as an objective. ETags alone save transfer, not extraction.

The review otherwise confirms bounded retention, local matching, one backend metadata owner if introduced, full changed responses, favorites-aware validators, authorization before 304, missing-body recovery and lifecycle safeguards. Add an explicit runtime-local limitation: cache maps, single-flight, clear and coverage do not coordinate between processes; validators need a representation hash or non-colliding runtime epoch plus response generations.

Before backend acceptance, extend the retained-cache PoC to cover real-source parity/read counts; configured single HTML and watcher gaps; access/config transitions; injected config/read/readdir failures; deterministic publication/clear/eviction/shutdown races; favorites-only validators; restart/multiple-runtime validator isolation; and measured heap/queue limits. These checks remain **unverified**.

## Context and decision drivers

The [repository PoC](poc.md) measured 236 returned documents, 433 metadata file reads (~4.54MiB), backend GET median 98.8ms / p95 179.7ms and first observed 906.9ms. Browser matching p95 was 0.1ms. The initial acquisition is worth avoiding; tiny query-matching costs do not justify a search index.

Priorities are fast repeat visits, correct add/change/delete handling, current-project/access isolation, bounded memory, compatibility with lazy watchers and a small maintenance surface. Cross-project document search, document bodies, parser changes and new file eligibility remain outside the outcome.

This is a proposal for replacing the earlier per-open/discard-on-switch recommendation in [architecture.md](architecture.md), not evidence that caching currently exists. The performance PoC measured the existing uncached path; it did not benchmark this proposed cache.

## Decision outcome

Recommend bounded frontend retention per project plus one backend metadata/tree cache, refreshed from known file changes and recovered through full reconciliation when coverage is unknown. Keep the full response body when changed and use conditional validation when unchanged. This balances the measured acquisition cost against maintenance complexity; the backend scope and recovery contract remain pending user approval.

## Verified fit and required changes

| Existing owner | Verified behavior | Cache implication |
|----------------|-------------------|-------------------|
| `server/services/TreeService.ts` | Constructs a new DocumentNavigationStrategy on each document-tree request. Traversal extracts metadata before final configured-path filtering. | Current requests rebuild; adding only a frontend map does not provide backend reuse. Separate eligibility enumeration from metadata hydration before claiming incremental reads. Preserve the returned eligible set. |
| `DocumentNavigationStrategy` / `FileOperationInvoker` | Strategy owns a new invoker; the invoker owns its metadata command/cache. Runtime watcher invalidation targets DocumentService's separate invoker. | Do not assume existing invalidation already reaches a future retained tree. Wire one explicit metadata owner; preserve the separate document-content cache behavior. |
| `ExtractMetadataCommand` | Reads complete files for the H1 and turns read errors into null metadata. | A refresh must distinguish a real absent title from a failed read; otherwise a transient error becomes a falsely fresh cached result. This needs a narrow internal result contract. |
| Watcher facade and lifecycle | File events identify project/path/add/change/unlink. Project watchers stop after the last SSE subscriber, following a 5s debounce. | Invalidate before debounced SSE delivery. Track watcher coverage gaps; retaining cached data must not pin watchers. |
| `DocumentService` | Enriches discovered trees with current document favorites. | Cache discovery metadata separately from favorites. HTTP validators must cover the final enriched response. |
| `server/http/projectAccess.ts` / document router | Resolves project visibility before discovery. | Preserve that order for hits and 304 responses. A cached tree must never bypass project authorization. |
| `DocumentsLayout.loadDocuments` / `authFetch` | The current reader handles 404, then `response.ok` + JSON; it has no explicit application-level 304 reuse branch. | Introduce conditional handling through the shared reader before enabling it. Do not try to parse an empty 304 body or turn it into a loading error. |
| Runtime/system cache clear | Runtime owns service construction/disposal; owner maintenance clear currently clears the document file invoker. | Wire retained-tree invalidation into clear/disposal; do not leave an old snapshot able to repopulate after clear. |

The current `document-change` SSE payload has no metadata delta. This proposal uses it as an invalidation signal. Receiving it does not itself update a title or prove that the backend refresh has completed. The [event-system owner](../../architecture/event-system/EVENT_SYSTEM.md) explicitly requires resync after reconnect and has no polling fallback.

## Proposed ownership and cache keys

**Backend:** one proposed `DocumentTreeCache` service per application runtime, constructed/disposed in `server/bootstrap/createRuntime.ts`, called by DocumentService, with traversal and eligibility still owned by TreeService. One owner stores file metadata, dirty paths, a published immutable tree, pending work and validation state. Do not add independent caches in the controller, strategy and endpoint.

Backend entry identity includes the stable local project ID, resolved project/document root identity, normalized discovery configuration and an extraction-schema version. Relevant configuration includes document paths, exclusions, maximum depth and ticket path. A code/name alone is not enough: projects can move or be replaced. No new public root-path disclosure is required.

**Frontend:** one shared document-discovery reader/cache, reused by Quick Search and Documents View rather than two independent tree loaders. Project entries survive ordinary palette close/switch. Key them by backend origin/instance, stable project identity and current access generation; keep response validator and verification state with the data. A late request may update its still-valid project entry but must never replace the active other project's results.

Keep only discovery metadata and the necessary presentation fields; do not cache document bodies or HTML preview tokens here. Favorites remain separate state and are attached/reconciled through their existing owner. Searchable fields remain filename/default title; the path identifies/disambiguates a result.

## Proposed flows

### First load and return to a project

1. Resolve the current authorized project/access context. On cache miss, start one asynchronous discovery request; typing and other result groups remain usable.
2. With a reusable entry in the same valid context, show its last verified tree immediately while checking if revalidation is needed. An access/configuration uncertainty is a reason to withhold old rows until resolved, not to show potentially out-of-scope data.
3. On activation/reopen, issue a conditional check when invalidated or coverage/age needs checking. Reuse one in-flight request per key; switching views must not multiply scans.
4. Backend checks authorization and current discovery identity, then validates/refreshes the snapshot as needed. Only a ready, reusable representation may produce 304. Changed data returns 200 with the complete tree.
5. Client keeps cached data on 304 or atomically replaces it on 200. Close/switch stops active-result delivery; it does not evict valid inactive project entries.

**Result:** returning to a cached project can be immediate, with no full body download when unchanged. It cannot guarantee zero filesystem work after an idle/watch gap or zero network work during validation.

### Incremental refresh while coverage is healthy

1. The raw backend event immediately marks its project/path dirty, before the facade's existing debounced broadcast.
2. Coalesce duplicate paths and bursts. Resolve their final state at processing time: create-then-delete needs no row; delete-then-create requires the new file metadata. Rename is old-path removal plus new-path admission, not a preserved path identity.
3. Reuse the same eligibility rules. Read new/changed eligible files; remove deleted ones; update ancestor folders/pruning and stable ordering. Do not read outside-scope content to populate a cached row.
4. Process against a captured generation and record events arriving during the work. Publish a coherent replacement snapshot atomically; events after that snapshot's cutoff remain pending. Do not advance a wall-clock watermark and erase late work.
5. Increment the internal snapshot revision only after publication. A revision is local snapshot identity, not a promise that no later filesystem changes exist.

### Recovery when coverage is unknown

Mark the entry unverified after watcher stop/start/error, server restart, configuration/root changes or uncertain event coverage. Reconnect always forces a validation path; an unchanged old revision alone cannot justify 304.

Perform a bounded full eligible-path reconciliation, including additions/deletions and metadata rereads when events may have been lost. A `path + mtime + size` inventory is a useful optimization but cannot guarantee content equality when timestamps are preserved. The initial recommendation is correctness-first recovery, accepting an occasional full refresh after a gap. It does not rerun full extraction on every healthy project switch.

Keep a dirty journal during the rebuild and catch up changes before declaring the snapshot ready. Directory events, unknown event shapes or dirty-set overflow may fall back to full reconciliation rather than add fragile path-patching rules. No durable journal or SSE replay protocol is introduced.

## Validation, timestamps and HTTP

- `lastCheckedAt` means a completed validation, not the start of a request or last attempted refresh. A failed refresh must not make the snapshot look newer.
- Use an opaque representation ETag rather than a timestamp as the client validator. Include any response-affecting favorites/config/schema changes. An internal tree revision without those inputs is insufficient.
- Recommended HTTP policy: private, revalidated responses, with appropriate credential-varying behavior; never shared/public caching of private trees. `private` controls shared-cache storage; `no-cache` requires validation before HTTP-cache reuse. [RFC 9111](https://www.rfc-editor.org/rfc/rfc9111.html#name-cache-control)
- Authorization precedes conditional response handling. A matching If-None-Match does not convert a forbidden/not-found response into 304. The conditional GET semantics are defined by [RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#name-evaluation).
- Read-only/share clients may be unable to access the owner-only cache-clear endpoint. Automatic cache correctness must not depend on that endpoint.
- Do not introduce a timer-driven frontend refresh channel. A proposed one-minute age threshold can trigger an **on-access** reconciliation; its value and the need for a safety audit during continuous watcher coverage require the cache PoC below. Age is a freshness policy, not evidence that files did or did not change.

## Edge-case review

| Case | Required proposal behavior |
|------|----------------------------|
| No changes; return to cached project | Reuse its metadata; healthy verified backend snapshot avoids file rereads and may return 304. |
| Title changes; file mtime retained | An observed change event forces reread regardless of stat equality. Unknown coverage uses full recovery. |
| File deleted, renamed or moved across configured boundary | Remove old identity, admit new path only under the existing eligibility rules; update empty folders. |
| Atomic save / same-path replacement | Use current final file identity/state, not only the earlier event's mtime or inode. |
| Changes during initial build/refresh | Retain later dirty events; generation-check before publish; never clear a newly added dirty flag accidentally. |
| Repeated event / overlapping configured roots | Deduplicate normalized project-relative identities and dirty work. Do not duplicate rows. |
| Burst from Git checkout / directory rename | Coalesce; reconcile structural uncertainty. Bound the queue and permit full recovery instead of thousands of refresh jobs. |
| Continuous writes | Do not loop forever to obtain a perfect quiet instant. Bound work per request/batch; keep pending state explicit and return a retryable failure if a verified representation cannot be produced within the budget. |
| Slow old response after A → B → A | Check project identity, access generation, configuration and request generation before delivery. Never cross-populate B or overwrite newer A. |
| Lock/logout/read-token/share change or revoked visibility | Change access generation and hide/clear affected frontend entries; deny server hits/304 without exposing old names or paths. Do not stale-serve after authorization failure. |
| Project ID reused, root moved, project deleted | Invalidate identity generation and cancel pending publication. Never attach the old snapshot to a replacement project. |
| Config changes while palette closed | Compare the effective discovery fingerprint on validation; retire old eligibility before serving. Invalid/unreadable config is not proof of a valid empty tree. |
| Watcher stopped, failed or still starting | Mark coverage unknown; wait for relevant ready/recovery before trusting event-only freshness. Existing ready/error signals need explicit cache wiring. |
| SSE disconnect/reconnect / background browser tab | Keep last verified data only within the same authorized context; show refresh/stale state as appropriate; reconcile on return/reconnect. No lost-event replay assumption. |
| Network/read error | Preserve the last verified snapshot as stale only when its access/config context remains safe. Retry on an explicit lifecycle trigger or user action, not an unbounded loop. Genuine no-title and read failure must be distinguishable. |
| Backend restarts or cache entry evicted | Rebuild normally; old validators must not match a different representation. In-memory data is an optimization, not durable state. |
| 304 arrives without a valid local representation | Discard the unusable validator and retry once without it. Do not display an empty tree, parse a missing body or enter a conditional-request loop. |
| Favorite changed without file content change | Re-enrich the response and change its ETag; a metadata-only revision cannot hide the favorite update. |
| Different clients or browser tabs | Share backend metadata work; keep frontend entries isolated by access context. One client abort must not cancel shared work still needed by another. |
| Oversized tree or cache pressure | Enforce byte/count limits and evict LRU inactive entries. Oversized projects may use an uncached response; never truncate the eligible set as an eviction strategy. |
| Force cache clear while refresh is pending | Increment generation, clear retained metadata/tree state and prevent the older job from repopulating it. Preserve existing content-cache clearing. |
| Runtime shutdown | Detach listeners, cancel queued work, drain/cancel owned refreshes and block late publication; do not leave timers or watchers pinned. |
| Unsupported files, HTML, ticket subdocuments | Preserve current discovery/kind/preview boundaries. Cache reuse grants no new file or execution permissions. |

## Maintenance and resource limits

Use bounded in-memory maps with LRU eviction, not a persistent database. Set both per-project/total byte and entry-count limits for the backend and frontend; include dirty queues and in-flight work, not only serialized JSON. Define behavior for one active oversized project. Initial numerical limits require a retained-heap/cache PoC; the 60KB response is not an estimate of JavaScript heap usage.

Prefer the existing 100ms event burst scale for coalescing, but do not depend on timer expiry for invalidation correctness. A cleared cache retains at most the small identity/generation state needed to reject late work. Healthy cache entries create no watcher subscriptions or periodic jobs by themselves.

Record bounded diagnostics: hit/miss, dirty-path count, metadata rereads, full reconciliations and their reason, build duration, byte estimate/evictions, watcher coverage state and refresh failures. Avoid file contents and credential values in logs; read-only clients must not gain owner diagnostics. A small service status seam is sufficient; no new settings/dashboard is required.

Keep the new cache local to document discovery. [MDT-105](../MDT-105-unify-and-make-cache-configurable-across-backend-s.md) remains Proposed and discusses a broader cache migration; this document neither implements that migration nor treats its library choice as current infrastructure.

## Options and consequences

| Option | Benefits | Costs / verdict |
|--------|----------|-----------------|
| Existing uncached API + frontend snapshot only | Smallest change; fast typing and cached project returns. | Every validation still extracts the tree; insufficient for incremental backend work. Viable reduced first slice if scope must stay small. |
| Per-project frontend reuse + backend event-driven snapshots (recommended) | Avoids repeated parsing; supports changed-file refresh and existing document consumers. | Requires explicit ownership, watcher coverage, recovery, access and memory controls. More than a small Quick Search hook. |
| Timestamp scans | Understandable; no event journal needed. | Requires inventory scans and deletion handling; timestamp alone is not a safe cursor. Reject as sole correctness mechanism. |
| Periodic full rebuild | Simple recovery; can bound age if requested. | Pays repeated I/O and adds a polling policy. Use on-demand recovery; no new timer loop in this round. |
| Persistent index / client delta protocol | Potentially useful for much larger corpora or remote transfer. | Adds schema migration, replay/gaps, ordering, tombstones and operational cleanup. Deferred without evidence. |

The recommended option trades some backend lifecycle work for faster repeat loads. It cannot promise that every return is instantaneous: invalidation, eviction or a coverage gap can require a full refresh. A cache correctness failure must fall back to the authorized uncached path, not silently broaden eligibility or return a false no-results state.

## Confirmation before implementation approval

The existing PoC proves uncached acquisition and local matching costs only. The following are **pending**, not green evidence:

1. A disposable retained-cache PoC on this repo: warm hit performs zero metadata body reads; one changed eligible file rereads only that file; deletion/rename removes the correct entries; unchanged conditional GET avoids the body.
2. Paused watcher/reconnect and metadata-preserving replacement cases: require recovery and compare the result with a fresh uncached discovery baseline.
3. Deterministic race checks: build/edit, clear/build, config/build, project switch, eviction/build, duplicate requests, shared-request abort and shutdown. No late resurrection or cross-project delivery.
4. Auth/share/readonly matrix including hits, 304, stale data and denial; favorites-only ETag changes; invalid config and read errors.
5. Retained heap, LRU/oversized-entry and queue limits; timings for healthy return, single-file change, burst and recovery. Select concrete limits only after measurement.
6. Contract tests for the eligibility/hydration split: exact same returned paths/kinds/title semantics as the uncached owner, including configured files/paths, depth, exclusions and root/ticket rules. No parser or discovery fixes hidden in caching.

**Approval still needed:** the recommended backend/frontend cache scope and its recovery/stale-data contract. The user-approved loaded-tree direction remains valid. Until that decision is accepted, this document does not replace canonical workflow obligations or authorize product code. If accepted, revise MDT-179 requirements/architecture/tests/tasks in stage order; make backend cache ownership/recovery a distinct execution slice rather than silently expanding the existing frontend task.

## Related evidence and ownership

- [Performance PoC](poc.md) and [raw samples](poc-performance-results.json).
- [Current UAT brief](uat.md), [architecture proposal](architecture.md), and [research reconciliation](research-document-search.md).
- [Event-system architecture](../../architecture/event-system/EVENT_SYSTEM.md): lazy watchers, SSE-only delivery and reconnect resync.
- [MDT-160](../MDT-160-document-sse-cache.md): document content/metadata freshness contract.
- Source owners reviewed: TreeService, DocumentService, DocumentNavigationStrategy, ExtractMetadataCommand, FileOperationInvoker, WatcherLifecycleManager, watcher facade, runtime composition, project visibility guard and system cache-clear handler.
- No `docs/adrs/` directory exists in this checkout. This is a ticket-local decision draft, not a newly numbered global ADR or an implemented-system owner document.

## Delivery decision — 2026-11-03

User authorized implementation with maintainability first. APPROVED for this delivery: one shared frontend reader, bounded retained project trees and coalesced existing GET refresh; see architecture.md for concrete access/freshness owners and limits. Backend incremental caching remains PROPOSED as MDT-275 under epic MDT-228, subject to the three required Astra corrections and separate PoC. The earlier combined backend design is not approval to implement it within MDT-179.
