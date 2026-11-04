# MDT-276 implementation tasks

### Task 1: Verified stable publication command

- Canonical task: TASK-1.

**Skills**: mdt:implement, zod-validation-utilities
- Creates: scripts/releases/publication.ts, scripts/releases/adapters.ts, scripts/publish-stable-release.ts, docs/RELEASE_PUBLISHING.md.
- Modifies: package.json, scripts/AGENTS.md, README.md, .knip.json if the intentional gh prerequisite requires declaration, and this ticket's completion metadata.
- Owns frozen verification asset: scripts/releases/publication.test.ts, written before implementation. No assertions are weakened to make implementation pass.
- Makes GREEN: TEST-policy, TEST-command, exact_publication, publication_replay, publication_failure.
- Verify: focused Bun policy/real-Git/subprocess acceptance, root tooling tsc, focused ESLint, module ownership and unused-file gate. Independent read-only review checks all seven primary acceptance criteria.
- Observe: local default never reaches provider; explicit fixture publication returns exact commit/notes digest only after persisted read-back; lost-response replay has one POST; conflicts preserve provider/tag; credentials never appear in rendered output.
- Re-plan: new runtime owner/dependency, changed source trust/compatibility, a dirty unrelated file entering scope, weakening tests, or conflating fixture-only acceptance with a live release.
- Excludes: production publication during tests, tags/notes-history mutation, Docker, runtime auto-check/update/notifications, existing servers and MDT-206 edits.
- [x] Architecture and canonical ownership committed before implementation.
- [x] Frozen tests demonstrate behavior absent before implementation.
- [x] Planned source and operator guide implemented; focused 27-test run passes. The original behavioral RED is retained; the continuation preserves GREEN source/tests after the separate dd55ac01 type-check prerequisite. The prelive review refinement adds FIFO/malformed UTF-8/BOM checks without weakening the existing suite; regular-file capped decoding and accurate provider-race documentation precede live acceptance and final review.
- [x] Independent completion review passed all seven ACs and eight canonical requirements/constraints, with truthful live-publication limits.

No task completion or ticket closure is inferred from a successful tag push. The command's software readiness and an actual published stable feed are separate evidence.

## Executed milestone

Thirty frozen policy/source/command tests, tooling types, focused lint, module ownership and unused-file checks pass. Actual private GitHub publication, persisted read-back, replay and conflict also pass. Production publication is excluded. The private minimal fixture is retained with explicit GitHub archival-error evidence. Final independent review remains before the implementation commit.

Final closure uses six verification families: the five software gates plus actual GitHub receipt/source/cleanup-state verification. The official latest-release 404 remains an operational input for discovery, not a fabricated production publication.
