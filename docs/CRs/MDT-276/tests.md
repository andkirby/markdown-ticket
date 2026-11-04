# MDT-276 executable verification

Canonical TEST-policy and TEST-command cover all behavior requirements, both constraints and the publication ownership obligation. Run `bun test scripts/releases/publication.test.ts`.

The policy matrix asserts local-only default, one create plus persisted read-back, identical replay/lost-response reconciliation, metadata/source conflict, invalid stable inputs, source movement and sanitized failure/uncertainty. Real Git fixtures cover existing annotated/lightweight tags, branch movement, expected-commit mismatch and wrong origin. The subprocess acceptance invokes the actual maintainer entrypoint through a disposable provider command, proves zero provider calls in preparation and one POST across response loss/replay/conflict, and checks credential redaction.

Root tooling TypeScript, focused ESLint and existing module/unused-file gates verify integration. Tests publish no real release; live authorized publication is a separate operator observation. Test sources/assertions freeze before implementation and require an explicit upstream refinement if a discovered gap needs additional coverage.

Review refinement adds FIFO rejection before blocking reads, malformed UTF-8 rejection and exact BOM-byte preservation. The 27 existing tests/assertions remain; the three new cases are frozen and demonstrate the notes-boundary defects before repair.
