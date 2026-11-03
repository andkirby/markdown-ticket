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
- [ ] Reviewed architecture and mutation inventory preserved.
- [ ] Required tests transition RED to GREEN without assertion weakening.
- [ ] Compiled, API and browser acceptance passes.
- [ ] Independent read-only completion review passes.

## Completion boundary

- Implementation remains In Progress until evidence/review are recorded; final ticket closure requires user review.
- Make separate scoped planning and implementation commits, leaving unrelated work unstaged.
