# MDT-273: managed native update and recovery proof

## Decision

**GO for production design within the proved boundary.** One disposable per-user macOS 15.7.9 arm64 installation, owned by a foreground launchd supervisor, staged and activated an exact release, preserved external local state, detected failed/mixed activation, and recovered from actual host crashes. This is a feasibility result. Production update execution remains disabled and belongs to MDT-274, which also requires discovery/notification prerequisites and production trust/compatibility policies.

The [initial No-Go](initial-poc.md) remains valid for the pre-repair runtime. Its admitted-work defect was repaired in [MDT-277](../MDT-277-drain-native-runtime-shutdown.md), commit `6421bc56315f6f1f418b37a5a794996f088ed165`. The final managed experiment ran that repaired code; it did not patch signal handlers, exit behavior, transport disposal or the work-admission implementation.

## Experiment and supported installation

[Architecture before execution](managed-architecture.md); [complete evidence inventory](evidence.md); [operator/replay runbook](runbook.md).

- Installation: `f76b81d8-821e-49d5-b22b-b832433930be`; fresh synthetic data and credentials only.
- Per-user launchd job: `org.markdown-ticket.poc.f76b81d8-821e-49d5-b22b-b832433930be`, temporarily bootstrapped in the logged-in user's GUI domain and booted out after the run.
- Old `99.3.0`: `6421bc56315f6f1f418b37a5a794996f088ed165`.
- Candidate `99.3.1`: `8c214ecda95121c7237be5bd5115d3cd624fb8b9`.
- Source branch advanced to `16adb3b17d08bfeeb16ac381290b758861d14d6b`; the staged and running candidate remained the selected full commit.
- Node `v26.12.0`, Bun `1.4.2`, Python `3.14.8`. Old build and host-owned candidate staging each used frozen install and full native compilation. Runtime component identity is observed from the compiled consumers; Settings observations use real Chromium and an owner session.
- Layout: UUID/schema/adapter marker, `releases/<full-commit>/`, atomic `current` symlink, separate `data/`, durable `state/operations/<operation-id>.json`, stable `installation.lock` inode and mode-0600 Unix control socket. Root is mode 0700. Exact targets and tools are fixed host configuration; requests cannot supply shell commands, paths or repositories.
- launchd owns the supervisor's process group; its retained Popen handles own backend, HTTP MCP and the fixed-release frontend gateway. CLI and client-launched stdio/HTTP MCP instances are external. Neither cwd nor a port identifies ownership. The gateway retains old hashed assets; existing browser memory is not replaced by a symlink switch.

## Acceptance evidence

| Criterion | Executed result |
|---|---|
| AC-1 installation/process boundary | Explicit UUID/adapter/tools/ports and launchd process ownership; actual competing supervisor rejected by the same stable lock; unsupported/custom/unmanaged controls refused. |
| AC-2 exact target/trust | Exact detached clean commit, per-component manifests, output/dependency seal and actual running identities; independently advanced branch did not alter target. Tampered candidate refused before stop. Trust is the controlled local full-commit allowlist. |
| AC-3 separate staging/failures | Real clone, frozen install and full build in a separate release area. Unavailable source, frozen-lock mismatch, compile failure, missing tool, permission denial and bounded real ENOSPC left old identities and serving index/entry hashes usable. |
| AC-4 durable ownership/replay | Persisted before acknowledgement; requester disconnected; duplicate operation joined/replayed, different concurrent operation was busy, changed target for same operation conflicted. Completed replay retained activationCount=1. Records survived backend replacement and host SIGKILL. |
| AC-5 owned graceful stop | During managed activation, a real admitted ticket PATCH and MCP tool request each settled once before clean native exit; reply and SSE closure observed. Delayed work was introduced only at service seams. Actual unresolved work exceeded the native deadline: nonzero stop, unchanged pointer, recovery-required. Unrelated process/listener survived the whole matrix. MDT-277 separately covers both signals, repeated signals, disconnects and stdio. |
| AC-6 actual successful/mixed activation | Backend API and MCP resource matched exact target; served frontend index/entry matched the seal, and independent browser Settings reported frontend/backend target builds. Partial frontend startup and actual old-MCP/new-backend mixture failed health; the latter specifically reported mixed-runtime-identity. |
| AC-7 interrupted recovery | Actual launchd host SIGKILL at staging, before switch, after pointer switch and after target health/before durable success. The main staging pause is before stage() begins; a separately hashed supplement kills the host while its actual Bun build child is running and checks all observed descendant processes terminate. Old descendants terminated; new host inspected the unfinished record and verified prior identities before recording failure/rollback. No premature success. |
| AC-8 compatibility policy | Partial/mixed health failures restored and verified old code. A deliberately unsupported configuration made actual project-read health fail for both versions; compatibility gate retained candidate pointer/config and returned recovery-required without downgrade. A separate old-code process confirmed it could not read the fixture project. |
| AC-9 local state | Full external ticket/config/credential/cloud-journal hashes unchanged across failures and crash recovery. One intended ticket mutation is recorded separately and became the later baseline. Incompatible configuration change was deliberate and preserved; ticket, credentials and journal bytes stayed unchanged. No production data, cloud deployment or migration. |
| AC-10 refusal/environment faults | Dirty/diverged source refused with its bytes/HEAD intact; custom/unmanaged/wrong-install/floating-target/arbitrary-command-or-URL controls refused. Actual tooling, source/install, permission and disk failures executed. A second supplement fetched a controlled local dependency tarball to generate a matching frozen lock, shut its origin down, then staged the exact fault commit with an empty isolated Bun cache. Real Bun reported ConnectionRefused, the frozen lock stayed unchanged and old serving/data checks passed. Its fixed shim only sets cache location and execs real Bun; temporary fault-target/tool configuration is restored after cleanup. No stash/reset or port kill. |
| AC-11 reproducibility/deliverables | Frozen final harness, exact fixture delta bundle, bounded hashed archive/log inventory and operator runbook retained. Throwaway source is ignored per the PoC workflow; a fresh checkout needs the recorded local replay archive. |
| AC-12 verdict boundary | All bounded research gates passed; production implementation/enablement is separate. No updater API, UI, notification feature or permanent launchd installation shipped by this PoC. |

