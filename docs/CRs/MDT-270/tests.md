# Build identity verification plan

| Proof | Coverage | Command family |
|---|---|---|
| TEST-provenance | tagged/dirty/ahead/ambiguous/missing provenance, strict schema, component mismatch and frozen snapshots | bun test scripts/build-identity.test.ts |
| TEST-api | real application graph, owner/anonymous/read-only, health/status, snapshot stability | server Jest build-identity.test.ts |
| TEST-consumers | compiled artifact identity, unrelated cwd, no runtime Git, CLI JSON/YAML, MCP initialize/resources and stdout | bun scripts/probe-build-identity.ts |
| TEST-browser | owner-only Advanced diagnostics and reader request denial | Playwright settings/build-identity.spec.ts through repository wrapper |

- Tests must fail before implementation and pass without weakening expectations. Full production builds, CLI build, focused lint/typechecks and module boundaries must also pass.
- Compiled probes use a copied disposable manifest, no production data or public release. Native processes are disposable; existing services are never restarted.
- Record browser, compiled process, API and schema evidence separately. Fixture tests do not prove live publication, which is out of scope.
