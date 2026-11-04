# MDT-273 managed experiment and recovery runbook

## Supported boundary

This is the operator/replay procedure for one **disposable macOS 15.7.9 arm64, Aqua-session launchd** experiment. It does not install a production updater. Use synthetic tickets/configuration/credentials only. Docker, arbitrary source checkouts, system services, other platforms, externally launched CLI/MCP and real data migrations are outside the proved boundary.

The [report](poc.md) is the decision; [evidence.md](evidence.md) identifies the accepted run and hashed local archive. The [initial No-Go](initial-poc.md) predates the MDT-277 shutdown repair and must not be confused with the accepted completion run.

## Replay

1. Use a checkout containing runtime commit `6421bc56315f6f1f418b37a5a794996f088ed165` and this ticket's completion documents. Obtain the local evidence directory listed in evidence.md; a fresh Git clone alone does not contain the intentionally uncommitted spike.
2. Verify replay.tar.gz against its recorded SHA-256. Inspect its file list, then extract the known `managed-supervisor/` directory beneath `docs/CRs/MDT-273/poc/`. The archive contains only the ten documented source/instruction files. The incremental fixture bundle can preserve the exact observed fixture commits; the replay also creates fresh equivalent commits/tags.
3. Follow that README for `prepare.py` and `experiment.py all`. After the full run exits 0, run `python3 docs/CRs/MDT-273/poc/managed-supervisor/inflight_staging.py` for the separately hashed in-flight build-crash supplement, then run `python3 docs/CRs/MDT-273/poc/managed-supervisor/dependency_failure.py` for a matching-lock unavailable-artifact staging failure, and finally run `archive.py`. Preparation creates a fresh UUID-marked temporary root and exact-source old build. The supervisor stages/builds the candidate separately. UUIDs, candidate commit timestamps, ports and build IDs vary; compare each run with its own installation record/seals.
4. Allow the sequential matrix to finish. A controller lock prevents overlapping experiments on the same installation; do not run independent phase commands concurrently. A frozen input inventory must match through completion. Expected process exit is 0 with all observations passing. Individual fault operations must fail, roll back or require recovery as their assertions specify.
5. Inspect actual operation records, stage logs, host events, frontend/backend browser observations, serving-byte hashes and data baselines. Do not infer success from a script's intermediate PASS, a current symlink, process spawn or generic HTTP 200.

## Inspect an interrupted operation

- Establish the exact temporary root and installation UUID from workspace.json/installation.json. Match the operation's installation ID, previous/target full commit and phase. Keep all records and logs. An advisory lock becoming free proves only that its holder is gone.
- Only the uniquely labelled launchd job owns this runtime process group. The adapter's retained process handles own backend, MCP HTTP and frontend gateway. Never find or kill a process by its listening port, and never use start.sh for replacement/recovery.
- Before-switch build/verification failures leave old code and assets serving. An interrupted accepted/staging operation is reconciled to a failed operation only after the old exact code starts and its identities/health are verified.
- At switching/post-switch/pre-success interruption, launchd must remove the old descendants before replacement ownership. The experimental host restores known previous code only when its declared data/config format remains compatible, then verifies backend/MCP identities, frontend served bytes and project/ticket read health before recording rollback.
- A native stop deadline or disposal failure is recovery-required. The pointer remains unchanged; inspect admitted-work outcome and data before deliberately restarting the same known release. Do not treat a broken connection or exit 0 as proof of settlement; the compiled MDT-277 lifecycle evidence is the stop contract.
- Unknown/incompatible data/configuration prohibits automatic downgrade. Preserve current pointer, both release areas and the unsupported configuration; inspect the retained operation instructions. Restore explicitly compatible configuration/code through a reviewed operator repair. Reversing current alone is unsafe. The harness's final synthetic repair is explicitly manual and does not prove a real migration downgrade path.
- Success requires the expected actual frontend/backend/MCP build, project/ticket read health and a durable terminal operation. Completed operation replay must retain activationCount=1; a reused operation ID with another target is a conflict.

## Trust and production handoff

The test's fixed local repository and full-commit allowlist supply fixture trust. Frozen dependency installation and full build/seal validation precede owned stop. Production publisher verification, remote artifact handling, compatibility declarations, bounded retention, operator opt-in and owner/API/CSRF authorization remain separate implementation work in MDT-276/MDT-274. Discovery and persistent notifications remain MDT-271/MDT-272. A positive research verdict enables design within the proved boundary; it does not enable update execution or install a permanent supervisor.

## Cleanup

The accepted full run boots out its exact unique job, closes independent browsers, terminates its unrelated test sentinel through its own handle and detaches the bounded 64 MiB disk image. Verify those facts before deleting fixtures.

For an interrupted controller: read its exact UUID first; boot out only `gui/<uid>/org.markdown-ticket.poc.<installationId>`, wait for its recorded host/child group to disappear, and detach only that root's `bounded-volume` mount if still attached. Archive observations, operation records and sanitized logs before removing only the UUID-marked temporary root. Never copy credential bytes into retained evidence. Do not remove user data/global registrations or operate on the active development checkout.
