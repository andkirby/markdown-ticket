# Proposed ticket: drain admitted native runtime work

Allocation is blocked by `ticket_key_ambiguous` for historical MDT-213 copies across the shared Git worktrees. This is an unallocated repair specification, not an MDT ticket key. Native-tool and CLI creation both failed before issuing a key. Preserve the existing identities; resolve allocation through the ticket owner rather than inventing a number.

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
- Evidence and deterministic delay-seam limitations: [MDT-273 PoC](poc.md).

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

- [ ] AC-1: SIGTERM and SIGINT use the same idempotent shutdown path per runtime; repeated signals or overlapping disposal neither skip cleanup nor exit prematurely.
- [ ] AC-2: Once stopping begins, new API mutations/MCP tool work receive an explicit unavailable/stopping result without invoking mutation services; already admitted work is tracked to settlement.
- [ ] AC-3: An admitted delayed backend ticket mutation and admitted MCP tool call finish their required owned work or persist an explicit recovery outcome before a clean exit. Client disconnect or socket destruction does not count as settlement.
- [ ] AC-4: MCP HTTP session/listener disposal is invoked and awaited; stdio closes through its owned transport without human stdout output. Backend retains watcher/SSE/background-journal disposal and drains admitted foreground work.
- [ ] AC-5: A configured stop deadline cannot produce a clean graceful-success claim while required work is unresolved; the supervisor receives a distinguishable failure/recovery outcome and preserved evidence.
- [ ] AC-6: Real compiled executable tests exercise idle and in-flight work under both signals, controls without signals, late admission and repeated stop. Fixture mutations are neither silently dropped nor duplicated, and protocol/auth behavior is preserved.
- [ ] AC-7: Tests verify the documented owned work, including async mutation/journal settlement, rather than only asserting process exit, HTTP 200, closed sockets or a mocked dispose call.
- [ ] AC-8: The shutdown contract and operator deadline/recovery semantics are documented, an unrelated sentinel remains alive, and MDT-273 rerun prerequisites remain explicit. This fix alone does not authorize production updating.

## 5. Verification

- Reproduce the two MDT-273 controls and four failing signal cases before implementation.
- Add focused lifecycle tests and native compiled acceptance using synthetic data and retained operation evidence.
- Review architecture before implementation; re-run the managed-install POC only after this shutdown contract is proved.
