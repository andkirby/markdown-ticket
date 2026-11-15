---
code: MDT-284
creationId: c3fcbd94-3db8-4f51-910f-fcd1d653ebd1
status: In Progress
dateCreated: 2026-11-15T01:01:30.190Z
type: Technical Debt
priority: Medium
phaseEpic: MDT-281
component: frontend
dependsOn: MDT-282
relatedTickets: MDT-162
---

# Centralize document selection and fallback transitions

## 1. Description

### Requirements Scope

- preservation — improve one frontend responsibility boundary without changing user-visible behavior.

### Problem

- Selected-file state, URL/history decisions, project changes and realtime deletion fallback are coordinated alongside document rendering and settings interactions.
- Target: frontend/src/components/DocumentsView/DocumentsLayout.tsx.
- This is a bounded child of MDT-281; it does not authorize refactoring the other hotspots.

### Scope

- Direct URL selection, explicit file activation, project changes and deletion/unavailable-file fallback. Reuse the document tree and existing filename-tab model.
- Excluded: File discovery/cache rewrites, favorites persistence refactors, navigation visual redesign, filesystem permissions or reader route behavior changes.

## 2. Decision

### Chosen Approach

- One document-selection transition owner; the existing document tree remains the authoritative file inventory.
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
| frontend/src/components/DocumentsView/DocumentsLayout.tsx | Compose the named responsibility through a clear boundary |
| Colocated helper/test files chosen during preflight | Only consumed, cohesive modules; no duplicate authoritative state |
| Relevant architecture owner | Verified ownership and lifecycle claims after implementation |

## 5. Acceptance Criteria

- [ ] AC-1: Record current callers, authoritative state, transitions/effect ordering, preservation baseline and exact mutation paths before production edits.
- [ ] AC-2: Establish the named responsibility owner without introducing a second snapshot authority or a general controller framework.
- [ ] AC-3: Deep links and browser navigation, repeated activation, invalid/missing paths, tree updates, deletion fallback and read-only behavior. Favorites writes, recent-document storage and sorting retain their existing formats and owners.
- [ ] AC-4: Focused behavior/resource tests and relevant browser journeys pass before/after; no existing assertion is weakened to accept the refactor.
- [ ] AC-5: New/extracted production modules stay outside the existing red metric thresholds; report every changed file and explain retained existing debt.
- [ ] AC-6: Permanent frontend dependency checks, relevant types/lint/builds and owner-document validation pass.

### Testing

- Direct link, repeated file activation and browser Back select the expected file.
- Realtime deletion and invalid paths choose the characterized fallback once.
- Project switch with pending navigation/tree updates cannot restore the departed project's selection.

## 6. Verification

- Record exact baseline/final commands, pass/fail counts, unverified lanes and any pre-existing failure.
- Run the frontend dependency gate introduced by MDT-282 before accepting structural changes.
- Coordinate with related active work before moving shared code; keep preservation changes separate from feature/UAT corrections.

## 7. Deployment

- Frontend refactor only; no deployment or server restart is included.