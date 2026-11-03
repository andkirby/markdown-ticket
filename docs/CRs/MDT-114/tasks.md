# Tasks: MDT-114

Mode: normal bugfix. Prep extraction already exists; historical prep checkboxes
are not execution inputs. No part folders or new engine. Task 0 is inapplicable:
both builds and all command families execute. One bounded integrated task avoids
parallel ownership of the same parser/editor flow. All C1-C6 apply to Task 1.

## Architecture Coverage Check

| Layer | Arch Files | In Tasks | Gap | Status |
| --- | --- | --- | --- | --- |
| shared runtime | 1 | 1 | 0 | pass |
| MCP runtime | 6 | 6 | 0 | pass |
| test scaffolding | 5 | 5 | 0 | pass |
| owner docs | 2 | 2 | 0 | pass |

Both proposed tests were created by Tests and belong to the task's declared create
intent. Every other exact path exists; no missing runtime/bootstrap/config file.

## Milestone M1

All four canonical scenarios close in Task 1 through the real stdio runtime path.

### Task 1: Deliver canonical section identity and source span edits

**Canonical Task**: TASK-1
**Skills**: mdt:implement, mdt-tools
**Milestone**: M1 — safe section tool journeys (BR-1.1 through BR-3.2)
**Structure**: `shared/services/MarkdownSectionService.ts`
**Makes GREEN (Automated Tests)**: TEST-index, TEST-real-sections, TEST-stdio,
TEST-handlers. See tests.trace.md for concrete file bindings.
**Makes GREEN (Behavior)**: discover_copy, deep_mutations, safe_refusal, fresh_reads,
TEST-stdio.
**Scope**: shared section identity/spans and existing MCP snapshot/edit/output flow.
**Boundary**: local Markdown section operations, existing persistence adapter.
**Creates**:
- `shared/services/__tests__/MarkdownSectionService.test.ts`
- `mcp-server/src/services/__tests__/sections.real.test.ts`
**Modifies**:
- `shared/services/MarkdownSectionService.ts`
- `mcp-server/src/services/SectionManagement/PathResolver.ts`
- `mcp-server/src/services/SectionManagement/SectionRepository.ts`
- `mcp-server/src/services/SectionManagement/SectionEditor.ts`
- `mcp-server/src/services/SectionManagement/SectionService.ts`
- `mcp-server/src/services/SectionManagement/SectionPresenter.ts`
- `mcp-server/src/services/SectionManagement/ContentProcessor.ts`
- `mcp-server/src/tools/handlers/__tests__/sectionHandlers.test.ts`
- `mcp-server/tests/e2e/tools/manage-cr-sections.spec.ts`
- `mcp-server/tests/e2e/helpers/mcp-client.ts`
- `docs/MCP_SERVER_GUIDE.md`
- `shared/ARCHITECTURE.md`
**Deletes**: None
**Must Not Touch**: all baseline MDT-206/MDT-248/design/frontend/Playwright paths;
cloud synchronization, transports, package manifests and lockfiles.
**Exclude**: new patch/ref/revision/dry-run APIs, CAS claims, fuzzy/parent fallback,
new dependencies, prep replay, frontend work, commits/staging/server restarts.
**Anti-duplication**: import the shared parser/resolver; adapter translates errors.
**Duplication Guard**: remove conflicting validation/cache ownership; verify no
second heading parser or global rename regex remains in this flow.
**Re-plan Trigger**: owner boundary mismatch -> architecture; test expectation
mismatch -> tests/BDD; invalid command/mutation intent -> tasks; product choice ->
requirements. At most two implementation attempts. Never weaken tests.

**Verify** (repository root):
```bash
bun run --cwd shared jest --runInBand --runTestsByPath services/__tests__/MarkdownSectionService.test.ts
bun run --cwd mcp-server jest --runInBand --runTestsByPath src/services/__tests__/sections.real.test.ts
bun run build:shared
bun run --cwd mcp-server build
bun run --cwd shared jest --runInBand
bun run --cwd mcp-server jest --runInBand
bun run --cwd mcp-server jest --runInBand --config jest.e2e.config.mjs --runTestsByPath tests/e2e/tools/manage-cr-sections.spec.ts
```
Scoped ESLint checks all task TypeScript paths with each owning package config;
`git diff --check` checks task paths only. No unrelated failure repair is allowed.
**Observe**: the exact stdio command above; expected every discovery selector works
through reads/mutations and ambiguity produces isError with zero written bytes.

