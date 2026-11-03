# Self-update and notifications: gap analysis and delivery tickets

- Source: [MDT-269 research](./research.md); evidence snapshot 2026-11-03.
- Parent epic: [MDT-251 — Make MDT available as an app](../MDT-251-mdt-app.md); MDT-269–274 are grouped here alongside existing app navigation work.
- Ticket creation authorized by the user; all five follow-ups remain Proposed. Creation does not approve implementation or make these target behaviors current architecture.
- Each primary ticket contains its own gap analysis, scope, numbered acceptance criteria and verification obligations. This register maps shared gaps to their delivery owner.
- Existing Sonner, SSE, configuration and auth infrastructure are reuse candidates, not evidence that persistent notices or safe self-update already exist.

## Delivery and dependency map

| Order | Ticket | Scope | Depends on | Acceptance criteria |
|---|---|---|---|---|
| 1 | [MDT-270](../MDT-270-release-identity-and-publication.md) | Running build identity and stable GitHub Release publication | None | AC-1–AC-10 |
| 2 | [MDT-271](../MDT-271-cached-release-discovery.md) | Cached, opt-in installation-owned release discovery | MDT-270 | AC-1–AC-12 |
| 3 | [MDT-272](../MDT-272-persistent-update-notifications.md) | Persistent owner notices, personal state, audience filtering and reload awareness | MDT-271 | AC-1–AC-12 |
| Parallel after 1 | [MDT-273](../MDT-273-managed-update-recovery-poc.md) | Disposable managed-install POC and explicit safety verdict | MDT-270 | AC-1–AC-12 |
| After 3 and positive POC | [MDT-274](../MDT-274-owner-controlled-managed-updates.md) | Production plan/apply/progress UI over a proved host adapter | MDT-272, MDT-273 | AC-1–AC-12 |

- Discovery and notifications can ship without managed replacement.
- A negative/inconclusive MDT-273 outcome leaves execution disabled. A terminal research status alone is insufficient for MDT-274: its acceptance gate requires reviewed positive evidence for the actual adapter/platform/layout.
- MDT-269 is linked as research context, not a blocking dependency; its Proposed lifecycle status does not prevent follow-up specification.
- Native `dependsOn` relations express sequencing. MDT-269–274 use the existing Approved MDT-251 epic; their own Proposed statuses and dependency order remain unchanged.

## Gap register

