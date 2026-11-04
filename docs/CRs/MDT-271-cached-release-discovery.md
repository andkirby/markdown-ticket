---
code: MDT-271
creationId: b3e2d93e-0597-4276-ab01-46df1c4e1c3a
status: Implemented
dateCreated: 2026-11-03T20:58:45.601Z
type: Feature Enhancement
priority: Medium
relatedTickets: MDT-269
dependsOn: MDT-270,MDT-276
phaseEpic: MDT-251
implementationDate: 2026-11-04
---

# Add cached release discovery and operator controls

## 1. Description

### Requirements Scope
- `full` — outcome requirements; implementation design follows in architecture.
- Parent epic: [MDT-251 — Make MDT available as an app](./MDT-251-mdt-app.md).
- Source research: [MDT-269](./MDT-269-research-self-update-and-notifications.md), [findings](./MDT-269/research.md).
- Gap register: [gap-analysis.md](./MDT-269/gap-analysis.md).
- Implementation status: delivered and independently reviewed on 2026-11-04; all 12 ACs verified. See [verification](./MDT-271/verification.md).

### Problem
- MDT cannot discover newer releases or distinguish an unavailable check from an up-to-date installation.
- Uncoordinated per-browser checks would duplicate requests and provide inconsistent state.

### Affected Areas
- `shared/`, `domain-contracts/`, `server/`, `cli/`, configuration and runtime lifecycle.

### Gap Analysis

| Gap | Current state | Required outcome |
|---|---|---|
| G3 | No release checker, cache or release-selection policy | One installation-owned stable-release snapshot with honest freshness and failure states |
| G4 | No check settings, cooldown or lifecycle ownership | Operator opt-in, bounded/single-flight requests and correct stop behavior |

## 2. Desired Outcome

### Success Conditions
- An operator can enable/disable stable checks and request a check now.
- One authoritative snapshot reports current identity, candidate release, comparison outcome, last attempt/success, freshness, error category and next permitted check.

### Constraints and Scope
- Target native local MDT installations; Docker-specific discovery/build integration and container updating are out of scope.
- Depend on local build identity from MDT-270 and the stable published feed from MDT-276; use shared comparison policy with thin REST/CLI presentation. These prerequisites are independently deliverable.
- Initial default: checks disabled until operator enables them; stable-only selection. Persist the choice in operator/global configuration.
- Public repository checks require no token. Any optional credential remains server-side.
- Exclude installing releases, persistent notification UI, preview selection and new CLI/MCP periodic schedulers.

## 3. Open Questions

| Decision | Required resolution |
|---|---|
| Scheduling | Six-hour cadence; 60-second manual cooldown; 8-second timeout; 256 KiB response; 16 KiB metadata; retry headers can extend backoff |
| Installation/cache ownership | CONFIG_DIR namespace with persisted UUID, independent budget/cache, same-host exclusive lease and dead-owner recovery |
| API/configuration | Owner-only /api/system/releases snapshot/check/settings; updates.enabled global editable, default false; no CLI command in this delivery |

## 4. Acceptance Criteria

- [x] AC-1: A new installation makes no upstream release request while checks are disabled; enabling/disabling persists across restart and disabling cancels scheduled future checks.
- [x] AC-2: A valid newer stable release produces update-available; equal/older releases do not. Prereleases, drafts and malformed version tags are excluded with an explicit documented outcome.
- [x] AC-3: Development, custom or unknown current builds produce an explicit non-comparable result unless a documented comparison is possible; unequal strings alone never imply an upgrade.
- [x] AC-4: Simultaneous eligible check requests for one installation, including multiple tabs, cause at most one upstream request. Scheduled/manual requests share cooldown/backoff and cannot bypass provider retry deadlines.
- [x] AC-5: Valid release metadata, ETag, last attempt/success and next permitted attempt survive backend restart; a corrupted cache is treated as unavailable without blocking normal app startup.
- [x] AC-6: Conditional 304 responses retain valid prior metadata and refresh check time. A 304 without usable cached metadata is handled as unavailable/recoverable, never as a fabricated latest release.
- [x] AC-7: Offline, timeout, 404/no published release, 403/429 throttling, malformed/oversized responses and server failures remain distinguishable from up-to-date; last-known data is dated and preserved where valid.
- [x] AC-8: Retry headers/reset deadlines and bounded backoff are respected across restarts; anonymous conditional requests are not assumed exempt from GitHub rate limits.
- [x] AC-9: Operator-only controls/snapshot access reject anonymous and scoped readers; sanitized output contains no credentials, local paths or raw upstream headers/bodies.
- [x] AC-10: Requested repository/channel/download links are restricted to configured trusted sources; response data cannot select an arbitrary command, URL fetch or filesystem target.
- [x] AC-11: Runtime stop cancels timers and settles owned work without post-stop writes/events; no project watcher, tab, CLI invocation or MCP tool call creates an additional periodic checker.
- [x] AC-12: Discovery failure or disablement leaves ticket operations and offline startup usable. An explicit CLI check/status command, if exposed, delegates comparison/retry policy to shared services and preserves structured output.

## 5. Verification

- Fake-clock/upstream integration tests cover comparison, single-flight, persistent cooldown/cache, 200/304/404/403/429, timeout and invalid response classes.
- Auth/config tests cover operator scope, opt-in persistence and credential redaction.
- Lifecycle tests prove disable/stop settlement; an offline app journey proves ticket access is independent of discovery.

### Implementation evidence

- 39 shared core/policy/process cases, 37 focused API regression cases, 384 domain cases under their respective Jest/Bun runners, and one browser journey pass. All six package TypeScript checks, domain/shared builds, changed-source lint, config inspection, strict trace and Knip pass. Existing runtime-listener warnings are unchanged.
- Independent review passes all 12 ACs and eight requirements. Its stale scheduled-timer finding was fixed with a RED-to-GREEN regression before final approval.
- Owner-only REST/configuration controls are delivered; no Settings checkbox, CLI checker, notification UI or release installation is claimed. The checker defaults off.
