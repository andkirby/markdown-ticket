---
code: MDT-283
creationId: f1fff66e-5bbb-43c1-9d56-0877121b30ac
status: Proposed
dateCreated: 2026-11-15T01:01:27.908Z
type: Technical Debt
priority: Medium
phaseEpic: MDT-281
component: frontend
dependsOn: MDT-282
relatedTickets: MDT-248
---

# Separate reader source and session coordination

## 1. Description

### Requirements Scope

- preservation — improve one frontend responsibility boundary without changing user-visible behavior.

### Problem

- TicketViewer coordinates ticket/repository source identity, viewer-open state, reference sessions and pane composition in the same component.
- Target: frontend/src/components/TicketViewer/index.tsx.
- This is a bounded child of MDT-281; it does not authorize refactoring the other hotspots.

### Scope

- Source changes, close/reopen, project changes and main/reference identity transitions. Preserve the existing rendering hierarchy and component contracts; helper names are selected during architecture preflight.
- Excluded: Reader features, navigation redesign, Settings/pin-editor behavior changes, pane layout rewrites, a replacement document cache or a new global reader store.

## 2. Decision

### Chosen Approach

- One source/session coordination boundary, consuming existing content, main-history, side-pane and realtime hooks.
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
| frontend/src/components/TicketViewer/index.tsx | Compose the named responsibility through a clear boundary |
| Colocated helper/test files chosen during preflight | Only consumed, cohesive modules; no duplicate authoritative state |
| Relevant architecture owner | Verified ownership and lifecycle claims after implementation |

## 5. Acceptance Criteria

- [ ] AC-1: Record current callers, authoritative state, transitions/effect ordering, preservation baseline and exact mutation paths before production edits.
- [ ] AC-2: Establish the named responsibility owner without introducing a second snapshot authority or a general controller framework.
- [ ] AC-3: Main history lasts for the current viewer-open; reference sessions remain project-scoped; stale responses cannot replace a new source; repository hand-off, promotion/Back, side-pane delivery, scroll transfer and keyboard behavior preserve the accepted MDT-248 contract.
- [ ] AC-4: Focused behavior/resource tests and relevant browser journeys pass before/after; no existing assertion is weakened to accept the refactor.
- [ ] AC-5: New/extracted production modules stay outside the existing red metric thresholds; report every changed file and explain retained existing debt.
- [ ] AC-6: Permanent frontend dependency checks, relevant types/lint/builds and owner-document validation pass.

### Testing

- Rapid ticket/document/project changes with delayed responses and unmount.
- Close/reopen and main/reference promotion/Back preserve their distinct lifetimes.
- Existing reader browser journeys and both-pane delivery remain green.

## 6. Verification

- Record exact baseline/final commands, pass/fail counts, unverified lanes and any pre-existing failure.
- Run the frontend dependency gate introduced by MDT-282 before accepting structural changes.
- Coordinate with related active work before moving shared code; keep preservation changes separate from feature/UAT corrections.

## 7. Deployment

- Frontend refactor only; no deployment or server restart is included.