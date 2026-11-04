# MDT-273 initial experimental architecture

This is the historical pre-MDT-277 design. Its shutdown/process-owner observations describe that baseline. The completion experiment uses the [managed architecture](managed-architecture.md) and repaired runtime, with executed findings in [poc.md](poc.md).

## Purpose and decision boundary

Investigate one disposable macOS arm64 native installation using the exact committed MDT-270 source. This is an experiment design, not a production updater contract. A positive verdict requires every safety gate in MDT-273; an observed lifecycle failure yields a no-go with narrower independently proved findings. Docker and the active development checkout are excluded.

## Existing owners and fit

- `start.sh` currently selects processes by port and uses SIGKILL. It cannot be the managed adapter. Do not invoke it.
- `server/server.ts` owns its listener and sockets and awaits `bootstrap/createRuntime.ts` disposal. That runtime drains owned background work, but does not promise settlement of every foreground mutation.
- `mcp-server/src/index.ts` owns signal handlers that call `process.exit(0)` immediately. The HTTP transport separately registers session/listener shutdown. Test the actual executable to determine whether that shutdown and admitted tool work can settle.
- MDT-270 owns immutable per-component identity. Use its compiled outputs without modifying their provenance; no runtime Git/version fallback.
- The experimental parent owns only Popen child handles. It never searches ports for PIDs. CLI and MCP instances launched by external clients remain outside this boundary. A future OS supervisor must provide durable process identity and restart semantics; a Python parent alone does not establish launchd readiness.

## Layout and data model

A fresh temporary installation contains `installation.json` (UUID and adapter), `releases/<full-commit>/` (clean exact detached source plus ignored build outputs), `current` (relative symlink), `state/operation.json` (operation ID, installation ID, exact previous/target commit, phase, compatibility and observation), `state/update.lock` (stable lock inode) and `data/` (synthetic tickets, configuration, credentials and cloud-journal fixture). Mutable state never lives under a replaceable release. No production credentials or copied personal data.

The state progression is staging → verified → switching → awaiting-health → succeeded. Failures before switching leave current usable. Interrupted switching/awaiting-health is recovery-required until actual identities are observed. A prior-release pointer is not evidence that rollback is data-compatible. Unknown or incompatible format compatibility prohibits downgrade.

## Experimental flows

1. Create a local trust fixture repository from commit `03ebd71d9784b6c8d64c8e5ed97e24304f08a064`, with two explicit stable fixture tags/commits. Advance the branch independently. Resolve only supplied full commits; reject floating target selectors.
2. Install with frozen lockfile and build in each separate release area. Capture build logs, exact identities and bounded output fingerprints. Verify source commit, clean tree, stable tag and component identity. Tampered manifests fail before switching. Fixture trust is an explicit allowlist of local commit IDs, not publisher authentication.
3. Run actual compiled backend, frontend assets and MCP diagnostics from disposable configuration. Observe identity before/after isolated directory switching; retain old output. Generic HTTP 200 or spawn success is insufficient.
4. Exercise a stable OS advisory lock, journal persistence and process interruption. Use atomic same-directory replace plus fsync for the record. A crash releases the lock but must retain the unfinished journal; a new contender must reconcile it, not simply proceed. These are process-crash experiments, not power-loss proofs.
5. Test actual MCP admitted-work shutdown with a deterministic delay at its dispatch seam and a marker around the real HTTP session shutdown. Controls run the same request without a signal. Do not patch signal/exit behavior. If SIGTERM loses admitted work or bypasses disposal, record AC-5 failed and stop any claim of safe managed activation.
6. Preserve synthetic state byte hashes and mode, and verify an unrelated sentinel child survives. Exercise rejected targets, missing tooling, actual frozen-install failure and permission denial. Label injected disk/health/compatibility faults separately from real OS/provider outcomes.

## Invariants and review

- No source/runtime changes, active server restarts, cloud calls/deployments, broad kills, stash/reset or production publication.
- No generic user-selected command/URL/path adapter. Every experiment target is beneath its newly created temporary root.
- Fault observation must be distinguishable from harness failure; logs and report explicitly identify simulated seams and unexecuted gates.
- Spike code stays ignored under `poc/native-recovery/` per the MDT PoC workflow. Preserve its exact replay bundle and hashes in worktree Git evidence, and state the fresh-checkout reproducibility limitation. Findings and operator recovery guidance are tracked documents.
- Review before execution: separate staging and fixed identity fit current outputs; lock ownership does not imply process ownership; current MCP signal handling is the least-confident seam. Do not invent a production supervisor to hide that seam.
