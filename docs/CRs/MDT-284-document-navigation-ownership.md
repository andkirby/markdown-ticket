---
code: MDT-284
creationId: c3fcbd94-3db8-4f51-910f-fcd1d653ebd1
status: Implemented
dateCreated: 2026-11-15T01:01:30.190Z
type: Technical Debt
priority: Medium
phaseEpic: MDT-281
component: frontend
dependsOn: MDT-282
relatedTickets: MDT-162
implementationDate: 2026-11-16
implementationNotes: Selection transitions centralized; stale deletion guards committed separately; 1446 frontend tests, 26 document browser cases, types/build and dependency gates pass. Evidence in docs/CRs/MDT-284/result.md.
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
- `useDocumentSelection` owns URL initialization, activation and realtime/deletion transitions. It consumes tree refresh and host callbacks; `documentSelectionPath` retains the existing lexical checks.
- First correct the characterized delayed-deletion races in a separate commit; extract only after establishing that corrected preservation baseline. See [plan](MDT-284/plan.md) and [evidence](MDT-284/result.md).

### Rationale

- A named owner reduces competing transitions and makes lifecycle behavior directly testable.
- Existing hooks/models remain the starting point; metrics alone do not justify extraction.
- Characterization confirms that project, route, selected path and mounted lifetime must qualify pending deletion results, including A → B → A.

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
| frontend/src/components/DocumentsView/useDocumentSelection.ts | One consumed selection/URL/realtime owner; existing discovery and preference owners remain authoritative |
| frontend/src/components/DocumentsView/documentSelectionPath.ts | Existing decoding, warnings, rejection and slash normalization |
| frontend/src/components/DocumentsView/DocumentsLayout.selection.test.tsx | Real-host characterization and stale-completion regression coverage |
| docs/CRs/MDT-162/architecture.md and Documents navigation/update surface specs | Verified ownership and lifecycle claims after implementation |

## 5. Acceptance Criteria

- [x] AC-1: Record current callers, authoritative state, transitions/effect ordering, preservation baseline and exact mutation paths before production edits.
- [x] AC-2: Establish the named responsibility owner without introducing a second snapshot authority or a general controller framework.
- [x] AC-3: Deep links and browser navigation, repeated activation, invalid/missing paths, tree updates, deletion fallback and read-only behavior. Favorites writes, recent-document storage and sorting retain their existing formats and owners.
- [x] AC-4: Focused behavior/resource tests and relevant browser journeys pass before/after; no existing assertion is weakened to accept the refactor.
- [x] AC-5: New/extracted production modules stay outside the existing red metric thresholds; report every changed file and explain retained existing debt.
- [x] AC-6: Permanent frontend dependency checks, relevant types/lint/builds and owner-document validation pass.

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
