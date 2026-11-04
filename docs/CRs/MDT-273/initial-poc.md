# Proof of Concept: native managed update recovery

**CR**: MDT-273

**Date**: 2026-11-04

**Decision**: NO-GO for production update execution on the current runtime.

## Question

Can a native managed installation stage an exact release and safely activate/recover it while preserving local state? The answer is partial feasibility with a demonstrated shutdown blocker. A build identity, atomic symlink or successful process exit is insufficient evidence of safe activation.

## Hypothesis

Separate exact-source builds and retained state can support a managed adapter, provided its process owner drains all admitted work and can reconcile interrupted activation. A clean stop must not abandon accepted mutations. This condition failed in both actual compiled runtimes.

## Experiment

The [experimental architecture](architecture.md) was committed before execution (`4dd57e60`). The source baseline is `03ebd71d9784b6c8d64c8e5ed97e24304f08a064`, including MDT-270. One disposable macOS arm64 installation uses a UUID, separate release directories, an external synthetic data directory, a current symlink, an operation record and a stable advisory-lock inode. The parent controls only children it spawned. This is not a launchd agent or installed production supervisor.

A local trust fixture tags the base as `99.0.0`, creates an empty candidate commit tagged `99.0.1`, then advances its branch again. Both exact selected commits receive their own frozen dependency install and full native build. Fixture tags exist only in that disposable repository. The releases deliberately have the same application logic; distinct commit/version/build IDs expose stale identity without inventing a code migration.

| Local spike file | Purpose |
|---|---|
| `poc/native-recovery/prepare.py` | Exact source fixtures, independent frozen installs/builds, synthetic state and fingerprints |
| `poc/native-recovery/runtime.mjs` | Real compiled backend/MCP and browser-observed production frontend identities; actual MCP signal behavior |
| `poc/native-recovery/backend.mjs` | Real admitted ticket-mutation control and backend signal behavior |
| `poc/native-recovery/crash.py` | Advisory lock contention, process-crash journal/pointer observations and bounded fault probes |
| `poc/native-recovery/README.md` | Replay commands |

The code is a throwaway experiment under the existing ignored `poc/` convention, not production updater code. A local replay archive and sanitized evidence are retained under worktree Git metadata; [evidence.md](initial-evidence.md) records hashes and exact inputs. A fresh checkout alone does not contain the spike: it also needs that archive. Tracked deliverables are this report, the architecture, evidence summary, [runbook](runbook.md) and [shutdown repair specification](shutdown-gap.md).

## Execution Log

The finalized replay commands are the four README commands above. Two `bun install --frozen-lockfile` and two `bun run build:all` executions occur inside preparation. Actual executable probes use Node and isolated CONFIG_DIR/owner credentials, with no active-user project registry or credentials. Playwright opens each compiled production frontend and reads Settings Advanced identities through a real owner session.

Initial browser attempts used an invalid fixture registry/project ID and a header-only browser login. They were harness failures, corrected to the documented registry metadata/directory identity and owner-cookie login before the accepted fresh replay. They are not evidence of product regressions. No acceptance assertion was removed to hide those failures.

The signal experiments inject a 1.2-second delay at the admitted dispatch/service seam. They do not change signal handlers, process.exit, listener shutdown or mutation implementation. Controls run the same request without a signal; the backend control performs a real synthetic ticket update. Each signal run waits for the admission marker before signaling. Fixture ticket bytes are restored between controls for repeatability; this manual restoration is not an updater rollback proof.

## Findings

### What worked

- Separate clean stable-tag builds report their exact selected commits, even after the fixture branch advances. Frontend, backend and MCP actual diagnostics agree with each release's captured identity; frontend was read in a real Chromium page, not inferred from HTTP 200.
- A stable OS advisory lock excludes a simultaneous contender (exit 75). After SIGKILL of its holder, the lock is released and the unfinished operation record remains. Staging, switching and awaiting-health record/pointer states are inspectable and explicitly classified recovery-required rather than succeeded.
- Actual permission denial, missing build executable and offline dependency cache miss are observable. Injected ENOSPC leaves the previous journal record intact. The disk-full result is an injected syscall-seam failure, not a real exhausted-volume test.
- Synthetic ticket/configuration/credential/journal bytes and credential mode 0600 remain unchanged after the complete experiment. Old frontend output fingerprints remain unchanged. The unrelated sentinel process survives all owned-process shutdowns.

### What failed

| Actual executable | No-signal control | SIGTERM and SIGINT observations |
|---|---|---|
| MCP HTTP | Admitted list_projects call settles and replies | Request interrupted; admitted work does not settle; SessionManager.shutdown is not called; process exits 0 |
| Backend | Admitted synthetic ticket PATCH settles and writes the ticket | Request interrupted; admitted mutation does not settle or write; process exits 0 |

