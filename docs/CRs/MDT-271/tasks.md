# MDT-271 execution

### Task 1: Implement shared discovery core

**Skills**: mdt:implement, zod-validation-utilities
**Canonical Task**: TASK-1
**Makes GREEN**: TEST-core
**Structure**: domain contracts and shared release-discovery policy/provider/store/service.
**Mutation Intent**: create the five architecture-owned source modules; modify domain-contracts public entrypoint. Freeze the core test first. No configuration, runtime or HTTP integration in this task.
**Verify**: `bun test shared/tests/services/release-discovery`
**Observe**: request counts, persisted deadlines and stop settlement in core acceptance.
**Done when**: core, cross-process crash/recovery, streamed timeout and focused TypeScript checks pass.

### Task 2: Integrate owner controls and runtime

**Skills**: mdt:implement, zod-validation-utilities
**Canonical Task**: TASK-2
**Makes GREEN**: TEST-api, TEST-browser, opt_in, stable_comparison, request_budget, cache_revalidation, honest_failures, owner_controls, stop_settlement, offline_tickets
**Structure**: existing global config/application service, system module, runtime composition and auth policy.
**Mutation Intent**: register default-off updates.enabled; add thin settings/check/snapshot controls; bind backend lifecycle. Add isolated API acceptance before source changes.
**Verify**: focused server API Jest, shared/domain builds and lint.
**Observe**: owner-only controls and ordinary ticket access during upstream failure.
**Done when**: all twelve ACs have executed evidence and independent final review; only then update ticket checkboxes and owner documentation.

## Evidence

Initial RED, boundary RED (JSON null/timer race), HTTP auth/filesystem RED and cross-backend authoritative-state RED are retained under `.git/mdt/evidence/MDT-271/`. Source assertions were preserved; explicit refinements added regression coverage and lint-only formatting. Final deterministic plan/run and independent review are linked in verification.md.

## Completion

- [x] Task 1: shared contracts/provider/store/policy/service, process crash/recovery and streamed timeout acceptance.
- [x] Task 2: owner REST/config controls, common runtime, offline ticket read/edit and browser acceptance, documentation and independent review.

All 12 ticket ACs and eight canonical requirements passed independent review. Final acceptance: scheduled-plan.json / scheduled-run.json under `.git/mdt/evidence/MDT-271/`; closure-plan.json preserves the accepted implementation/test fingerprints while updating completion records.
