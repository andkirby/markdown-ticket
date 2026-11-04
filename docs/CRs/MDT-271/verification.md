# MDT-271 verification

Independent review: PASS, all 12 ACs and eight requirements; ticket ACs are checked.

## Executed acceptance

- Shared core: 39 cases cover opt-in, stable numeric/provenance comparison, malformed/draft/prerelease rejection, concurrent callers and actual separate processes, owner crash/reclaim, restart/ETag/304, categorized failures, durable throttling and corrupt metadata/control, fixed provider target, body timeout, private modes, timer convergence, stop settlement and authoritative cross-backend state. The total includes two pure policy tests proving capped backoff and HTTP-date/reset handling.
- Common HTTP graph: five feature cases cover strict input, owner/anonymous/scoped access including case-insensitive GET/HEAD/OPTIONS, sanitized no-store output, opt-in/budget restart, config inspection/generic disable, and startup plus real ticket read/edit while release HTTP is blocked. The focused five-suite regression command includes existing auth/config/build/shutdown contracts (37 cases total).
- Browser: one Playwright acceptance loads all three tickets, injects fail-closed corrupt operational state without contacting GitHub, reloads the board and opens a ticket. Executed through the documented wrapper with ephemeral owned services and teardown.
- Domain: 287 Jest tests and 97 Bun tests cover every existing domain test file with its actual runner. The package's aggregate Jest command initially misclassified three existing bun:test files; those three pass under Bun. No tests are skipped or assertions relaxed.
- Domain/shared builds, all six package TypeScript checks, changed source lint, config inspection and Knip unused-file check are part of the final deterministic plan. Two existing no-explicit-any warnings in runtime listener composition remain unchanged; new code introduces no lint errors.

## Evidence and scope

Immutable plans, before runs and completion runs live under `.git/mdt/evidence/MDT-271/`. Original RED and subsequent regression REDs are retained. `core-run.json` proved JSON-null/timer-race RED to GREEN; `authority-run.json` proved cross-backend authoritative state RED to GREEN. `integration-infrastructure-run.json` deliberately retains the failed real-source Jest-mapping prerequisite. The final plan/run is `scheduled-plan.json` / `scheduled-run.json`; the independent review envelope binds the exact changed-file digests and reviewed documents.

Architecture commit: f6ebdf49. A two-field existing shutdown test fixture repair is isolated in e0f6ff36. Concurrent MDT-206 work was already committed separately before this implementation began. No running user service was restarted; browser services were created and removed only by the test wrapper.

This delivery checks the fixed official stable feed anonymously and never installs or downloads assets. The official feed's previously observed 404 is explicitly supported; no production release was published. No notification surface, CLI checker or Docker integration is claimed. The tested coordination boundary is same-host local filesystem storage, not distributed/network filesystems. Physical power loss and untested platforms are not acceptance claims.

## Final review and closure

The final accepted plan digest is `078fbd11958bbececcc6dfb716eb076267058c842aea0b81b9551c7af8909e00`; evidence digest is `928181c627fe744496601bef5e10025c72dd7a6142d58207057216db07136818`. `independent-review.json` contains the full AC matrix. Review identified a stale-timer race across backends; scheduled admission now rechecks both deadlines under the lease, and its RED-to-GREEN interleaving is retained. Schema ownership was corrected without a new dependency, preserving all validation assertions.

`closure-plan.json` / `closure-run.json` verify documentation/ticket bookkeeping and unchanged implementation/test digests after the accepted full run; they do not claim a second build/test execution. The aggregate verifier counts can add suite totals to Jest test totals; the exact raw results are 39 shared, 37 API, 287 domain Jest, 97 domain Bun and one browser case.
