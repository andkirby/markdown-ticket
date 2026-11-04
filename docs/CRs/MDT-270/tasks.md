# MDT-270 implementation tasks

## Scope

- Implement the reviewed architecture as one bounded vertical feature: immutable native artifact provenance through existing diagnostics surfaces.
- Canonical task: TASK-1. No unrelated ticket/runtime/UI changes, Docker, publication or automatic updates.
- Mutation inventory is sealed in the deterministic verification plan before code changes; existing dirty paths outside the inventory belong to another agent.

### Task 1: Expose native artifact identity across consumers

- Canonical task: TASK-1.
- Makes GREEN: TEST-provenance, TEST-api, TEST-consumers, TEST-browser and their linked acceptance scenarios.
- Creates: canonical schema, shared pure/Node helpers, thin manifest writer, frontend diagnostics child/config, CLI version action/snapshot, MCP resource adapter, focused tests and compiled probe.
- Modifies: relevant barrels/build scripts, executable/application/route injection, access policy, Settings composition, Vite define, CLI command/formatter/skill, MCP transport dispatch, system API docs and operator build guidance.
- Deletes: none.
- Re-plan trigger: manifest paths fail compiled acceptance, required SDK metadata is unavailable, auth policy cannot isolate readers, or an owned existing file becomes concurrently dirty.
- Verify: Bun provenance tests; server API tests; build:all plus CLI; compiled consumer probe; Playwright browser journey; focused lint/typecheck and module boundary checks.
- Observe: exact build manifests agree with each consumer's own output after changing cwd and removing Git access; owner-only browser/API diagnostics show those snapshots.
- [x] Reviewed architecture and mutation inventory preserved.
- [x] Required tests transition RED to GREEN without assertion weakening.
- [x] Compiled, API and browser acceptance passes.
- [x] Independent read-only completion review passes.

## Completion boundary

- The user authorized autonomous completion. Accepted implementation evidence and independent review are recorded below; the ticket is Implemented on the isolated branch. Merge and release remain separate from this completed implementation.
- Make separate scoped planning and implementation commits, leaving unrelated work unstaged.

## Accepted result

- All seven acceptance criteria passed independent read-only review with no findings. No assertions were weakened between the sealed RED baseline and accepted GREEN evidence.
- Native production build, 10 provenance tests, 4 API tests, compiled Git-free consumer probe and 2 Chromium journeys passed. Additional regression checks: 280 CLI tests and 21 MCP HTTP security tests passed.
- Focused package-config lint, tooling TypeScript and module boundaries passed. Broad boundary/Knip failures reproduce at the clean prerequisite baseline and are outside this mutation inventory.
- Prerequisite commit `c5810092` repaired existing type imports and the executable entry declaration before the feature verification baseline was sealed. Delivery stays on the isolated feature branch to preserve concurrent MDT-206 work.
