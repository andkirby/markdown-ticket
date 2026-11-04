---
code: MDT-251
status: Approved
dateCreated: 2026-10-20T14:09:00.204Z
type: Feature Enhancement
priority: Medium
level: epic
---

# Make MDT available as an app

## 1. Description

### Requirements Scope
- full; define app-level outcomes and leave packaging and implementation to child tickets.

### Problem
- Users want MDT to act as an installed application that they can launch and return to directly.
- Links from agent replies and other applications need to open the intended MDT content in the app.
- The existing Safari MDT wrapper provides a starting point, but app navigation, reuse, installation, and lifecycle behavior need a verified contract.
- Users also need to identify their running version, learn about releases, and manage updates without losing local data or disrupting unrelated processes.

### Affected Areas
- Desktop integration: app installation, launch, activation, navigation delivery, and removal.
- `frontend/`: existing ticket and document surfaces reached through the app.
- `frontend/` and `server/`: release discovery, persistent owner notifications and explicit update/reload actions.
- `shared/`, `domain-contracts/`, `cli/` and `mcp-server/`: reusable target resolution, link generation, per-consumer build identity and update contracts.
- Build/release tooling and host-managed installation: publication, staged replacement, lifecycle ownership and recovery.
- `docs/`: setup, supported behavior, recovery, and agent usage guidance.

### Scope
- In scope: an installable MDT app experience; launch and return-to-app behavior; external ticket/document links; configured website origin; setup and removal; lifecycle and recovery expectations.
- In scope: running build identity, stable release publication/discovery, persistent owner update notifications, and explicit managed updates only for installation types supported by positive recovery evidence.
- Initial platform: macOS, starting with evaluation of the existing Safari MDT app.
- The self-update track targets users running MDT natively on their own machine, initially through a local source installation. A browser or Safari wrapper connected to a remote server does not make that server a local update target.
- Docker/Compose builds, image publication, container replacement and Docker-specific validation are outside this self-update track. Existing Docker deployment remains separate from native local update delivery.
- First child: MDT-250, context-aware ticket/document links and delivery to the existing app.
- Update lifecycle research and delivery are grouped under this epic through MDT-269–274 and MDT-276; detailed ownership and sequencing are listed below.
- Out of scope: implementing the epic during intake, selecting a desktop framework now, replacing ticket storage, or committing to additional operating systems before requirements are established.

## 2. Desired Outcome

### Success Conditions
- Users can install and launch MDT as an app and access their existing projects, tickets, and documents.
- Users can return to the running app and open externally linked content in the intended project context.
- Installation, configured server connection, app reuse, and recovery behavior are documented and verified.
- Owners can identify the running build, inspect stable release information and persistent notices, and distinguish release availability from code already running and a browser reload.
- Supported managed installations can offer an explicitly requested update only after staging, lifecycle and compatibility-aware recovery are proved; unsupported installations retain manual guidance.
- The app continues to use MDT's existing product surfaces and data contracts.
- Child tickets provide independently reviewable delivery and verification for the app experience.

### Constraints
- Reuse the existing MDT website and preserve HTTP(S) access and bookmarks.
- Treat the configured website origin as installation-specific; do not assume a fixed localhost port.
- Preserve project identity, ticket identity, document access rules, and cross-project navigation.
- Verify Safari app navigation and window behavior before relying on that wrapper as the delivery architecture.
- MDT-250 remains responsible for its detailed URI and context-resolution contract.
- Discovery/notifications can ship before managed update execution. Operator opt-in, owner authorization, exact-target verification, host supervisor ownership and local-data preservation are required for execution.
- MDT-273 must provide a reviewed positive verdict for the actual adapter/platform/layout before MDT-274 can enable production execution; a completed research status alone does not satisfy this gate.

### Non-Goals
- A new ticket UI or storage model as a prerequisite for app delivery.
- Selecting Swift, AppleScript, Electron, Elixir, or another packaging technology in this epic.
- Implicit commitments to offline mode, bundled backend services, mobile apps, or additional native platforms.
- Silent/unattended application replacement, mutating arbitrary source checkouts, browser-controlled shell commands, Docker socket access from the app, or implicit cloud deployment.
- Browser push/email, cross-device personal inboxes and new binary/npm/image distribution channels without separately scoped work.

## 3. Open Questions

| Area | Question | Constraints |
|---|---|---|
| App delivery | Can the existing Safari wrapper meet the required app behavior, or is another package needed? | Start with observed macOS behavior; architecture follows evidence. |
| Runtime | Does the initial app connect to an existing MDT server, or also manage a local server? | Requires clarification; preserve existing deployment options. |
| Lifecycle | What launch, window reuse, quit, and unavailable-server behavior is required? | Document observed wrapper limits before committing to implementation. |
| Distribution | How are installation, URL registration, configuration and removal delivered? | Preserve current browser/source/Docker access; desktop packaging remains evidence-driven. |
| Updates | Which managed installation and host supervisor can safely own replacement? | MDT-273 proves one supported boundary; MDT-274 consumes only reviewed positive evidence. |
| Platforms | Should later delivery cover operating systems beyond macOS? | Initial scope is macOS; expand through explicit child requirements. |

### Known Constraints
- Intake recorded an existing Safari MDT app, but navigation delivery and window reuse remain unverified.
- A focused PoC should establish app handoff feasibility before architecture commitments.
- Update research is recorded in [MDT-269](./MDT-269-research-self-update-and-notifications.md), with [findings](./MDT-269/research.md) and a [gap/acceptance register](./MDT-269/gap-analysis.md). These are target proposals, not delivered capabilities.

