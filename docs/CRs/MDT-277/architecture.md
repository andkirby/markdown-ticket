# Native shutdown ownership

## Overview

Track promise settlement at the actual HTTP/SDK handler boundary, reject new admission when stopping starts, then dispose runtime resources. Each executable has one idempotent signal owner and an explicit stop deadline. This repairs the prerequisite found by MDT-273; it neither installs a supervisor nor enables updates.

## Reviewed decisions and program design

1. `shared/utils/workGroup.ts` owns a small process-local set of promises and admission state. An admitted lease may continue middleware/handler work after stop begins; new leases are rejected. Stop drains rejected/fulfilled work and one event-loop turn of chained response writes, until no owned promise remains. Socket finish/close is never a mutation-settlement signal.
2. `server/http/requestWork.ts` owns per-request leases and an explicit handler adapter. `createApplication` admits API requests after body parsing, before auth/session capability routes. Each API router registers handlers through the adapter; no Express internals or dynamic router monkeypatching. A disconnected request retains its promise ownership. SSE setup promises settle normally; the existing runtime owns stream lifetime. Public docs have no mutation lifetime and remain separate.
3. `server/server.ts` owns listener stop. Begin admission stop, drain foreground work, stop the existing runtime, then close sockets/listener. Resources are not disposed under an admitted mutation. Existing partial-start/error disposal remains non-successful on error.
4. MCP HTTP returns an explicit stop handle, removes transport signal handlers and tracks the entire RPC handler, including response enqueue. It ends all owned SSE streams (including standalone streams), shuts down sessions and closes its listener only after work settlement. The existing app factory exposes stop for acceptance tests.
5. MCP stdio returns a stop handle and tracks SDK handlers plus public transport.send promises. It closes the SDK server only after admitted work and protocol writes settle; stdout stays JSON-RPC only. Existing SDK argument parsing and auth/rate-limit behavior remain owned by their current modules.
6. `shared/utils/shutdown.node.ts` owns common idempotent SIGTERM/SIGINT deadline handling, used only by executables. Default 10000ms, explicit MDT_SHUTDOWN_TIMEOUT_MS (1..300000). Timeout or disposal error reports failure and exits nonzero; it cannot report graceful success while unresolved work remains. Fatal startup errors retain nonzero behavior. MCP waits for or cancels its own startup before disposal; repeated signals do not bypass stop.

Signatures: WorkGroup.admit(): WorkLease; WorkLease.run(action): Promise; WorkGroup.stop(): Promise<void>; createRequestWork(): {middleware, stop}; trackRequest(handler): RequestHandler; startHttpTransport/startStdioTransport(): Promise<{stop(): Promise<void>}>; installShutdownHandlers(stop, timeoutMs, reportError): uninstall.

## Fit and boundaries

Existing owners are server/app.ts, server/server.ts, server/bootstrap/createRuntime.ts and capability route registrations; MCP index.ts and its two transports own startup/dispatch. Reuse these owners. The reusable promise/deadline policy stays shared and imports no application/server modules. Runtime test seams are confined to test files and the disposable compiled probe; no production delay flags.

Files: shared lifecycle helpers; server HTTP admission adapter, composition/executable and explicit API handler registrations; MCP executable/transports; focused unit/API/SDK tests; compiled native acceptance probe; owner lifecycle docs. No ticket business-logic edits, config/data migrations, frontend behavior, Docker or user-service restart.

## Invariants and invalidation

- One signal owner per executable; no port/PID discovery or unrelated kills.
- Stop waits for actual admitted promise settlement despite client disconnect; no response-close shortcut.
- Registration adapters must cover nested capability routers and asynchronous auth/config handlers. A handler that starts work must return/await its promise; callback or detached background lifetime needs its own explicit owner.
- Output/protocol errors are settled outcomes; unresolved work at deadline is failure, not clean stop.
- Least confident: SDK response flushing and HTTP SSE teardown. Native process tests must prove these, including both signals, repeat signals and timeout failure before completion.
- User authorized autonomous architecture-first repair and completion of MDT-273. Design reviewed against current public Express/SDK seams; existing background drain remains unchanged.

Test configuration maps the new shared pure lifecycle helper to real source in both Jest consumers; no runtime mock substitutes for admission or settlement.

Regression prerequisite: the prior build-identity change left MCP Jest loading shared ESM build output from its CJS runner. Map the real build-identity source (as the backend already does) in a separate prerequisite commit, then rebuild and recapture behavioral RED before restoring this repair. No protocol or acceptance assertion changes.

Review refinement: the common asynchronous createApiAuthMiddleware registration is itself an owned HTTP handler and must use trackRequest. An admission lease alone is not pending work. The focused auth-resolution regression exercises that gap before the registration is fixed. Idle native acceptance covers both signals.

Native module entry declaration: Knip resolves backend/MCP imports through compiled shared output and reports the separately consumed shutdown.node.ts source as unused. Declare this concrete Node lifecycle module in shared.entry (as other external tooling entry modules are declared), with no ignored issue or broad glob suppression. Native acceptance proves both executable consumers invoke it.
