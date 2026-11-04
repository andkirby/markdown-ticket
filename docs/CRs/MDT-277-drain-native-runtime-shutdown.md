---
code: MDT-277
creationId: 86ef22bf-9917-4cb8-b7f5-b6d285265af6
status: Implemented
dateCreated: 2026-11-04T07:04:32.353Z
type: Bug Fix
priority: High
phaseEpic: MDT-251
relatedTickets: MDT-273
---

# Drain admitted work before native runtime shutdown

## 1. Description

### Requirements Scope
- `brief` — repair the native runtime shutdown contract before managed activation can be proved.
- Parent epic: MDT-251. Discovered by MDT-273; the updater POC remains a no-go until this is verified and its remaining safety gates pass.

### Problem
- Compiled MCP handles SIGTERM/SIGINT with immediate successful exit. Its HTTP session shutdown handler is bypassed and an admitted delayed tool call does not settle.
- Compiled backend awaits owned background runtime disposal but can exit before an admitted foreground ticket mutation settles. Destroying request sockets does not settle the underlying mutation.
- A supervisor could interpret exit code 0 as a safe stop and switch code while accepted work has been abandoned.

### Gap Analysis
- Actual-executable controls without signals completed the same requests. Under SIGTERM and SIGINT, both compiled runtimes abandoned admitted work and exited 0.
- Evidence and deterministic delay-seam limitations: [MDT-273 PoC](MDT-273/poc.md).

### Affected Areas
- `server/` executable/application lifecycle and foreground admission.
- `mcp-server/` executable, HTTP/stdio disposal and tool admission.

## 2. Desired Outcome

### Success Conditions
- A native supervisor can distinguish completed graceful shutdown from unresolved work.
- Already admitted mutations settle or have an explicit durable recovery outcome before clean exit; new work is rejected once stopping begins.

### Constraints and Non-Goals
- Preserve existing auth, source launchers, ticket/cloud-journal semantics, and backend watcher/stream/background disposal.
- Preserve MCP protocol-only stdout. No global port kills, unrelated process termination, production update controls, Docker, migrations or cloud deployment.
- No existing user service is restarted during implementation verification; use disposable native processes and synthetic local data.

## 3. Open Questions

| Area | Required architecture decision |
|---|---|
| Ownership | One idempotent shutdown owner per executable, with explicit runtime/transport handles |
| Admission | Define when a request/tool becomes admitted and how its full mutation lifetime is tracked |
| Timeout | Define bounded stop and a non-success/recovery outcome when work cannot settle; socket closure alone is not completion |
| Compatibility | Reconcile HTTP and externally managed stdio lifetimes without claiming control over client-owned processes |

## 4. Acceptance Criteria

- [x] AC-1: SIGTERM and SIGINT use the same idempotent shutdown path per runtime; repeated signals or overlapping disposal neither skip cleanup nor exit prematurely.
- [x] AC-2: Once stopping begins, new API mutations/MCP tool work receive an explicit unavailable/stopping result without invoking mutation services; already admitted work is tracked to settlement.
- [x] AC-3: An admitted delayed backend ticket mutation and admitted MCP tool call finish their required owned work or persist an explicit recovery outcome before a clean exit. Client disconnect or socket destruction does not count as settlement.
- [x] AC-4: MCP HTTP session/listener disposal is invoked and awaited; stdio closes through its owned transport without human stdout output. Backend retains watcher/SSE/background-journal disposal and drains admitted foreground work.
- [x] AC-5: A configured stop deadline cannot produce a clean graceful-success claim while required work is unresolved; the supervisor receives a distinguishable failure/recovery outcome and preserved evidence.
- [x] AC-6: Real compiled executable tests exercise idle and in-flight work under both signals, controls without signals, late admission and repeated stop. Fixture mutations are neither silently dropped nor duplicated, and protocol/auth behavior is preserved.
- [x] AC-7: Tests verify the documented owned work, including async mutation/journal settlement, rather than only asserting process exit, HTTP 200, closed sockets or a mocked dispose call.
- [x] AC-8: The shutdown contract and operator deadline/recovery semantics are documented, an unrelated sentinel remains alive, and MDT-273 rerun prerequisites remain explicit. This fix alone does not authorize production updating.

## 5. Verification

- Reproduce the two MDT-273 controls and four failing signal cases before implementation.
- Add focused lifecycle tests and native compiled acceptance using synthetic data and retained operation evidence.
- Review architecture before implementation; re-run the managed-install POC only after this shutdown contract is proved.
## 6. Implementation Verification

- Architecture and task ownership: [architecture](MDT-277/architecture.md), [tests](MDT-277/tests.md), [tasks](MDT-277/tasks.md); canonical Spec Trace records preserve the requirement/task links.
- Explicit promise admission/settlement is shared by backend request adapters and MCP lifecycle owners. Native timeout/disposal failures are non-successful; no updater or data migration is introduced.
- Frozen regression inputs demonstrate the previous missing admission/stop behavior before implementation. The MCP real-source Jest mapping prerequisite is committed separately; behavioral RED was recaptured after it.
- Focused checks: 3 lifecycle unit tests, 2 HTTP admission/disconnect tests, 1 MCP stop test and 19 existing protocol-boundary tests passed. The compiled native probe passed all 20 scenarios. Full native build and deterministic mutation checks passed. Independent read-only completion review passed all eight criteria after the authentication refinement.

- Independent review refinement adds a real common-authentication delay regression and idle SIGINT for all consumers. The former failed before wrapping the shared async auth registration; the unchanged prior implementation remained the preserved baseline for this focused repair milestone.

- The completed milestone includes 20 compiled scenarios and a passing real-authentication regression. Final API regression: 34 suites, 378 passed and 8 existing skips, including the added real-authentication case. This broad Jest lane uses its established `--forceExit` cleanup workaround; it is not the native lifecycle proof. The separate compiled-process probe establishes actual stop behavior. Earlier MCP protocol/security regression: 41 passed; the final focused shutdown/auth/config rerun passed 18 tests. Unexecuted/skipped lanes are not counted as proven. No production updater or user-service restart was introduced.