### Decisions Deferred
- Packaging technology and native integration mechanisms.
- Desktop server ownership, concrete distribution adapter, update trust policy and supervisor details within the child-ticket constraints.
- Exact window reuse requirements and additional platform support.
- Further child tickets beyond the current delivery map, if discovery identifies additional required capabilities.

### Child Delivery Map

| Track | Child | Outcome | Delivery gate |
|---|---|---|---|
| App navigation | [MDT-250](./MDT-250-context-aware-app-links.md) | External ticket/document links and app delivery | Existing app handoff verification |
| Update research | [MDT-269](./MDT-269-research-self-update-and-notifications.md) | Current-state evidence, gap analysis and delivery criteria | Research review; does not block identity specification |
| Update foundation | [MDT-270](./MDT-270-local-build-identity.md) | Native local running build identity | Independent of release publication |
| Release publication | [MDT-276](./MDT-276-verified-stable-release-publication.md) | Verified stable GitHub Releases and read-back | Independent of local identity; Maintainer command and actual private test-repository acceptance delivered; production publication is explicit, production remains unpublished |
| Release discovery | [MDT-271](./MDT-271-cached-release-discovery.md) | Cached operator-enabled checks | Implemented; all 12 ACs verified, default-off owner controls and durable cache/budget delivered |
| Notifications | [MDT-272](./MDT-272-persistent-update-notifications.md) | Persistent private owner notices and reload awareness | Depends on MDT-271 |
| Shutdown prerequisite | [MDT-277](./MDT-277-drain-native-runtime-shutdown.md) | Drain admitted native work and report stop deadlines truthfully | Implemented; discovered by the initial POC |
| Managed-install POC | [MDT-273](./MDT-273-managed-update-recovery-poc.md) | Exact-target staged activation and recovery verdict | Depends on MDT-270 and MDT-277; can run alongside discovery/notices |
| Managed execution | [MDT-274](./MDT-274-owner-controlled-managed-updates.md) | Owner-reviewed plan/apply and durable progress | Depends on MDT-272 and reviewed positive MDT-273 evidence |

- Grouping does not approve Proposed children or change their dependency graph.
- A negative/inconclusive POC leaves execution disabled; record an explicit epic-scope disposition for MDT-274 before requesting epic closure rather than counting failed safety gates as delivered functionality.

## 4. Acceptance Criteria

### Functional
- [ ] Users can install, launch, and return to the supported MDT app.
- [ ] Existing projects, tickets, and documents remain accessible through the app.
- [ ] MDT-250 delivers verified context-aware external links to the intended app surface.
- [ ] The app's website-origin configuration and server lifecycle expectations are explicit.
- [ ] Users have documented setup, removal, and recovery procedures for the selected delivery approach.
- [x] MDT-270 demonstrates native local build identity; frontend/backend/CLI/MCP identify their own artifacts honestly, including startup of prebuilt local artifacts without Git or network access.
- [x] MDT-276 demonstrates exact-tag stable-release publication, explicit failure/conflict/replay handling and verified read-back; a tag push alone is not publication success.
- [x] MDT-271 distinguishes newer/current/non-comparable/unavailable release states, persists operator choice/cache/backoff, and remains independent of offline ticket operations.
- [ ] MDT-272 delivers persistent deduplicated owner notices, browser-local read/dismiss/snooze state, reconnect recovery and explicit input-safe reload; public/scoped viewers cannot access private notice state.
- [x] MDT-273 records reproducible staging/activation/interruption/data-preservation evidence and an explicit go/no-go verdict for one documented managed installation.
- [ ] MDT-274 enables only a proved, operator-opted-in adapter and verifies actual running identities/health, durable progress and compatibility-aware recovery; unsupported installations retain manual guidance.

### Non-Functional
- [ ] Existing browser access, bookmarks, and document access restrictions continue to work.
- [ ] App launch, navigation, instance reuse, and observed window behavior are supported by recorded macOS evidence.
- [ ] Each required child ticket reaches its accepted terminal state before epic closure.
- [ ] Update child criteria and G1–G14 in the gap register have recorded evidence or an explicitly reviewed scope disposition; fixture/unit success alone does not claim live publication, browser or supervisor readiness.

### Edge Cases
- [ ] Missing app integration or an unavailable website has an explicit recovery path.
- [ ] External links preserve their target when another project is selected in the running app.
- [ ] Repeated launches and link activations follow the documented app/window behavior.
- [ ] Release-check outages never report up-to-date or block ticket use; owner logout/downgrade removes protected notification state.
- [ ] Interrupted or failed update operations retain inspectable recovery evidence and preserve ticket/configuration/credential/journal data; no browser event forces replacement or reload.

## 5. Verification

### How to Verify Success
- Manual macOS journey: install, launch, open existing content, return to the app, activate real external links, quit, relaunch, and remove the integration.
- Verify external links with the app closed and already running, including clicks from BB, using MDT-250's target-resolution cases.
- Record the actual receiving app, displayed target, instance/window behavior, and unavailable-server recovery.
- Use child-ticket automated checks for reusable resolution and existing website routing behavior.
- Verify the update track through each child's recorded build/release, offline/cache, API/SSE/browser-privacy and supervisor failure-drill evidence; preserve the positive-POC gate before execution.
- Review child-ticket completion and setup documentation before requesting epic closure.