MCP's entrypoint registers immediate `process.exit(0)` signal handlers before the HTTP transport's cleanup handler. Backend awaits background runtime disposal but tracks no foreground-request settlement; destroying sockets does not settle their mutation promises. Existing backend documentation explicitly limits its drain to owned runtime work. These findings do not claim an existing background-disposal regression; they expose the additional contract required for managed replacement.

[Node's process.exit documentation](https://nodejs.org/api/process.html#processexitcode) explains why pending asynchronous work cannot be assumed to finish after forced exit. [Python's fcntl documentation](https://docs.python.org/3/library/fcntl.html) defines the Unix lock primitives used here. [Apple's launchd guidance](https://developer.apple.com/library/archive/documentation/MacOSX/Conceptual/BPSystemStartup/Chapters/CreatingLaunchdJobs.html) identifies an OS process owner candidate; no launchd job was installed or tested by this experiment.

### Constraints and unproved lanes

- No durable OS supervisor, admission gate, process-identity reattachment, completed-operation replay/idempotency or actual multi-process activation is implemented. Journal/pointer fault probes are primitives, not a supervisor recovery proof.
- The two releases were started separately. There was no health-gated coordinated switch, mixed-version failure recovery, full-volume test, real download failure, publisher signature verification or compatible/incompatible migration drill.
- Identity-policy tampering checks compare an allowlisted local commit; they do not authenticate a publisher or the entire output tree. Dirty source is detected at a seam; unmanaged/custom/diverged installations are not exercised through a production adapter.
- Live cloud streams, credentials, journals and migrations were not used. Journal/config preservation is synthetic byte preservation, not a proof of real cloud recovery or format compatibility.
- Native Windows, Linux, network filesystems, machine power loss, client-owned CLI/MCP processes and long-lived browser stale-asset recovery remain unsupported/unverified.

## Decision

| Research question | Verdict | Architecture implication |
|---|---|---|
| RQ1: installation/process ownership | Partial | External mutable data and explicit installation UUID fit. Select/prove an OS supervisor and per-process ownership; exclude externally launched consumers. |
| RQ2: separate exact staging | Partial | Native frozen builds and captured identities work. Add publisher/output integrity policy and failure continuity before production. |
| RQ3: interrupted activation recovery | Partial, blocked | Lock/journal primitives work under process crashes. Actual admitted-work shutdown fails; no coordinated activation/replay proof exists. |
| RQ4: safe rollback | Inconclusive | Unknown data/config compatibility must refuse downgrade. Compatible rollback and incompatible recovery-required drills remain mandatory. |

Overall NO-GO: AC-5 is directly falsified. A positive verdict is prohibited until the shutdown repair and remaining unproved gates are executed successfully. MDT-274 production execution and its UI are not authorized by this research. No automatic updater is enabled.

## Acceptance coverage

| Criterion | Result | Evidence or missing proof |
|---|---|---|
| AC-1 | Partial | macOS/UUID/layout/parent-child ownership documented; no durable installed supervisor |
| AC-2 | Partial | Two exact builds, branch advance and local mismatch policy; publisher/output trust incomplete |
| AC-3 | Partial | Frozen separate builds and old output preserved; serving continuity during real staging/download failure unproved |
| AC-4 | Partial | Lock contention and retained records; host-operation replay and duplicate activation unproved |
| AC-5 | Fail | Both actual executables abandon admitted work with successful exit under both signals |
| AC-6 | Partial | Actual frontend/backend/MCP identity for each release; coordinated activation/mixed-version gate unproved |
| AC-7 | Partial | Three record/pointer crash phases inspected; actual post-start activation recovery unproved |
| AC-8 | Unverified | No compatible rollback or incompatible migration experiment |
| AC-9 | Partial | Synthetic byte/mode preservation proved; real cloud/data compatibility not claimed |
| AC-10 | Partial | Dirty detection, permission/tool/offline faults, injected disk exhaustion; adapter-wide refusal cases unproved |
| AC-11 | Partial | Fresh local replay, report/runbook/hashed archive; spike archive is local, not in Git checkout |
| AC-12 | Pass for no-go | Failed/unproved gates are explicit and production execution remains gated |

## Impact on Architecture

Repair native admission/shutdown ownership before building the managed adapter. A supervisor must receive evidence of work settlement, not just exit code 0. Retain fixed source targets, separate release/data roots and validated identity observations. Treat an unlocked file or updated symlink as insufficient to choose success or rollback. Do not adapt the spike into a production service.

## Cleanup and Next Steps

- Spike children are disposed by owned process handles; no active user server was restarted. No broad process/port kill, stash/reset, production data, deployment or publication was used.
- Retain the bounded local evidence/archive while the report is reviewed. Temporary release directories are disposable and are not installed application versions.
- Allocate the prepared shutdown repair ticket after resolving the ticket-identity ambiguity; review its architecture, implement and verify the native drain contract, then resume MDT-273's missing supervisor/activation/rollback drills.
- Ticket allocation currently fails with `ticket_key_ambiguous` for MDT-213 copies across the shared Git worktrees. No number was invented and historical ticket identities were not rewritten.
