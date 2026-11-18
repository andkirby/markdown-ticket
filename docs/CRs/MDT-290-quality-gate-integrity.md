---
code: MDT-290
creationId: 633c7db8-f09c-4380-8dce-01230eb2c697
status: Proposed
dateCreated: 2026-11-18T09:22:00.790Z
type: Technical Debt
priority: Medium
component: tooling
relatedTickets: MDT-258,MDT-260,MDT-266,MDT-278
---

# Restore quality-gate integrity without weakening contracts

## 1. Description

### Requirements Scope

- preservation — retain runtime, API, validation and authorization contracts while repairing diagnostic/specification drift.

### Target Outcome

- Boundary checking, unused-code checking and full OpenAPI validation become trustworthy green gates again.
- Each gate continues to reject a deliberately introduced violation; accepted baselines and ignores remain evidence-backed.

### Problem

- Integrated verification at `ceca1786` reports 28 boundary-manifest errors after the canonical request-wrapper identity correction; the baseline and candidate error sets match.
- Diagnostic completeness for untyped canonical `trackRequest` callbacks must be proved before manifest cleanup; the architecture investigation reports raw request reads can currently be missed in this form.
- `bun run knip` reports existing `validETag` and `CRFileContent` findings.
- Full OpenAPI validation rejects existing 500-response shapes for GET `/api/config/selectors` and PATCH `/api/config`; the additive accent operation validates.
- MDT-260 and MDT-266 remain completed historical deliveries; this is a new bounded follow-up.

### Scope

- Investigate scanner/delegate identities and classify stale exceptions separately from genuine boundary gaps.
- Resolve the two Knip findings against actual consumers and published contracts.
- Reconcile the two invalid response descriptions with actual runtime behavior and canonical OpenAPI generation sources.
- Exclude API error-format redesign owned by MDT-111, auth/lifecycle changes, dependency upgrades, broad baseline burn-down and unrelated frontend refactoring.

## 2. Decision

### Preparation Direction

- Use one coherent gate-integrity delivery after source-backed investigation.
- Keep one canonical scanner, exception inventory and API documentation source.
- Require an architecture proposal before production edits; describe each necessary correction and its proof.

### Architecture Deliverable

- Write `architecture-proposal.md` in this ticket directory: current owners/call flows, exact failure inventory, relevant design patterns, alternatives and costs, target ownership, proposed exact mutation paths, verification and unresolved decisions.
- Explain the desired result for maintainers and CI, not just file extractions.
- Treat proposals as target design; reconcile permanent owners only after implementation is verified.
- Preparation is complete in [the reviewed architecture proposal](MDT-290/architecture-proposal.md). Production implementation remains unapproved; export compatibility and exact pin admission ordering remain explicit prerequisites.

## 3. Alternatives Considered

| Direction | Difference | Disposition |
| --- | --- | --- |
| Source-backed reconciliation with regression fixtures | Repairs diagnostics while preserving detection and contracts | Investigation direction |
| Regenerate manifests or expand ignores | Can conceal live violations | Excluded |
| Rewrite the checker or standardize every API error | Expands runtime/contract scope | Separate work if evidence requires it |

## 4. Artifact Specifications

| Candidate area | Concern |
| --- | --- |
| `scripts/check-boundary-validation.ts`, its tests and `scripts/boundary-validation-legacy.json` | Exact identities, real violations and regression detection |
| `.knip.json`, `shared/services/release-discovery/provider.ts`, `mcp-server/src/services/SectionManagement/SectionRepository.ts` | Actual consumers and export ownership |
| `server/openapi.yaml`, `server/scripts/generate-openapi.ts`, config route JSDoc/tests | Response schema source and generated contract parity |
| `server/docs/ARCHITECTURE.md`, MDT-258/260 owners | Enforcement contracts and historical baseline intent |

- These are investigation targets, not permission to modify every listed file.
- Record exact production, test and owner-document mutation intent after investigation.

## 5. Acceptance Criteria

- [x] PREP-1: Proposal maps all 28 boundary errors, both Knip findings and both OpenAPI failures to source owners and classifies their causes.
- [x] PREP-2: Proposal compares the smallest corrections with established local patterns and explains the final target outcome, costs and exclusions.
- [x] PREP-3: Proposed runtime/public-contract changes or ambiguous ownership are explicit decisions, not hidden preservation work.
- [ ] AC-1: Boundary checker and fixtures pass; typed and untyped canonical wrapped callbacks, imported aliases, shadowed/noncanonical wrappers, new raw request reads, moved identities and unregistered decoder/delegate paths retain explicit detection/classification coverage.
- [ ] AC-2: Knip passes without new broad ignores, deletion of live implementations or removal of supported public exports; any internal export visibility change has an explicit contract decision and consuming-package checks.
- [ ] AC-3: Full OpenAPI validation and focused config API/response tests pass; the two operations use valid Response Objects compatible with actual error-only 500 bodies, and canonical source/generated parity is checked without silently adopting unrelated drift.
- [ ] AC-4: Baseline/ignore inventory changes have per-site evidence; relevant builds, types, lint and owner-document checks pass.

## 6. Verification

- Preparation: inspect source and recent recorded evidence; execute bounded read-only reproductions and preserve failures.
- Implementation: `bun run check:boundaries`, `bun run test:boundaries`, `bun run knip`, `bun run --cwd server openapi:validate`, relevant config API suites and affected package checks.
- Sequence implementation after the current MDT-248 fix; architecture investigation may proceed independently.
- User currently authorizes ticket preparation and architecture investigation only for this ticket.

## 7. Deployment

- No deployment, live runtime restart or dependency installation is part of preparation.
