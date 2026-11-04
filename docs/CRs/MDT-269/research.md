# Self-update and notification integration research

- Ticket: [MDT-269](../MDT-269-research-self-update-and-notifications.md).
- Parent epic: [MDT-251 — Make MDT available as an app](../MDT-251-mdt-app.md); research and delivery tickets MDT-269–274 and MDT-276 belong to its update lifecycle track.
- Researched: 2026-11-03; local HEAD `5d54b38c`, described as `v0.34.0-22-g5d54b38c-dirty`.
- Status: research complete; recommendations are **OPEN_PROPOSAL**, not accepted architecture or implemented behavior.
- User scope decision: delivery targets native local MDT installations. Docker/Compose build/update integration, image publication and container-specific validation are out of scope. Docker observations below are retained as background research and do not create implementation obligations.
- Method: repository/documentation inspection, live read-only GitHub API checks and official primary sources. No updater prototype, deployment, release publication or service restart was performed.

## Recommendation

Deliver native local build identity, release discovery and a persistent in-app update notice first. Reuse Sonner for transient feedback and SSE for invalidation. Keep local installation replacement with an explicitly supported host installer/supervisor. A browser reload, a new build on disk and a restarted process are different outcomes. Docker updating is excluded.

Source checkouts initially receive release notes and manual guidance. A later managed-install updater should stage a pinned release separately, verify it, switch through its supervisor and prove recovery. Do not expose a generic shell runner or rebuild the serving checkout from an HTTP request.

## RQ1: Current capabilities and integration seams

