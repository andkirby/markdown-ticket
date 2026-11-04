---
code: MDT-273
creationId: 05e187f6-1c44-4a6d-a7d8-6457a85ad373
status: In Progress
dateCreated: 2026-11-03T20:58:49.944Z
type: Research
priority: Medium
relatedTickets: MDT-269
dependsOn: MDT-270
phaseEpic: MDT-251
---

# Prove staged managed updates and failure recovery

## 1. Description

### Requirements Scope
- `none` — bounded proof of concept and feasibility decision, not production updater delivery.
- Parent epic: [MDT-251 — Make MDT available as an app](./MDT-251-mdt-app.md).
- Source research: [MDT-269](./MDT-269-research-self-update-and-notifications.md), [findings](./MDT-269/research.md).
- Gap register: [gap-analysis.md](./MDT-269/gap-analysis.md).
- Research status: NO-GO for production execution. The [PoC report](MDT-273/poc.md), [executed evidence](MDT-273/evidence.md), [runbook](MDT-273/runbook.md) and [shutdown repair specification](MDT-273/shutdown-gap.md) record the result; the ticket remains In Progress because positive safety gates are unmet.

### Research Objective
- Determine whether one native local managed installation can activate an exact release and recover from failure while preserving local ticket/configuration/journal data.

### Affected Areas
- Local build/installer tooling, `server/` lifecycle, `cli/`, `mcp-server/`, native source installation and recovery documentation.

### Gap Analysis

| Gap | Current state | Required evidence |
|---|---|---|
| G8 | No native local managed installation identity/capability or established supervisor ownership | One documented supported disposable local layout with explicit host supervisor ownership |
| G9 | Builds overwrite serving output; branch pull does not pin a release | Separate staged exact-target build and verified activation |
| G10 | Start script kills by port; no updater journal or recovery contract | Owned graceful stop, persistent operation state and fault-injection recovery |
| G11 | Data/migration downgrade compatibility is unproved | A decision distinguishing safe code rollback from recovery-required |

## 2. Research Questions

| ID | Question | Observable success criterion | Priority |
|---|---|---|---|
| RQ1 | What installation/supervisor can own replacement? | Document one supported platform/layout and precise process ownership | High |
| RQ2 | Can an exact candidate be built and verified separately? | Demonstrate pinned identity and unchanged active release on pre-activation failure | High |
| RQ3 | Can interrupted activation be recovered? | Journal-driven failure drills identify actual active version without guessing | High |
| RQ4 | When is rollback valid? | Preserve local data and demonstrate compatible rollback versus incompatible recovery-required | High |

## 3. Validation Approach

- Depend on known build identity; run only against disposable installations and representative copied/fixture data, never the user's active checkout.
- Select and document one native local POSIX installation/platform for the POC. Docker/Compose builds, image workflows, container replacement and Docker validation are excluded.
- Inject download/install/build/verification/stop/switch/start/health failures and supervisor/browser interruption.
- Record exact input versions, commands, logs, resulting process/artifact identities and before/after data evidence.

## 4. Acceptance Criteria

- [ ] AC-1: Evidence identifies the supported platform, installation ID, managed layout, supervisor, owned frontend/backend/MCP processes, externally managed CLI/MCP limits and unsupported cases; target selection never relies only on cwd or a port.
- [ ] AC-2: Only an explicit exact release/commit can be staged; a branch advancing beyond it does not change the selected candidate. Tampered/mismatched identity is rejected before activation under a documented trust policy.
- [ ] AC-3: Frozen dependency installation/build occurs in a separate release area. Download/install/build/verification failure leaves the old release and its serving assets usable.
- [ ] AC-4: A host-owned durable operation record and exclusive installation lock survive requester/backend exit. Concurrent requests cannot activate two candidates; retrying the same operation does not activate twice.
- [ ] AC-5: Graceful stop drains documented owned runtime work, watchers and streams; unrelated processes/listeners remain running and no broad port-based kill is used.
- [ ] AC-6: Successful activation is proved by actual running frontend/backend/MCP identity and health, not process spawn or generic HTTP 200; mixed-version/partial activation is detected.
- [ ] AC-7: Crash/interruption drills at staging, switching and post-start/pre-success produce an inspectable operation and explicit recovery action without deleting evidence or claiming success prematurely.
- [ ] AC-8: A compatible health-failure drill restores the prior code and verifies it. An incompatible data/config/migration case refuses unsafe downgrade and records recovery-required with instructions.
- [ ] AC-9: Before/after evidence proves ticket contents, configuration, credentials and cloud journals are preserved; no cloud migration/deployment occurs, no credentials enter logs, and no production data is used.
- [ ] AC-10: Dirty/diverged/custom/unmanaged installations fail closed without stash/reset or filesystem replacement; missing build tooling, disk/permission failures and unavailable dependencies are exercised.
- [ ] AC-11: Deliver a reproducible POC report, bounded artifact/log inventory, operator runbook and explicit go/no-go verdict per RQ, including unsupported platforms and unresolved failure modes.
- [x] AC-12: A positive verdict requires all safety drills above to pass. A negative/inconclusive result documents remediation and keeps production execution disabled; completing this research ticket alone never authorizes the update UI.

### Decision Outcomes
- Positive: enable design of the production execution capability only for the proved installation.
- Negative: retain discovery/manual guidance and record the failed safety gates.
- Inconclusive: scope a further experiment; do not hide missing evidence behind successful happy-path runs.

## 5. Dependencies and Next Steps

- Build identity (MDT-270) is required; GitHub publication (MDT-276) and persistent notification delivery are not POC prerequisites. Use controlled exact-tag/source fixtures for the disposable installation drills.
- Follow with production owner-controlled execution only after reviewing a positive report and the supported adapter boundary.

## 6. Executed Findings — 2026-11-04

- Two clean exact stable-tag fixture builds passed frozen install and full native compilation. Real browser/frontend, backend and MCP identities were observed for both releases.
- Fresh finalized replay recorded 19 observations. Both compiled backend and MCP abandoned admitted delayed work on SIGTERM and SIGINT while exiting 0; MCP's HTTP session cleanup was bypassed. No-signal controls completed the same operations, including an actual synthetic ticket mutation.
- Lock contention, journal retention through process crashes, old assets and synthetic data preservation passed their bounded experiments. They do not establish OS-supervisor recovery, coordinated activation or safe data rollback.
- AC-5 failed; the remaining partial/unverified gates are enumerated in the report. Overall verdict: NO-GO. No production updater/UI is implemented or enabled by this research; Docker remains outside scope.
- The prepared shutdown ticket has explicit acceptance criteria. Allocation through native tools and CLI is blocked by ambiguous historical MDT-213 identities across the isolated Git worktrees, so no ticket key was invented. Resolve that allocation issue, deliver the shutdown repair, then resume the missing supervisor/activation/compatibility drills.

## 7. Completion Continuation

- User authorized completing the remaining work autonomously. The shutdown prerequisite is allocated and implemented as MDT-277 (`6421bc56`); both the asynchronous-auth gate and complete idle-signal coverage passed independent review.
- Ticket allocation was restored without rewriting historical ticket identities. This work now uses an independent checkout, preserving the original agent's MDT-206 changes.
- [Managed experimental architecture](MDT-273/managed-architecture.md) is committed before the completion experiments. Actual launchd restart/child cleanup and bounded disk-image ENOSPC probes passed. The [initial No-Go](MDT-273/initial-poc.md) is retained as historical evidence; no positive completion claim is made until all remaining gates execute.
