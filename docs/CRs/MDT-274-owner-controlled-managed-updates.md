---
code: MDT-274
creationId: 13aa813c-d3d6-4813-9ea3-7d21845a8a15
status: Proposed
dateCreated: 2026-11-03T20:58:51.908Z
type: Feature Enhancement
priority: Medium
relatedTickets: MDT-269
dependsOn: MDT-272,MDT-273
phaseEpic: MDT-251
---

# Expose owner-controlled updates with recoverable progress

## 1. Description

### Requirements Scope
- `full` — outcomes for a production capability after a positive managed-install POC.
- Parent epic: [MDT-251 — Make MDT available as an app](./MDT-251-mdt-app.md).
- Source research: [MDT-269](./MDT-269-research-self-update-and-notifications.md), [findings](./MDT-269/research.md).
- Gap register: [gap-analysis.md](./MDT-269/gap-analysis.md).
- Planning status: Proposed; this ticket does not establish delivered behavior.

### Problem
- A release notice cannot currently launch a supported update or report durable progress/recovery.
- HTTP-request completion and a reloaded page do not prove installation replacement succeeded.

### Affected Areas
- `frontend/`, `server/`, shared operation contracts, host-managed installer/supervisor integration and operator documentation.

### Gap Analysis

| Gap | Current state | Required outcome |
|---|---|---|
| G12 | No authenticated capability/plan/apply operation | Owner can review an exact supported plan and deliberately apply it |
| G13 | No durable progress crossing restart | UI reconnects to an authoritative host-owned operation |
| G14 | No production success/recovery boundary | Identity-verified success, compatible rollback or explicit recovery-required |

## 2. Desired Outcome

### Success Conditions
- An opted-in operator can apply a selected release to a proved managed installation and inspect progress after a tab or service restart.
- Unsupported installations retain useful manual guidance.

### Constraints and Scope
- Target only the user's native local MDT installation through the proved local adapter; a client browser's location is not authority to update a remote server.
- Hard entry gate: a reviewed positive managed-update POC for the exact adapter/platform/layout, plus persistent notification/discovery capability.
- Default execution disabled; host operator opt-in is separate from browser owner authentication and background-check preference.
- Only the supervisor/installer owns replacement; web handlers request fixed operations and render state.
- Exclude Docker/Compose integration, image builds/publication, container updates and Docker-specific validation; also exclude universal source mutation, silent auto-apply, arbitrary shell/URLs, new registries, cloud deployment and unsupported operating systems.

### POC handoff

[MDT-273](MDT-273/poc.md) now records positive feasibility evidence for a disposable macOS 15.7.9 arm64 per-user launchd layout, using the MDT-277 shutdown repair. Consume its explicit trust, migration-free compatibility, process-crash and external-client limits. Its throwaway supervisor is not production code. This ticket remains Proposed and execution-disabled: persistent discovery/notices, production artifact trust, installer/opt-in, recovery acknowledgement/retention, authorization and deployed acceptance still require implementation.

## 3. Open Questions

| Decision | Required resolution |
|---|---|
| Production adapter | Adopt only the POC-proved boundary; negative/inconclusive evidence blocks this ticket |
| Plan validity | Define immutable target, expiration, compatibility and revalidation semantics |
| Operation retention | Define bounded history/log retention and redaction without losing active recovery evidence |

## 4. Acceptance Criteria

- [ ] AC-1: With execution disabled or the installation unsupported, no apply action can mutate files/processes; the owner sees a reason and accurate manual guidance.
- [ ] AC-2: An authenticated owner on an opted-in supported installation can inspect a plan showing installation, exact source/target identities, affected services, expected interruption and rollback/data-compatibility limitations before deliberately applying.
- [ ] AC-3: Apply revalidates capability, target identity/trust, plan freshness and compatibility. A changed/stale target or capability fails with a reviewable conflict rather than silently choosing a newer release.
- [ ] AC-4: Anonymous, scoped-reader and cross-origin/CSRF requests cannot plan/apply or inspect protected operations. Client input cannot select an arbitrary command, path, repository, artifact URL or process.
- [ ] AC-5: Retries/double-clicks with the same request identity return the same operation; another concurrent apply is rejected or joins the existing operation under documented semantics. At most one activation runs per installation.
- [ ] AC-6: The durable operation records target and phases through staging, verification, switching and health validation. Browser disconnect and backend restart do not cancel/lose accepted host-owned work or fabricate a terminal state.
- [ ] AC-7: Reopening/reconnecting retrieves a complete operation snapshot and persistent notice without duplicate notices or dependence on missed SSE events; private logs/status remain owner-only and redact secrets.
- [ ] AC-8: Success is reported only after all selected consumers serve the expected build identities and health checks pass. Partial success, rollback and recovery-required are distinct inspectable outcomes.
- [ ] AC-9: Pre-activation failure leaves the prior release usable; post-activation failure follows the proved compatibility-aware recovery policy, preserving ticket/configuration/credential/journal data and unrelated processes.
- [ ] AC-10: A verified serving-version change produces an explicit reload action; no reload is forced and active unsaved input follows the established preservation/warning policy.
- [ ] AC-11: Cancel/retry availability is truthful for each phase; irreversible activation cannot present a cancellation control that merely closes the dialog or abandons recovery.
- [ ] AC-12: The operator runbook documents supported installation checks, opt-in/disable, progress inspection after restart, failure recovery and unsupported cases; deployed acceptance includes the supervisor boundary, not only mocked web handlers.

## 5. Verification

- API tests cover access, cross-origin denial, stale plans, validation, idempotency and single-operation ownership.
- Browser journeys cover disabled/unsupported/manual, plan/apply, progress/reconnect, failed/rolled-back/recovery-required and unsaved-input reload.
- An isolated integration acceptance run exercises the real supervisor through service restart and injected failure, validates actual build IDs and proves data/process isolation.
- Missing positive POC evidence or any failed safety gate blocks production enablement even if frontend/API tests pass.
