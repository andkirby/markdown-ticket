# MDT-277 implementation tasks

### Task 1: Repair native admission and shutdown ownership

- Canonical task: TASK-1. Owns shared promise/deadline helpers, server admission/route adapters and executable wiring, MCP dispatch/transport handles and executable wiring, focused tests, native compiled probe and lifecycle documentation.
- Makes GREEN: TEST-group, TEST-api, TEST-mcp, TEST-native, TEST-auth; graceful_native_stop and deadline_failure.
- Creates/modifies/deletes: exact inventory sealed in deterministic verification plan before implementation. No deletions. New TDD test inputs precede the sealed source baseline.
- Verify/Observe: focused lifecycle/API/MCP tests, build:all, compiled native shutdown probe, focused lint/typechecks/module gate; actual mutations settle before exit and timeout exits nonzero.
- Re-plan if SDK writes cannot be observed through public transport APIs, an async registration is uncovered, native stdout gains banners, or a new runtime/data owner is required.
- [x] Architecture and admission boundaries preserved.
- [x] Required tests RED to GREEN without weakening assertions.
- [x] Native signal/timeout/stream acceptance passes.
- [x] Independent read-only completion review passes.

Review repair milestone: previous implementation/evidence remains the preserved task baseline. Add the authentication-resolution regression and idle SIGINT scenarios, capture the new auth failure before fixing server/app.ts, then re-run the complete acceptance/build against the final source snapshot. No earlier assertion is weakened.

Completed: independent review passed all eight acceptance criteria. The final snapshot retains original RED→GREEN evidence plus the focused auth repair RED→GREEN and preserved existing GREEN lanes. No earlier assertion was weakened; idle signal coverage increased to20 native cases.