## Research answers

| Question | Verdict | Architectural implication |
|---|---|---|
| RQ1 supervisor/installation ownership | GO for this disposable per-user launchd boundary | Keep replacement in a host supervisor with explicit installation identity and retained process ownership. |
| RQ2 exact separate candidate | GO with controlled local source trust | Pin full commit, frozen build separately, seal outputs/dependencies and revalidate before reuse. Production publisher authenticity remains MDT-276/MDT-274 work. |
| RQ3 interrupted activation | GO for tested process crashes | Durable operation precedes acknowledgement; launchd removes old descendants; restart reconciles journal/pointer and verifies actual component health. A freed lock never means success. |
| RQ4 rollback/data preservation | GO for migration-free fixtures and explicit incompatible-config refusal | Roll back code only when the declared data/config format is compatible. Unknown/unsupported formats retain evidence and require explicit repair or compatible code. |

## Limits and discoveries

- This proves macOS 15.7.9 arm64 with an Aqua launchd session and local exact-source fixtures. Docker, Windows/Linux, other macOS installations, unattended system services, packaged installers and externally managed clients were not proved.
- Fixture trust does not establish GitHub publisher authenticity, signed downloads, TLS/archive handling, dependency supply-chain security or remote release availability. The real source-fetch failure was against an unavailable fixed local fixture origin. The main frozen-install failure used an actual source/lock mismatch. The separate dependency supplement proves actual retrieval failure for a previously fetched controlled loopback artifact with a matching lock and empty cache. It does not claim an external registry outage.
- The two successful fixture releases share application/data behavior and differ in provenance. No real MDT migration was executed. The incompatible example is a deliberately unsupported/corrupted local configuration; a production adapter needs trustworthy release compatibility metadata and a real policy before it can claim migration-safe rollback.
- SIGKILL and fsync/atomic replacement are process-crash observations, not power-loss, hardware/filesystem or OS-upgrade guarantees. Production admission/authentication, retention/redaction, malformed-journal recovery, installation/uninstallation and operator opt-in remain production work. The research host accepts only status/update/replay; startup reconciles unfinished records. After a native stop failure the harness explicitly inspects unchanged data and restarts the same release. No persisted operator-acknowledgement protocol is implemented or proved.
- Early harness iterations selected a non-module script for the frontend fingerprint and raced launchd re-bootstrap. One exploratory rollback observation was contaminated by overlapping controllers and is excluded. The accepted fresh run used a controller lock, exact mixed-failure assertion, full serving-byte checks and unchanged harness hashes through completion. Its 38 observations and 19 operations are distinct from two later supplements. The in-flight-build supplement freezes nine source files; the unavailable-dependency supplement freezes ten. Each adds one observation/operation, leaving the earlier frozen inputs unchanged. Total: 40 observations and 21 operations.
- Native runtime shutdown was a real prerequisite: process exit 0 and a closed HTTP connection had concealed abandoned admitted work. MDT-277 addresses that production defect; its API regression lane uses Jest's existing force-exit workaround and is distinct from the real compiled-process lifecycle proof.

## Deliverables and cleanup

| Ignored spike file | Purpose |
|---|---|
| `poc/managed-supervisor/prepare.py` | Fresh UUID, exact trust fixtures and old frozen native build |
| `host.py` | launchd-owned private admission, lock, durable journal, staging/seals, owned handoff and recovery |
| `frontend.mjs` | Fixed-release frontend/API gateway with retained hashed assets |
| `browser.mjs` | Independent real owner-session Chromium build observations |
| `delay.mjs` | Observable delayed service seam for admitted work/deadline faults |
| `experiment.py` | Sequential acceptance/refusal/fault/crash matrix and unique-job/volume cleanup |
| `inflight_staging.py` | Supplemental actual in-flight Bun build crash, descendant cleanup and recovered serving/browser/data proof |
| `dependency_failure.py` | Matching-lock real unavailable-artifact staging failure and preserved old serving/data proof |
| `archive.py`, `README.md` | Bounded credential-free retention and replay/cleanup instructions |

The source is throwaway and must not be adapted into the production updater. The run boots out only its unique launchd job, closes its independent browsers/listener and detaches the bounded disk image. Evidence excludes dependency trees, runtime binaries and credential bytes. Temporary fixture roots are removable only after UUID/child/mount verification; the original development checkout and concurrent MDT-206 work remain untouched.
