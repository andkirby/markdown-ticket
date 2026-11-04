# MDT-273 managed installation completion experiment

## Purpose

Complete the remaining safety gates for one disposable macOS arm64 native installation, using the independently reviewed MDT-277 runtime. This experiment is a bounded prototype, not the production updater in MDT-274. Existing source checkouts, Docker, Windows/Linux, externally launched CLI/MCP and real migrations remain outside the supported adapter.

## Reviewed architecture

1. A uniquely named per-user launchd job owns a foreground Python supervisor and its native child process group. A preliminary real launchd crash probe proved restart, old-child group cleanup and unrelated-process preservation. No process is selected by a port or guessed PID. The job is installed only from a temporary plist and always booted out by the experiment controller.
2. Installation state is explicit: schema/adapter, UUID, fixed source trust fixture, allowlisted full commits, fixed runtime tools/ports, immutable release areas, external synthetic data/config/credentials/journal, a stable advisory-lock inode and durable per-operation JSON records. A private Unix socket accepts only status and exact-target update/replay. Recovery is startup reconciliation plus explicit inspected operator/harness repair; no recovery command or persisted acknowledgement gate is implemented. Unknown fields, identities, targets and unsupported/unmanaged layouts are rejected. No generic shell/URL/path command interface.
3. The supervisor persists an operation before acknowledging its client, holds an exclusive installation lock, and owns staging outside the active release. Frozen install/build and output/source/identity verification finish before stop. A branch advancing never changes an exact selected commit. A retained sealed release can be reused only after revalidation. Same-operation replay cannot activate twice; concurrent different operations are rejected.
4. Activation order is: journal intent → drain/stop only owned native processes through MDT-277 → atomic current-link replacement → start fixed target processes → verify actual backend/MCP identities and served frontend index/entry bytes against their seal → durable success. Independent browser acceptance also reads the running frontend/backend identities through a real owner session. Old hashed assets remain served from retained release output for existing clients; browser memory is not host-owned.
5. Recovery on host restart reads the unfinished journal and actual current pointer, never a success flag inferred from a freed lock. launchd removes old descendants before replacement ownership. Before-switch interruption restores/starts known previous code; switching/post-start interruption rolls back only when the current data/config format is compatible. Every recovery verifies actual component identity/health before recording a terminal outcome. Unknown/incompatible format leaves recovery-required with no unsafe downgrade.
6. A declared incompatible/corrupted synthetic configuration is a real read-health failure case: old code cannot resolve the fixture project. The compatibility gate must retain evidence and refuse automatic code rollback. This does not prove any real MDT migration; supported automatic activation is limited to the two migration-free exact fixture versions. Native code/data compatibility remains a production release policy outside this POC.

## Structure and responsibilities

- `poc/managed-supervisor/experiment.py`: fresh fixtures/builds, launchd registration, independent clients/browser and the finite fault matrix; owns final job/process/temporary-volume cleanup.
- `poc/managed-supervisor/host.py`: private operation admission, stable lock, durable journal, staging/seals, owned child handles, activation and restart reconciliation.
- `poc/managed-supervisor/frontend.mjs`: disposable fixed-release static frontend and same-origin API proxy, with retained hashed-asset fallback; no updater endpoints.
- `poc/managed-supervisor/browser.mjs`: independent Chromium observation of actual frontend/backend build identity; always closes its own browser.
- Retained artifacts: compact source archive, exact fixture Git delta bundle, sanitized operation/identity/fault logs and SHA-256 inventory. Spike source stays ignored per the PoC workflow; the local archive supplies replay source.

## Required execution matrix

- Clean exact source staging while old release serves; requester/browser exit; source branch advance; one successful identity-verified activation.
- Concurrent operation, retry/lost response, completed replay and second-supervisor lock contention.
- Real source fetch, frozen-install, build, verification/tamper, missing-tool and permission failures; bounded actual disk-exhaustion experiment if supported, with no host-drive filling.
- Dirty/diverged/custom/unmanaged and wrong-install/unknown-target refusal, preserving the existing checkout and unrelated listener.
- Owned foreground/SSE drain during activation, actual mixed-version detection and compatible health-failure rollback.
- Actual launchd host SIGKILL at staging, switching and post-start/pre-success; journal retention, old-descendant cleanup, deterministic recovery and actual identities.
- Incompatible local configuration read-health failure: recovery-required, no downgrade, retained ticket/config/credential/journal evidence.

## Invariants and stop conditions

No active user services, user project data, real cloud state, production publication, broad port kills, stash/reset or global launch configuration changes. Only the uniquely labelled job, its temporary plist, its synthetic installation and its optional bounded disk image are touched. Native foreground settlement is proven separately by MDT-277 and again during managed activation. A failed safety gate keeps the overall verdict negative; individual fixture/injected fault checks cannot substitute for actual process/identity/recovery evidence.

Runtime baseline: `6421bc56315f6f1f418b37a5a794996f088ed165`. The launchd prerequisite and a real 64 MiB disk-image ENOSPC/cleanup probe passed before this phase. The disk image is a bounded fault fixture; no host drive is filled.
