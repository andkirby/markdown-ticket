# Self-update and notifications: gap analysis and delivery tickets

- Source: [MDT-269 research](./research.md); evidence snapshot 2026-11-03.
- Parent epic: [MDT-251 — Make MDT available as an app](../MDT-251-mdt-app.md); MDT-269–274 and MDT-276 are grouped here alongside existing app navigation work.
- User scope decision: self-update is for native local installations. Docker/Compose builds, image workflows, container updating and Docker-specific acceptance tests are excluded from this delivery track.
- Ticket creation/split authorized by the user; the six follow-ups were initially Proposed. Current delivery evidence is recorded below; ticket creation alone does not establish runtime behavior.
- Each primary ticket contains its own gap analysis, scope, numbered acceptance criteria and verification obligations. This register maps shared gaps to their delivery owner.
- Existing Sonner, SSE, configuration and auth infrastructure are reuse candidates, not evidence that persistent notices or safe self-update already exist.

## Delivery and dependency map

| Order | Ticket | Scope | Depends on | Acceptance criteria |
|---|---|---|---|---|
| 1a | [MDT-270](../MDT-270-local-build-identity.md) | Native local running build identity | None | AC-1–AC-7 |
| 1b, independent of 1a | [MDT-276](../MDT-276-verified-stable-release-publication.md) | Verified stable GitHub Release publication | None | AC-1–AC-7 |
| 2 | [MDT-271](../MDT-271-cached-release-discovery.md) | Cached, opt-in installation-owned release discovery | MDT-270, MDT-276 | AC-1–AC-12 |
| 3 | [MDT-272](../MDT-272-persistent-update-notifications.md) | Persistent owner notices, personal state, audience filtering and reload awareness | MDT-271 | AC-1–AC-12 |
| POC prerequisite | [MDT-277](../MDT-277-drain-native-runtime-shutdown.md) | Native admitted-work shutdown and deadline repair | None | AC-1–AC-8 |
| After 1a and shutdown repair | [MDT-273](../MDT-273-managed-update-recovery-poc.md) | Disposable managed-install POC and explicit safety verdict | MDT-270, MDT-277 | AC-1–AC-12 |
| After 3 and positive POC | [MDT-274](../MDT-274-owner-controlled-managed-updates.md) | Production plan/apply/progress UI over a proved host adapter | MDT-272, MDT-273 | AC-1–AC-12 |

- Discovery and notifications can ship without managed replacement.
- A negative/inconclusive MDT-273 outcome leaves execution disabled. A terminal research status alone is insufficient for MDT-274: its acceptance gate requires reviewed positive evidence for the actual adapter/platform/layout.
- MDT-269 is linked as research context, not a blocking dependency; its Proposed lifecycle status does not prevent follow-up specification.
- Native `dependsOn` relations express sequencing under the existing Approved MDT-251 epic. MDT-270, MDT-273 and MDT-277 are integrated in main; MDT-276 delivers verified maintainer publication capability. Discovery/notices/production execution remain Proposed. The official release feed still requires a selected real publication. MDT-271 requires identity plus publication; MDT-273 also requires the discovered shutdown repair.
- Split ownership: former MDT-270 AC-7–AC-9 publication outcomes now belong to MDT-276; former AC-10 documentation responsibilities are separated into MDT-270 AC-7 (build/diagnostics) and MDT-276 AC-7 (publication). MDT-270 AC-1–AC-6 retain their meanings.

## Gap register

