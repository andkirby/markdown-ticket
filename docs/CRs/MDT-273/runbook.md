# MDT-273 experiment and recovery runbook

## Supported boundary

Only the disposable macOS arm64 fixture described in [poc.md](poc.md) was exercised. It is not an installed updater or a recovery procedure for an arbitrary source checkout. Docker is excluded. POC success messages describe observations, including expected unsafe signal outcomes.

## Replay and inspect

1. Locate the evidence/replay archive recorded in [evidence.md](evidence.md), verify its SHA-256, and extract the spike under this ticket's ignored `poc/` directory.
2. Run the four commands in its README from a checkout containing MDT-270. Preparation creates a fresh UUID and temporary root. It uses two local fixture tags, frozen installs and full builds; it publishes nothing.
3. Read `installation.json`, `state/runtime-observations.json`, `state/backend-observations.json` and `state/crash-observations.json`. Build/install/offline-dependency logs are under state. Credential fixture bytes are excluded from the retained archive.
4. Distinguish script exit 0 from the updater verdict: signal failure observations are expected by this research harness. The overall updater verdict remains NO-GO.

## Interrupted operation

- Preserve the operation record and verify its installation UUID, exact previous/target commit and interruption phase before considering any action. A freed lock is not evidence that an operation completed.
- Compare the recorded pointer with actual frontend/backend/MCP identities and health. A pointer selects disk output; it does not identify all running processes or in-memory frontend code.
- If process ownership cannot be re-established, leave recovery-required. The spike parent can terminate only its own retained child handles; it cannot safely reattach after a parent crash. Do not substitute the repository start.sh port-kill path.
- Do not mark success from an HTTP 200 or process exit 0. This experiment shows why both can conceal unfinished work.
- Unknown or incompatible ticket/config/journal formats prohibit automatic downgrade. This POC does not establish a compatible data rollback path. Retain evidence and obtain an adapter-specific recovery plan rather than merely reversing the current symlink.

## Cleanup

The successful harness closes its own browser and child processes. Retain the replay archive, sanitized observations and report. Remove only temporary roots whose installation.json UUID matches a recorded POC run, after confirming that run's children have exited. Do not remove user data, arbitrary directories or global project registrations. The disposable credentials are synthetic and must not be copied into reports.

## Resume gate

First deliver the [shutdown repair](shutdown-gap.md). Then prove a selected OS supervisor's lifecycle, host-operation replay, coordinated identity/health activation, interrupted activation and compatibility-aware rollback. Repeat all remaining MDT-273 acceptance gates before changing its verdict or enabling production execution.