**Done when**:
- [x] Required RED to GREEN evidence captured by mdt-verify
- [x] Full shared and MCP unit suites and builds pass
- [x] Real stdio acceptance and observable proof pass
- [x] Mutation intent, C1-C6 and test integrity pass
- [x] No duplicate parser, body cache or global rename remains
Independent completion review is the pipeline gate after this implementation task.


## Execution preflight clarification

Tests authored the two new executable files and diagnostic helper changes before
implementation handoff. Those exact dirty test digests are sealed inputs, not
new implementation mutations. Task 1's planned source/doc edits are verified
relative to that handoff baseline; the lifecycle report also accounts for the
Tests-stage create/modify actions. The retained initial baseline covers the full run.


## Task-owner re-plan: verification repairs

The first deterministic completion run proved index/files GREEN and blocked on
stdio. Apply the Tests-owned exact-name assertion correction and appropriate
matrix timeout, plus ESLint's mechanical formatting in the three new/extended
section test files. These are in Task 1's existing create/modify ownership.
Do not change requirements or runtime architecture to satisfy the old bug assertion.
Re-seal a plan at the repaired handoff: original runtime changes remain protected
as baseline content; retained original plan and immutable RED/GREEN results supply
TDD history, final plan binds all current source/test digests and executes all gates.
No extra implementation engine or task tracker is introduced. The source-message
compatibility repair used the single retry; remaining work is verification repair.


## Current verification reconciliation

Exact isolated post-repair checks pass: shared 95 suites/1279 tests, MCP 19 suites/
269 tests, stdio 21 tests. The first authoritative run contains passing shared
and file regressions and the stale stdio failures. A repair-run attempt stopped
before commands because another actor added MDT-179/poc.md and
poc-performance-results.json. Those paths are preserved and captured in the final
revalidation baseline. No changes are attributed to this ticket outside its scope.

Final deterministic revalidation uses a fresh snapshot of the now-complete input
set, binds the current source/test/artifact digests and reuses immutable original
pre-change observations for the same argv. No further source mutation is planned.
The original sealed mutation plan/run remain evidence of all intended source
modifications. Tests-stage files were already handoff inputs. Both records must
be supplied to independent review; final acceptance cannot erase earlier blocks.


## Post-Verify Fixes

### Task 2: Repair H1 empty-heading and sanitized-selector review blockers