| Gap | Verified current state and evidence | Missing capability / consequence | Owner and closure criteria |
|---|---|---|---|
| G1: release identity | Root package `0.0.0`; server/CLI/MCP `1.0.0`; CLI/MCP hardcoded versions; no build identity in system status. [Research RQ1](./research.md#rq1-current-capabilities-and-integration-seams) | Cannot prove which code each process/browser serves or compare safely | MDT-270 AC-1–AC-7: embedded native-local per-consumer identity, Gitless prebuilt-runtime support, honest unknown/dev states, protected diagnostics, clean MCP stdout and build guidance |
| G2: published release feed | Research baseline: tags without release publication. MDT-276 now supplies the explicit verified command and actual private test-repository proof; the official latest endpoint still returns 404 on 2026-11-04. [Publication evidence](./research.md#live-publication-evidence) | Official feed remains unavailable until a maintainer deliberately publishes a real MDT release; tooling delivery is not production-feed population | MDT-276 AC-1–AC-7: exact-tag publication, source validation, explicit failure/conflict/idempotency behavior, read-back and release guidance |
| G3: discovery/read model | MDT-271 completed: fixed official stable checker, bounded conditional cache and validated release/provenance comparison. [Verification](../MDT-271/verification.md) | Closed for release discovery; dated unavailable states remain distinct from up-to-date | MDT-271 AC-2–AC-3, AC-5–AC-8: correct comparison, durable conditional cache and explicit failure/freshness |
| G4: check ownership/settings | MDT-271 completed: default-off global settings, owner REST controls, durable shared budget/lease and settled runtime stop. [Verification](../MDT-271/verification.md) | Closed for discovery controls/lifecycle; no CLI/MCP/project/tab scheduler introduced | MDT-271 AC-1, AC-4, AC-9–AC-12: opt-in, single-flight/backoff, protected configuration, no post-stop work, offline ticket access |
| G5: persistent notices | Sonner is transient; EventBus/EventHistory are bounded in-memory diagnostics. [Notifications](./research.md#rq3-notification-integration) | Update facts disappear; no per-version read/dismiss/snooze semantics | MDT-272 AC-1–AC-5, AC-8, AC-11–AC-12: durable notice facts, isolated personal state and accessible actions |
| G6: notification privacy/resync | SSE reconnect is lossy; projectless events can reach scoped readers. [Current seams](./research.md#rq1-current-capabilities-and-integration-seams) | New owner notices could leak or remain stale after disconnect/auth downgrade | MDT-272 AC-6–AC-7: authoritative resync and privacy at API, SSE and browser-cache boundaries |
| G7: new release versus stale tab | No shared frontend/backend build comparison. [Notice states](./research.md#rq3-notification-integration) | Reload may be confused with successful installation; input may be lost | MDT-272 AC-9–AC-10: separate mismatch state, explicit reload and unsaved-input protection |
| G8: managed installation boundary | Native local source deployment exists, but no managed updater identity/supervisor is established. [Feasibility](./research.md#rq4-execution-feasibility-and-recovery) | Cwd/ports do not safely identify the replaceable local installation | MDT-273 AC-1, AC-5, AC-10–AC-12: supported native local layout/process owner, unmanaged refusal and go/no-go report |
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
- Native local source checkouts receive manual guidance until a local managed adapter is proved. No automatic `git pull`, stash/reset or broad port kill. Docker deployment is outside this delivery track.
- Architecture still chooses contracts, scheduling limits, trusted identity policy, state layout, UX placement, retention and the first supported managed platform; those decisions must be explicit before dependent implementation.

## Excluded and deferred capabilities

| Deferred capability | Current gap / reason to defer | Trigger for a separate ticket |
|---|---|---|
| Docker/Compose update support | Explicitly excluded by the user; includes builds, identity parity, image publication, replacement and container-specific tests | Revisit only through a separate explicit scope decision; no prerequisite or closure gate for native local self-update |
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
- Planning verification is refreshed after the split: six Proposed delivery tickets, 62 unchecked acceptance criteria and G1–G14; identity and publication are independently deliverable, with both feeding discovery. Documentation and native dependency checks are recorded separately from software readiness.

## Native recovery completion — 2026-11-04

- [MDT-270](../MDT-270-local-build-identity.md) provides native component identity. [MDT-277](../MDT-277-drain-native-runtime-shutdown.md) repairs the actual admitted-work shutdown defect found by the [initial MDT-273 No-Go](../MDT-273/initial-poc.md).
- The current [MDT-273 report](../MDT-273/poc.md) records a positive feasibility verdict for the disposable macOS 15.7.9 arm64 launchd boundary: 38 sequential main observations plus an actual in-flight-build crash supplement. G8–G11 have bounded experimental evidence, including compatible code rollback and incompatible-config refusal; they are not delivered production updater functionality.
- [Evidence and limits](../MDT-273/evidence.md) distinguish fixed local source trust from publisher verification, process crashes from power loss, and migration-free fixtures from real migration compatibility. Production gaps G12–G14 remain with MDT-274, whose persistent notice prerequisite MDT-272 remains Proposed; release discovery MDT-271 is now implemented.
- The temporary OS job/build processes/disk image were cleaned up. Production updating remains disabled; Docker remains excluded. A completed research ticket never authorizes the update UI.


## Publication capability delivered — 2026-11-04

- [MDT-276](../MDT-276-verified-stable-release-publication.md) delivers local preparation plus explicit exact-tag publication, persisted read-back, replay/conflict handling and bounded notes/provider I/O. Thirty automated tests and actual private GitHub fixture publication/read-back/replay/conflict passed.
- The production MDT latest endpoint was rechecked and remains 404. No production release was created. MDT-271 can now build against the verified publication contract while treating the current no-release response as unavailable; it must not fabricate an update candidate.
- The small live fixture remains private. GitHub rejected archival after bounded retries; cleanup status is explicitly recorded instead of claiming the repository was archived. Runtime self-update, notifications and Docker integration were not added by this publication ticket.

## MDT-271 delivery — 2026-11-04

MDT-271 completed with all 12 ACs independently verified. G3/G4 are closed for the fixed official stable feed and native local CONFIG_DIR coordination boundary. Defaults remain opt-in; unavailable feeds never imply up-to-date. Source/schema ownership, owner auth, durability, stale scheduled timers and offline ticket operations have executed evidence. G5–G7 (persistent private notifications and reload awareness) remain with MDT-272; production managed execution remains with MDT-274. No official production release was published by this work.
