---
code: MDT-273
creationId: 05e187f6-1c44-4a6d-a7d8-6457a85ad373
status: Implemented
dateCreated: 2026-11-03T20:58:49.944Z
type: Research
priority: Medium
relatedTickets: MDT-269
dependsOn: MDT-270,MDT-277
phaseEpic: MDT-251
---

# Prove staged managed updates and failure recovery

## 1. Description

### Requirements Scope
- `none` — bounded proof of concept and feasibility decision, not production updater delivery.
- Parent epic: [MDT-251 — Make MDT available as an app](./MDT-251-mdt-app.md).
- Source research: [MDT-269](./MDT-269-research-self-update-and-notifications.md), [findings](./MDT-269/research.md).
- Gap register: [gap-analysis.md](./MDT-269/gap-analysis.md).
- Research result: GO for production design within the proved disposable macOS 15.7.9 arm64 launchd boundary. The [PoC report](MDT-273/poc.md), [executed evidence](MDT-273/evidence.md) and [runbook](MDT-273/runbook.md) record 38 main observations plus real in-flight build-crash and unavailable-dependency supplements. Production execution remains disabled; completion is restricted to this research boundary.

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

- [x] AC-1: Evidence identifies the supported platform, installation ID, managed layout, supervisor, owned frontend/backend/MCP processes, externally managed CLI/MCP limits and unsupported cases; target selection never relies only on cwd or a port.
- [x] AC-2: Only an explicit exact release/commit can be staged; a branch advancing beyond it does not change the selected candidate. Tampered/mismatched identity is rejected before activation under a documented trust policy.
- [x] AC-3: Frozen dependency installation/build occurs in a separate release area. Download/install/build/verification failure leaves the old release and its serving assets usable.
- [x] AC-4: A host-owned durable operation record and exclusive installation lock survive requester/backend exit. Concurrent requests cannot activate two candidates; retrying the same operation does not activate twice.
- [x] AC-5: Graceful stop drains documented owned runtime work, watchers and streams; unrelated processes/listeners remain running and no broad port-based kill is used.
- [x] AC-6: Successful activation is proved by actual running frontend/backend/MCP identity and health, not process spawn or generic HTTP 200; mixed-version/partial activation is detected.
- [x] AC-7: Crash/interruption drills at staging, switching and post-start/pre-success produce an inspectable operation and explicit recovery action without deleting evidence or claiming success prematurely.
- [x] AC-8: A compatible health-failure drill restores the prior code and verifies it. An incompatible data/config/migration case refuses unsafe downgrade and records recovery-required with instructions.
- [x] AC-9: Before/after evidence proves ticket contents, configuration, credentials and cloud journals are preserved; no cloud migration/deployment occurs, no credentials enter logs, and no production data is used.
- [x] AC-10: Dirty/diverged/custom/unmanaged installations fail closed without stash/reset or filesystem replacement; missing build tooling, disk/permission failures and unavailable dependencies are exercised.
- [x] AC-11: Deliver a reproducible POC report, bounded artifact/log inventory, operator runbook and explicit go/no-go verdict per RQ, including unsupported platforms and unresolved failure modes.
- [x] AC-12: A positive verdict requires all safety drills above to pass. A negative/inconclusive result documents remediation and keeps production execution disabled; completing this research ticket alone never authorizes the update UI.

### Decision Outcomes
- Positive: enable design of the production execution capability only for the proved installation.
- Negative: retain discovery/manual guidance and record the failed safety gates.
- Inconclusive: scope a further experiment; do not hide missing evidence behind successful happy-path runs.

## 5. Dependencies and Next Steps

- Build identity (MDT-270) is required; GitHub publication (MDT-276) and persistent notification delivery are not POC prerequisites. Use controlled exact-tag/source fixtures for the disposable installation drills.
- Follow with production owner-controlled execution only after reviewing a positive report and the supported adapter boundary.

## 6. Initial Findings — Historical No-Go

- The [initial report](MDT-273/initial-poc.md) and [initial evidence](MDT-273/initial-evidence.md) retain the pre-repair 19-observation investigation. Actual backend/MCP shutdown abandoned admitted work while exiting 0.
- That result correctly blocked managed activation. The defect was subsequently allocated and repaired as [MDT-277](MDT-277-drain-native-runtime-shutdown.md), commit `6421bc56`, with 20 compiled native scenarios and independent review passing.
- Historical ticket-allocation ambiguity was resolved without rewriting historical identities. The owned delivery checkout preserves the concurrent MDT-206 work.

## 7. Completion Evidence — 2026-11-04

- The [managed experimental architecture](MDT-273/managed-architecture.md) was committed before execution. The fresh sequential matrix passed 38 observations with unchanged eight-file harness inputs; an independently hashed nine-file supplement killed the actual host-owned Bun build child/group and verified cleanup/recovery. A separately hashed ten-file supplement proved matching-lock unavailable-artifact failure with an isolated cache, taking the total to 40 observations. The 21 retained operations include expected failures, verified rollbacks and explicit recovery-required outcomes.
- Exact staging, serving bytes and real browser/backend/MCP identities passed. Admitted ticket mutation and MCP work settled once across activation; SSE closed. Mixed/partial activation rolled back, and unresolved native stop prevented switching.
- Actual host SIGKILL drills cover staging, switching, after-pointer and post-start/pre-success, plus in-flight Bun build cleanup. Real environment/build faults leave the old release usable. Incompatible configuration refuses downgrade, with actual old-code read-health failure and preserved ticket/credential/journal bytes.
- Final report includes an AC-by-AC evidence map, per-RQ verdicts, bounded hashed replay inventory and operator runbook. Unique launchd job/processes and bounded disk image were cleaned up; no active-user service, cloud deployment/migration or production updater was changed.
- Scope remains one synthetic migration-free macOS installation and explicit incompatible-config refusal. Production trust, compatibility metadata, persisted acknowledgement/retention policy, installer delivery, discovery and notification features remain separate work. Docker stays outside self-update scope.