**Canonical Task**: TASK-2
**Skills**: mdt:implement, mdt-tools
**Milestone**: M1 repair — PV-1 (C2) and PV-2 (BR-1.1/BR-1.2/C4/C6)
**Structure**: `mcp-server/src/utils/sanitizer.ts`
**Makes GREEN (Automated Tests)**: TEST-index, TEST-real-sections, TEST-stdio
**Makes GREEN (Behavior)**: discover_copy, TEST-stdio
**Scope**: existing H1 protection and selector metadata encoding through sanitizer.
**Boundary**: preserve all other HTML/link/prose sanitization and existing transports.
**Creates**: None (Tests authored regressions before handoff)
**Modifies**:
- `shared/services/MarkdownSectionService.ts`
- `mcp-server/src/services/SectionManagement/ContentProcessor.ts`
- `mcp-server/src/services/SectionManagement/SectionEditor.ts`
- `mcp-server/src/utils/sanitizer.ts`
- `docs/MCP_SERVER_GUIDE.md`
- `docs/CRs/MDT-114/tasks.md` (this task's verification checkboxes)
**Deletes**: None
**Must Not Touch**: all unrelated dirty paths; transports, cloud, manifests, locks,
frontend, source body/selector matching semantics outside the two findings.
**Exclude**: sanitizer disablement, new selector grammar, API/persistence changes.
**Anti-duplication**: keep identity in shared; reuse common sanitizer for both transports.
**Duplication Guard**: no transport-specific section resolver or Markdown parser.
**Re-plan Trigger**: an unsafe selector restoration or failed runtime-owner fit
returns to architecture; wrong expectations return to Tests. Two repair attempts max.
**Verify**: all exact Task 1 Verify commands plus changed-file TypeScript validation
and scoped ESLint including sanitizer.ts; new regressions require RED to GREEN.
**Observe**: the Task 1 stdio command now runs the enabled-sanitization matrix too;
all selectors decode and copy unchanged, while literal markup cannot execute.
**Done when**:
- [x] New empty-H1 and sanitizer regressions transition RED to GREEN
- [x] Full shared/MCP suites, stdio acceptance, builds, TypeScript and scoped lint pass
- [x] No sanitization is disabled and source mutation scope matches intent
- [x] No missing, skipped or weakened assertions

Architecture coverage delta: sanitizer.ts existing, assigned Task 2 (1/1, Gap 0).
All original 14 artifacts retain Task 1 ownership; Task 2 owns its eight exact
canonical artifact paths. The three modified test files are Tests-stage inputs.


Task 2 execution: new index cases were RED (3 failures), filesystem cases RED
(3 failures) and enabled stdio RED (JSON entity corruption). Empty-H1 tests passed
on the first repair; the first sanitizer attempt exposed Presenter's earlier
sanitizeText pass, so the single retry uses one helper in both sanitizeText and
sanitizeMarkdown. Focused shared (18) and filesystem (21) checks now pass; full
formal verification is required next. No assertion or security mode is disabled.


Task 2 Tests-owner correction: formal stdio decoded selector JSON successfully,
but its markup-title assertion expected an unescaped closing-tag slash. C4 requires
that slash to be escaped within the canonical title. Tests corrected the assertion
to `<b>Literal<\/b>`; the full mutation loop and all safety assertions remain.
This is an upstream expectation correction; the source repair used at most two
attempts. No third source change is needed. Revalidate all current inputs after
this test correction and unrelated MDT-179 document drift.


Post-review verification: shared 95 suites/1282 tests, MCP 19 suites/272 tests,
stdio 22 tests, TypeScript 13 changed files and scoped MCP lint pass. Both shared
and MCP builds passed in the repair evidence run. Initial semantic fail and repair
blocks remain archived. Final revalidation binds these completed task artifacts
and current source/test digests, then the independent reviewer must review again.


### Task 3: Close presentation framing and sanitizer collision gaps

**Canonical Task**: TASK-3
**Skills**: mdt:implement, mdt-tools
**Milestone**: M1 repair — PV-3/PV-4, without reopening repaired PV-1/PV-2 semantics
**Structure**: `mcp-server/src/services/SectionManagement/SectionPresenter.ts`
**Makes GREEN (Automated Tests)**: TEST-real-sections, TEST-stdio
**Makes GREEN (Behavior)**: discover_copy, TEST-stdio
**Scope**: serialize one safe selector per actual section and remove sanitizer tokens.
**Boundary**: preserve original title identity/source spans and normal sanitization.
**Creates**: None
**Modifies**:
- `mcp-server/src/services/SectionManagement/SectionPresenter.ts`
- `mcp-server/src/utils/sanitizer.ts`
- `docs/MCP_SERVER_GUIDE.md`
- `docs/CRs/MDT-114/tasks.md` (verification facts)
**Deletes**: None
**Must Not Touch**: all unrelated paths; shared parser/matching/edit semantics,
transports, persistence/cloud, manifests, frontend and previous assertions.
**Exclude**: silent missing-metadata fallback, sanitizer disablement, new selector grammar.
**Anti-duplication**: one common segment-encoding sanitizer helper, no synthetic tokens.
**Duplication Guard**: JSON framing is presentation; shared remains sole identity owner.
**Re-plan Trigger**: if segment encoding weakens safety, return to architecture;
if a test expectation conflicts with existing identity, return to Tests. Two attempts max.
**Verify**: the same full build/unit/stdio/TypeScript/scoped-lint command families;
new service and stdio regressions must transition RED to GREEN.
**Observe**: default/enabled stdio lists exactly one selector per indexed heading;
copy mutations preserve victim and every byte outside the selected subtree.
**Done when**:
- [x] New framing/collision regressions are GREEN after captured RED
- [x] All builds, full scoped suites, stdio, TypeScript and lint pass
- [x] No synthetic selector placeholder, altered identity or weakened assertion remains

Architecture coverage delta: no new file (15/15 exact canonical artifact paths owned,
Gap 0). Task 3's two runtime files and two Tests-authored test inputs already exist.


Task 3 pre-checks captured four real filesystem failures (two framing modes and
marker indices 999/0) and two real stdio framing failures. The source repair
flattens display labels, escapes Unicode JSON separators and uses segment-based
sanitization with no placeholder restoration. Full verification follows.


Task 3 deterministic verification passes all 12 commands, with original planned
source/doc mutations classified as intended. It records shared 1282 tests, MCP
276 tests, stdio 24 tests, focused filesystem 25 tests and TypeScript 13 files.
The initial syntax escape was corrected within the single retry; assertions remain
intact. Display framing applies after sanitization to cover entity-decoded separators.
Final lifecycle revalidation binds these reconciled artifacts before independent
review; no further source edits are planned.
