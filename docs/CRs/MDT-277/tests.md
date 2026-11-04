# Verification contract

- TEST-group: Bun focused lifecycle tests: admission, nested leases, rejection/settlement, response-chain quiescence and idempotent stop.
- TEST-api: real application/request adapter tests: late denial, disconnected request and nested async capability ownership.
- TEST-mcp: real HTTP app/SDK tests: stop handle, late rejection, protocol response flush, SSE/session disposal and existing boundary regressions.
- TEST-native: actual compiled backend, MCP HTTP and MCP stdio under both signals, repeated stop, real synthetic mutation persistence, disconnect and deadline failure. Existing MDT-273 no-signal controls are retained as behavioral evidence.
- Build all packages; focused package-config ESLint, root tooling TypeScript and module boundary gate. Existing unrelated broad gate findings must be distinguished from this change.

Independent review refinement: TEST-auth holds actual read-session/token resolution inside the common API auth middleware across stop, then proves the admitted controller dispatch settles before disposal. Native idle acceptance covers both SIGTERM and SIGINT for all three consumers (20 compiled scenarios total). Existing assertions are retained; this adds missing coverage.