| Gap | Verified current state and evidence | Missing capability / consequence | Owner and closure criteria |
|---|---|---|---|
| G1: release identity | Root package `0.0.0`; server/CLI/MCP `1.0.0`; CLI/MCP hardcoded versions; no build identity in system status. [Research RQ1](./research.md#rq1-current-capabilities-and-integration-seams) | Cannot prove which code each process/browser serves or compare safely | MDT-270 AC-1–AC-6: embedded per-consumer identity, source/Docker parity, honest unknown/dev states, protected diagnostics and clean MCP stdout |
| G2: published release feed | Live Releases list empty; latest 404; tags through v0.34.0; local procedure only pushes tags. [Publication evidence](./research.md#live-publication-evidence) | A Releases-based checker has no usable feed | MDT-270 AC-7–AC-10: exact-tag publication, failure/idempotency behavior and authorized read-back evidence |
| G3: discovery/read model | No application release checker/cache. [Discovery policy proposal](./research.md#proposed-policy) | Cannot distinguish newer/equal/development/unknown/offline states | MDT-271 AC-2–AC-3, AC-5–AC-8: correct comparison, durable conditional cache and explicit failure/freshness |
| G4: check ownership/settings | Existing runtime/config ownership, no update check policy. [Runtime/config seams](./research.md#rq1-current-capabilities-and-integration-seams) | Duplicate callers could bypass cooldown or outlive shutdown; unexpected outbound requests | MDT-271 AC-1, AC-4, AC-9–AC-12: opt-in, single-flight/backoff, protected configuration, no post-stop work, offline ticket access |
| G5: persistent notices | Sonner is transient; EventBus/EventHistory are bounded in-memory diagnostics. [Notifications](./research.md#rq3-notification-integration) | Update facts disappear; no per-version read/dismiss/snooze semantics | MDT-272 AC-1–AC-5, AC-8, AC-11–AC-12: durable notice facts, isolated personal state and accessible actions |
| G6: notification privacy/resync | SSE reconnect is lossy; projectless events can reach scoped readers. [Current seams](./research.md#rq1-current-capabilities-and-integration-seams) | New owner notices could leak or remain stale after disconnect/auth downgrade | MDT-272 AC-6–AC-7: authoritative resync and privacy at API, SSE and browser-cache boundaries |
| G7: new release versus stale tab | No shared frontend/backend build comparison. [Notice states](./research.md#rq3-notification-integration) | Reload may be confused with successful installation; input may be lost | MDT-272 AC-9–AC-10: separate mismatch state, explicit reload and unsaved-input protection |
| G8: managed installation boundary | Source and locally built Compose supported; no managed updater identity/supervisor. [Feasibility](./research.md#rq4-execution-feasibility-and-recovery) | Cwd/ports do not safely identify the replaceable installation | MDT-273 AC-1, AC-5, AC-10–AC-12: supported layout/process owner, unmanaged refusal and go/no-go report |
| G9: pinned/staged candidate | Branch pull can exceed advertised version; builds overwrite output and Vite empties dist. [Earlier proposal corrections](./research.md#corrections-to-the-august-updater-proposal) | Failed build may damage serving assets or install an unintended commit | MDT-273 AC-2–AC-3, AC-10: trusted exact target and separate frozen-dependency build with old release preserved |
| G10: operation lifecycle | Start script kills by port; no update operation record/lock/recovery protocol. [Managed transaction proposal](./research.md#proposed-managed-update-transaction) | Requester/backend exit can leave ambiguous partial activation | MDT-273 AC-4–AC-7, AC-11–AC-12: persistent ownership, graceful stop and interruption drills |
| G11: rollback/data compatibility | No proof that old code can read changed data/config; cloud migrations have separate deployment authority. [Recovery limits](./research.md#proposed-managed-update-transaction) | Code rollback may be unsafe; credentials/tickets/journals must survive | MDT-273 AC-8–AC-9, AC-11–AC-12: compatible rollback, incompatible recovery-required and before/after preservation evidence |
| G12: controlled production apply | No installation capability/plan/apply surface. [Execution proposal](./research.md#proposed-managed-update-transaction) | No safe owner-triggered action over a proved adapter | MDT-274 AC-1–AC-5: operator opt-in, reviewed plan, revalidation, scope/CSRF checks and idempotent exclusive apply |
| G13: progress across restart | No authoritative updater operation shared with browser. [Execution proposal](./research.md#proposed-managed-update-transaction) | Closed tabs/missed events could lose or duplicate operation state | MDT-274 AC-6–AC-7, AC-11: persistent progress, reconnect snapshot, redaction and truthful cancel/retry |
| G14: production completion/recovery | No identity-verified multi-consumer update acceptance. [Proof gates](./research.md#rq5-delivery-sequence-and-proof-gates) | A successful HTTP response could hide mixed versions or failed activation | MDT-274 AC-8–AC-10, AC-12: verify actual identities/health, compatibility-aware recovery and real-supervisor evidence |

## Defaults and decisions carried into tickets

- Stable-only, operator-enabled discovery; a new installation makes no background release request until enabled. This is a scoped proposed MVP default, not an existing setting.
- Execution requires a separate operator opt-in plus owner authorization and a positive POC. Enabling discovery does not enable replacement.
- Installation-wide facts persist outside the serving tree; personal notice state initially remains browser-local, isolated per installation.
- Source checkout and current Docker deployment receive manual guidance until a managed adapter is proved. No automatic `git pull`, stash/reset or broad port kill.
- Architecture still chooses contracts, scheduling limits, trusted identity policy, state layout, UX placement, retention and the first supported managed platform; those decisions must be explicit before dependent implementation.

## Deferred gaps and triggers

| Deferred capability | Current gap / reason to defer | Trigger for a separate ticket |
|---|---|---|
| Published Docker image updates | Compose currently builds source; no verified correlated image/digest feed | Operator chooses registry distribution; define reproducible frontend/backend/MCP artifacts and trust policy first |
| OS/browser push and email | No permission/subscription/sender infrastructure; plain HTTP LAN may lack secure-context APIs | Explicit closed-app delivery need and a running sender; then research opt-in, secure contexts and channel preferences |
| npm updater or native desktop/binary | Package metadata is not proof of distribution; no supported binary installer established | Confirmed publication/installer decision and package-manager ownership |
| Cross-device personal inbox | Browser-local preference model has no per-human server identity | Requirement for synchronized read/dismiss state and identity/storage model |
| Viewer-facing reload notices | Owner update notices must stay private | Separate audience/product decision for a minimal shared-viewer notice |
| Silent automatic application replacement | Source mutation and lifecycle/data safety remain unproved | Separate explicit product decision and stronger rollout/recovery evidence after managed execution |

## Verification and closure rules

- Every G1–G14 row maps to numbered criteria in exactly one primary delivery owner; downstream criteria can consume those capabilities without redefining their ownership.
- All implementation criteria remain unchecked; this register records planning completeness, not passed software tests.
- Tests must exercise outcomes and actual boundaries: release/build read-back, request coordination and retry clocks, browser/API/SSE privacy, multi-tab/reconnect and supervisor failure drills.
- Fixture/unit checks do not establish live publication, browser behavior or restart/rollback readiness. Record each lane separately.
- Update canonical owner documentation only when the corresponding behavior is implemented and supported by its required evidence.
- Planning verification passed: native ticket retrieval confirms all five Proposed tickets and their dependency lists; Markdown lint passes for all eight scoped documents; local-link/H1/whitespace checks pass; AC numbering totals 58 unchecked criteria and the register contains G1–G14 exactly once.