| Area | Current evidence | Integration implication |
|---|---|---|
| Prior research | [August update/version research](../../../research/update-and-version-verification.md) explicitly had no CR | Reuse its discovery findings; revise its update/restart assumptions below |
| Distribution | [README](../../../README.md), [start.sh](../../../start.sh), [Docker guide](../../DOCKER_GUIDE.md) document source and Docker deployment | Separate installation capabilities are required |
| App version | [Root package](../../../package.json) has `0.0.0`; [server](../../../server/package.json), [CLI](../../../cli/package.json) and [MCP](../../../mcp-server/package.json) have `1.0.0`; CLI/MCP also hardcode versions | Package/protocol metadata cannot identify the running MDT release |
| Status/health | [System router](../../../server/modules/system/router.ts) returns status, timestamp and SSE clients; health returns `ok` | No build/release identity exists here; HTTP 200 alone cannot prove update success |
| Brief feedback | [useToast](../../../frontend/src/hooks/useToast.ts), [ProjectOverlays](../../../frontend/src/components/routes/ProjectOverlays.tsx), [MDT-089](../MDT-089-fix-drag-and-drop-ticket-fetching-implement-missin.md), [MDT-248](../MDT-248-ticket-side-doc.md) establish Sonner | Reuse for check/success/error feedback; wrapper has short default durations and no action API |
| Notification history | [EventBus](../../../frontend/src/services/eventBus.ts) has a bounded in-memory queue; [EventHistory](../../../frontend/src/components/DevTools/EventHistory.tsx) is a debug surface | Neither is a durable user notification inbox |
| Live delivery | [Event-system owner](../../architecture/event-system/EVENT_SYSTEM.md), [SSE client](../../../frontend/src/services/sseClient.ts) | Reuse one connection; initial load and reconnect need snapshots because delivery is lossy; no browser polling fallback exists |
| Audience filtering | [SSEBroadcaster](../../../server/services/fileWatcher/SSEBroadcaster.ts), `canClientReceiveEvent`, admits events without a project ID to scoped readers | A global owner notice needs explicit filtering; omitting `projectId` does not make it private |
| Authorization | [API auth](../../../server/security/apiAuth.ts), [access policy](../../../server/security/accessPolicy.ts); status/health GETs are exempt | Put update controls/diagnostics behind owner policy, separate from public health |
| Configuration | [Config inspection](../../CONFIG_INSPECTION.md), [global config](../../CONFIG_GLOBAL_SPECIFICATION.md) define global/user/browser ownership | Check policy is operator/global; personal read/dismiss state is browser-only |
| Lifetime | [Runtime composition](../../../server/bootstrap/createRuntime.ts), [operations owner](../../architecture/cloud-sync/operations.md#local-server-lifecycle) own start/stop and disposal | Own discovery timers here, including cancellation/drain; do not attach them to project watchers or component mounts |
| Build scope | Root `build:all` builds contracts/shared/server/MCP/cloud/frontend; CLI has a separate build | Do not claim the existing command rebuilds every consumer; cloud build is not deployment |

No updater, browser Notifications API integration or service-worker registration was found in inspected application sources. The `NotificationService` in `server/docs/DEVELOPER_GUIDE.md` is illustrative example code. The README's `docs/ARCHITECTURE.md` target is missing; subsystem owners and source supplied current evidence.

## RQ2: Release authority, discovery and running identity

### Live publication evidence

| Read-only check | Observed result on 2026-11-03 |
|---|---|
| `gh api repos/andkirby/markdown-ticket` | Public repository, default branch `main` |
| `gh api 'repos/andkirby/markdown-ticket/releases?per_page=5'` | Empty list |
| `gh api repos/andkirby/markdown-ticket/releases/latest` | HTTP 404 |
| `gh api 'repos/andkirby/markdown-ticket/tags?per_page=3'` | `v0.34.0`, `v0.33.0`, `v0.32.0` |
| [Local release procedure](../../../.agents/skills/mdt-release/SKILL.md) | Documentation changes and annotated tag push, without a GitHub Release publication step |

Tags exist but published Releases do not currently provide a feed. This 404 must mean “release information unavailable”, not “up to date”. The [GitHub Releases API](https://docs.github.com/en/rest/releases/releases) lists releases rather than ordinary tags; `/latest` excludes drafts/prereleases and is not a general maximum-SemVer query.

### Proposed policy

- Publish release notes against a verified tag/commit as an explicit release step. Start with stable only; define preview selection before adding it. Do not silently switch between tag and Release feeds.
- Embed a manifest in native local frontend/backend builds; expose CLI/MCP build identity through suitable diagnostics. Include release version when known, commit SHA, build ID, source kind and development/dirty indication. Git is a build input, not a runtime dependency in prebuilt local artifacts; missing build provenance must remain unknown. Docker provenance injection is not required by this track.
- Normalize and compare SemVer for recognized releases; retain commit identity separately. Ahead-of-tag, unknown and custom builds must not produce false upgrade/downgrade claims from placeholder package versions or unequal strings.
- Use a dedicated protected update-status read model. Keep public health minimal; any public build ID needs a disclosure decision. Compare the frontend's embedded identity with the backend's running identity to detect an old open tab.
- One backend-owned check per installation, suggested daily with jitter, plus rate-limited “Check now”. Persist validated metadata, ETag, attempt/success time, next allowed attempt and sanitized failure outside the checkout. Single-flight concurrent checks; coordinate processes sharing a cache or scope caches by installation. CLI/MCP must not each start periodic checks.
- Bound timeout/response size; validate schemas and allowlist repository/HTTPS action links. Offline, invalid responses, 404 and throttling remain distinct from a successful no-update result. Retain last valid data with its age.
- Respect retry headers and exponential backoff. Anonymous GitHub requests share 60/hour/IP; ETags reduce payload, but GitHub's documented 304 rate-limit exemption requires authenticated requests. Public checks need no token; optional tokens stay server-side. [Rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api), [conditional requests](https://docs.github.com/en/rest/using-the-rest-api/best-practices-for-using-the-rest-api).
- Check enablement belongs to the operator. Explain contact with GitHub and permit disabling it. Startup and ticket operations remain usable offline.

## RQ3: Notification integration

Use a small typed notification read model, with update availability as its first producer. A record needs stable ID, kind, severity, audience, creation/change time, target release and allowlisted actions. Derive progress notices from an operation record; a toast is not job state.

| Situation | Proposed surface/actions |
|---|---|
| Release found | Persistent owner-only badge/entry: version, notes, installation guidance, dismiss/snooze for this version |
| Manual check completes | Existing success/error toast; refresh status without duplicate inbox entries |
| Background check fails/offline | Dated last-known state and retry in update settings; avoid repeated background error toasts |
| Managed update requested | Persistent operation: queued, downloading/building, verifying, switching, awaiting health, succeeded/failed/recovery required |
| Frontend/backend mismatch | “A new version is running; reload when ready”; protect active input, no forced reload |
| Unsupported installation | Manual guidance; hide/disable execution rather than offer a nonfunctional button |

- Deduplicate by installation/channel/target release, not SSE event ID. Read, dismissed and snoozed differ; a newer release creates a new notice. A dismissed release remains visible in update settings.
- Installation-wide cache/release/operation state belongs to an atomic backend store under `CONFIG_DIR`, outside checkout and ticket data. Exact filenames are architecture-stage choices, not existing config fields.
- Operator controls (enabled, cadence, channel, execution capability) belong in global config and its schema/inspection registry. Browser-only read/dismiss/snooze state belongs to localStorage keyed by installation ID and notice ID. Existing `user.toml` is not a per-human account system; cross-device personal state needs identity/storage design.
- Fetch a snapshot on initial load, invalidate through SSE and re-read after reconnect/auth changes. Extend shared contracts, broadcaster and client EventBus with typed events; preserve lazy file watchers. Explicitly filter owner notices from public/scoped readers, and clear owner state on access downgrade. A minimal viewer reload notice needs separate audience policy.
- Synchronize browser-local dismissal across tabs with storage events; each tab must not initiate its own upstream check. A future notification center can accept additional producers with explicit audience/retention. Do not migrate every toast and file event to it in the first slice.
- Provide accessible keyboard actions, restrained live-region announcements and readable severity. Final shell/badge/settings placement needs a UX spec; this research does not establish a new global header design.

### Browser push and other channels

In-app notices need no browser permission. OS notifications need intentional permission requests and secure-context/browser support; mobile commonly needs service-worker notifications. Localhost can qualify while ordinary HTTP LAN access does not. Closed-page Push adds subscriptions, a service worker and a running sender; stopped local MDT cannot perform release checks or send notifications. Defer this optional channel and email until there is a clear closed-app delivery need. [Notifications API](https://developer.mozilla.org/en-US/docs/Web/API/Notifications_API/Using_the_Notifications_API), [secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts), [Push API specification](https://w3c.github.io/push-api/).

## RQ4: Execution feasibility and recovery

| Installation | First behavior | Later execution owner | Prerequisites/limits |
|---|---|---|---|
| Source checkout/worktree | Notice and manual release guidance | Explicit operator command or separate managed-install mode | Identify exact repo/worktree/commit; refuse dirty/diverged trees; never auto-stash/reset; installing/building source executes scripts |
| Current Docker Compose | Out of scope by user decision | Existing operator deployment workflow, outside native local self-update | [Base](../../../docker-compose.yml)/[production](../../../docker-compose.prod.yml) observations are background only; no Docker adapter or validation gate is required |
| Future published images | Out of scope by user decision | Separate distribution decision | No registry publication, image checks or container replacement in this delivery track |
| CLI | Explicit check/status using shared policy | Installer/package manager, if such distribution is introduced | Package metadata does not prove npm publishing; an npm notifier cannot represent the whole app |
| MCP stdio/HTTP | Build diagnostics, no periodic checks per tool call | Client/launcher for stdio; service supervisor for HTTP | Protocol-only stdout; independent lifetime; updated disk files do not reload a running process |
| Hosted app/cloud Worker | Operator release information | Deployment owner/CI | Browser reload cannot deploy server/Worker; local update never implicitly deploys cloud migrations |
| Native binary/desktop | No execution claim | Revisit when supported installer exists | No supported binary distribution was established here |

Docker pull downloads without starting containers; up can recreate them and preserve mounted volumes. Restart is not an image/config upgrade, and these operations do not provide application-data rollback. Keep host operations outside MDT: Docker daemon access can confer host-level privileges. [Compose pull](https://docs.docker.com/reference/cli/docker/compose/pull/), [Compose up](https://docs.docker.com/reference/cli/docker/compose/up/), [Compose restart](https://docs.docker.com/reference/cli/docker/compose/restart/), [daemon access](https://docs.docker.com/engine/security/protect-access/).

`update-notifier` targets npm CLI packages and normally checks asynchronously for later terminal display; it is not an installer or server lifecycle solution. MCP stdout must contain only valid protocol messages. [Notifier maintainer](https://github.com/sindresorhus/update-notifier), [MCP transports](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports).

### Corrections to the August updater proposal

- Fast-forward pull follows a configured branch and can install beyond the advertised release. Resolve and verify the selected tag/commit instead.
- A selected release may need different dependencies. Stage a frozen-lockfile install with the required toolchain before building.
- [Vite config](../../../frontend/vite.config.ts) sets `emptyOutDir: true`; builds write existing output trees. A failed in-place build cannot promise that the previous complete build remains intact.
- [start.sh](../../../start.sh) kills processes found on configured ports, including `kill -9`. It is not an updater supervisor; port ownership does not identify an installation. Use the [runtime disposal contract](../../architecture/cloud-sync/operations.md#local-server-lifecycle) for graceful stop.
- A clean-tree check does not prevent edits during a build. Separate release directories preserve active code and ticket/config data, credentials and cloud journals.
- Git transport protects transport; a trusted signed tag binds source identity. Uploaded binaries/images need their own integrity/provenance policy. Same-publisher checksums are not independent proof of publisher trust. Immutable releases and attestations are options for future artifacts, not current MDT guarantees. [Signed Git objects](https://docs.github.com/en/authentication/managing-commit-signature-verification/about-commit-signature-verification), [immutable releases](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases), [artifact attestations](https://docs.github.com/en/actions/concepts/security/artifact-attestations).

### Proposed managed-update transaction

1. Owner selects an exact release and sees an installation-specific plan/capability. Host-code execution additionally requires operator opt-in, same-origin/CSRF protection and a fixed allowlisted action; ordinary ticket-write access is insufficient.
2. Host-owned supervisor obtains an exclusive installation lock and journals operation ID, target and progress outside release directories. Accept no arbitrary client command/path/repository/download URL.
3. Fetch/verify into a separate directory, install frozen dependencies and build all supported consumers while the current release serves.
4. Establish compatibility and recovery before activation. Retain previous local code/build artifacts and back up affected mutable state. Forward-only cloud migrations or incompatible data/config changes can prohibit downgrade; record recovery instructions rather than promise rollback.
5. Gracefully drain owned services and activate the candidate. Verify actual frontend/backend/MCP identities and health; record mixed-version/partial failure explicitly.
6. Mark success only after verification. Restore previous code only when data compatibility is proved; otherwise retain evidence and mark recovery required. Progress must survive web-process exit and a closed requesting tab.
7. Offer reload after new assets are serving. [Reload](https://developer.mozilla.org/en-US/docs/Web/API/Location/reload) is not installation. A service worker adds activation/cache coordination and is unnecessary for the MVP. [Service-worker lifecycle](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).

## RQ5: Delivery sequence and proof gates

| Slice | Proposed bounded work | Evidence before promotion |
|---|---|---|
| 1a. Local identity (MDT-270) | Native local build manifest and protected diagnostics | Local builds expose known SHA; prebuilt local artifacts need no runtime Git/network; unknown/dev versions are honest; no package-version false positives |
| 1b. Publication (MDT-276) | Verified stable GitHub Release publication, independent of local identity implementation | Exact tag/commit/notes read-back, failure/conflict/replay handling; no synthetic production release for tests |
| 2. Discovery/notices | Shared comparison/read-model contracts; runtime-owned cache/checks; owner settings and persistent notice; Sonner and SSE integration | Offline startup; 200/304/404/403/429/invalid responses; persistent cache/backoff; multi-tab/reconnect/dedup; read-scope isolation/auth downgrade; no per-project timers |
| 3. Managed-install POC | One platform/layout, pinned staged build, supervisor journal and recovery | Throwaway-install failure drills: interrupted build/switch, closed browser/crashed process, concurrency, dirty tree, failed health, identity mismatch, compatible rollback; prove local data/journals preserved |
| 4. Optional execution/channels | Expose proven adapter through explicit owner action; separately consider push/new packaging | Authorization and cross-origin denial; recovery across restart; exact-target integrity; permission/secure-context/closed-app delivery tests if channels added |

Follow-up tickets were created at the user's request: MDT-270 (native local identity), MDT-276 (stable publication), MDT-271 (discovery), MDT-272 (persistent notices), MDT-273 (managed-install POC) and MDT-274 (owner-controlled execution). See [gap analysis and acceptance mapping](./gap-analysis.md). Identity and publication are independent; discovery requires both, while the POC needs identity plus controlled local source fixtures. MDT-270, MDT-273 and the subsequently discovered shutdown prerequisite MDT-277 are integrated in main. MDT-276 now delivers verified publication tooling plus actual private test-repository acceptance. Discovery, notices and production execution remain Proposed; the official latest release endpoint still returns 404 until a real release is deliberately published. Creation did not approve implementation. Discovery does not depend on the managed-installer POC. The first slices need normal requirements/architecture/BDD and focused tests; runtime replacement needs isolated failure drills before use on a real installation.

### Remaining consequential decisions

- Whether background discovery is enabled by default; stable-only is recommended initially.
- First supported managed platform/layout and supervisor; native Windows behavior was not validated.
- Shared release cadence/compatibility for local consumers and which external CLI/MCP installations belong to the update target.
- Browser-local versus cross-device personal notification state; browser-local is recommended initially.
- Final UX placement and limited reader audience for reload notices.
- Release publisher trust, artifact verification and backup/migration compatibility policy before replacement.

## Verification and limits

- RQ1–RQ5 are answered above with current repository/primary-source evidence and explicit proposals.
- Prior source-only research existed; no matching ticket was found before MDT-269.
- GitHub publication/tag observations are dated; they must be checked again before implementation.
- No prototype proved self-replacement, rollback, Windows, browser push or multi-process compatibility. These remain proof gates.
- Existing unrelated work was preserved. Current-state architecture, runtime code and release tooling were not changed.
- Documentation checks passed: repository Markdown lint for the ticket and this report, local Markdown target/H1/placeholder checks, and scoped whitespace inspection. Native ticket retrieval confirms MDT-269 and its research subdocument.
- The prior `research/` area is locally Git-excluded. Its index/history annotations were updated locally; this ticket report contains the complete current findings independently of those notes.
