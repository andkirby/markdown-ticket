---
code: MDT-285
creationId: 257c67c1-6416-4abc-8be3-f66b330499e2
status: Proposed
dateCreated: 2026-11-15T01:01:31.934Z
type: Technical Debt
priority: Medium
phaseEpic: MDT-281
component: frontend
dependsOn: MDT-282
relatedTickets: MDT-129
---

# Separate selector policy from persistence effects

## 1. Description

### Requirements Scope

- preservation — improve one frontend responsibility boundary without changing user-visible behavior.

### Problem

- Preference validation/migration and backend/browser precedence are interleaved with owner-only acquisition, debounced writes and synchronization effects.
- Target: frontend/src/components/ProjectSelector/useSelectorData.ts.
- This is a bounded child of MDT-281; it does not authorize refactoring the other hotspots.

### Scope

- Extract and characterize preference validation/merge/migration decisions; keep persistence orchestration cohesive without creating another writable preference snapshot.
- Excluded: New preference keys, schema/storage format changes, selector visual redesign, auth policy changes or a general application persistence framework.

## 2. Decision

### Chosen Approach

- Explicit pure preference policy and one owner for selector acquisition/write/sync lifecycle, reusing the existing selector data contract.
- Inspect current owners and add missing preservation evidence before selecting concrete helper interfaces or moving code.

### Rationale

- A named owner reduces competing transitions and makes lifecycle behavior directly testable.
- Existing hooks/models remain the starting point; metrics alone do not justify extraction.
- Concrete architecture decisions are deferred until the live baseline is characterized.

## 3. Alternatives Considered

| Approach | Difference | Decision |
| --- | --- | --- |
| One bounded responsibility split | Reuse established owners and test transitions | ACCEPTED: targets the diagnosed maintenance boundary |
| Extract the whole component into a controller hook | Moves all responsibilities together | Rejected: relocates complexity without clarifying ownership |
| Rewrite the surface or add a global store | Enlarges behavior and migration scope | Rejected: unnecessary for the preservation outcome |

## 4. Artifact Specifications

| Artifact | Required result |
| --- | --- |
| frontend/src/components/ProjectSelector/useSelectorData.ts | Compose the named responsibility through a clear boundary |
| Colocated helper/test files chosen during preflight | Only consumed, cohesive modules; no duplicate authoritative state |
| Relevant architecture owner | Verified ownership and lifecycle claims after implementation |

## 5. Acceptance Criteria

- [ ] AC-1: Record current callers, authoritative state, transitions/effect ordering, preservation baseline and exact mutation paths before production edits.
- [ ] AC-2: Establish the named responsibility owner without introducing a second snapshot authority or a general controller framework.
- [ ] AC-3: Backend preferences are merged with browser-only overrides in the established order. Debounce, reload, custom synchronization events, silent transport fallback and loadOwnerState=false keep their current behavior.
- [ ] AC-4: Focused behavior/resource tests and relevant browser journeys pass before/after; no existing assertion is weakened to accept the refactor.
- [ ] AC-5: New/extracted production modules stay outside the existing red metric thresholds; report every changed file and explain retained existing debt.
- [ ] AC-6: Permanent frontend dependency checks, relevant types/lint/builds and owner-document validation pass.

### Testing

- Initial load and successful/failed preference resync preserve backend/browser precedence.
- Malformed/legacy data preserves documented sanitization and fallback.
- Rapid writes, reload, unmount and owner/read-only transitions preserve debounce and endpoint access.

## 6. Verification

- Record exact baseline/final commands, pass/fail counts, unverified lanes and any pre-existing failure.
- Run the frontend dependency gate introduced by MDT-282 before accepting structural changes.
- Coordinate with related active work before moving shared code; keep preservation changes separate from feature/UAT corrections.

## 7. Deployment

- Frontend refactor only; no deployment or server restart is included.