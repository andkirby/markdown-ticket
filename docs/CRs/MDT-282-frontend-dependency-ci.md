---
code: MDT-282
creationId: e332fff1-54bb-4873-8f3b-a110c3483206
status: Implemented
dateCreated: 2026-11-15T01:00:15.298Z
type: Technical Debt
priority: Medium
phaseEpic: MDT-281
component: frontend
dependsOn: MDT-279
relatedTickets: MDT-279
implementationDate: 2026-11-15
implementationNotes: Permanent frontend dependency policy and CI installed; 74 full tests plus 2 focused nested-hook regressions pass, with Node blocked for the exact package command; 1417 frontend tests pass; existing decoder and Knip failures reproduce baseline.
---

# Enforce frontend dependency boundaries in CI

## 1. Description

### Requirements Scope

- preservation — install permanent frontend dependency enforcement without changing runtime behavior.
- [Execution plan](MDT-282/plan.md) and [acceptance evidence](MDT-282/result.md) record the delivered scope and existing repository-wide check failures.

### Problem

- MDT-279's tested dependency-cruiser configuration and fixtures remain ticket-local evidence.
- Existing route-hook ESLint restrictions cover direct import spellings, while transitive/barrel policies and frontend runtime-cycle checks have no permanent gate.
- The backend/package checker deliberately excludes frontend and should keep its existing scope.

### Affected Artifacts

- Root package.json and bun.lock: pin the validated dependency-cruiser version and expose local commands.
- .dependency-cruiser.cjs: single maintained frontend graph policy.
- scripts/check-frontend-boundaries.test.ts and colocated fixture data: portable rule and process-exit regression tests.
- eslint.config.ts and .github/workflows/boundary-validation.yml: consolidate duplicate route policies and execute the new gate.
- docs/architecture/frontend-routes-architecture.md and scripts/AGENTS.md: current ownership and command inventory.

### Scope

- Promote the validated route-direction, declared-pure-policy, unresolved-import and runtime-cycle rules.
- Preserve correct frontend aliases, type-only ownership, dynamic literal imports, package exports and generated-output exclusions.
- Remove only equivalent production route-hook restrictions after parity tests pass; retain the global relative-shared restriction.
- Keep backend checker, decoder validation, exception inventories and runtime application code unchanged.

## 2. Decision

### Chosen Approach

- Promote dependency-cruiser 18.7.2 using the existing Bun runtime, one configuration and executable fixture tests.

### Rationale

- The MDT-279 experiment passed 19 expectations and resolved the real frontend graph without unexplained gaps.
- Configuration supplies transitive reachability instead of growing another custom graph engine.
- Bun 1.3.14 has executed the validated CLI successfully against the real graph; fixture and failing-exit proof remain required before rollout.
- Pin the tested version; no additional analyzer or state/framework dependency.

## 3. Alternatives Considered

| Approach | Key difference | Decision |
| --- | --- | --- |
| Promote tested dependency-cruiser | One frontend policy owner plus maintained fixtures | ACCEPTED: measured coverage for aliases, barrels, type relationships and runtime cycles |
| Extend the backend checker | Add frontend scan/aliases and a new reachability policy capability | Rejected: duplicates the evaluated engine work and expands backend ownership |
| Retain ESLint only | Direct import-pattern restrictions | Rejected: does not supply validated transitive/cycle coverage |
| Keep both permanent route-policy definitions | Parallel route restrictions | Rejected: policy drift and duplicate maintenance |

## 4. Artifact Specifications

| Artifact | Responsibility |
| --- | --- |
| .dependency-cruiser.cjs | Concrete frontend policy declarations and analysis scope |
| scripts/check-frontend-boundaries.test.ts | Valid, invalid, alias-resolution and CLI-exit assertions against the real configuration |
| Colocated fixture data | Inputs/expected outcomes only; no copied enforcement implementation |
| package scripts and CI | Same frontend command and fixture suite; explicit domain/shared build prerequisites |
| Architecture owner | Current rule ownership, limitations and where policy changes belong |

## 5. Acceptance Criteria

- [x] AC-1: One maintained configuration enforces the validated frontend policies; no production frontend exception baseline is introduced.
- [x] AC-2: The original 19 fixture expectations and direct-import ESLint parity cases pass; invalid cases include actionable rule/source/target diagnostics.
- [x] AC-3: Invalid graphs cause the actual local command to exit nonzero, including unresolved imports; valid graphs exit zero.
- [x] AC-4: The real frontend scan resolves workspace/frontend aliases and package exports with no unexplained gaps or violations.
- [x] AC-5: CI and the root aggregate check invoke the frontend gate, using the existing Bun version and explicit build prerequisites.
- [x] AC-6: Equivalent route-hook ESLint restrictions are removed only after replacement proof; the global shared-import rule and all backend/decoder guards remain intact.
- [x] AC-7: Root/tooling types and lint, frontend regression tests, existing module/decoder suites, frozen install and documentation checks pass; pre-existing Knip findings are reported separately.
- [x] AC-8: Owner documentation describes the permanent policy; MDT-279's report remains historical evidence linked to this implementation.

## 6. Verification

- Execute baseline and final real graphs, fixture tests, actual failing-process probes and route-policy parity cases.
- Run the new CI command sequence locally, including domain/shared builds and a frozen install.
- Run root tooling/frontend lint and types, frontend tests, existing module and decoder checks.
- Preserve unrelated dirty work and compare the complete staged scope before each commit.

## 7. Deployment

- Repository tooling/CI only; no running server restart, production deployment or runtime state migration.
- GitHub workflow execution is not claimed until a separate authorized push triggers it.
