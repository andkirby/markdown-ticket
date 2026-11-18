---
code: MDT-288
creationId: 62c0a107-cd85-432c-a23c-8a25c370cdf7
status: Implemented
dateCreated: 2026-11-16T21:31:04.071Z
type: Technical Debt
priority: Medium
component: frontend
dependsOn: MDT-282
relatedTickets: MDT-162,MDT-179,MDT-284
implementationDate: 2026-11-18
implementationNotes: Implemented document projections, favorite/configuration commands and project-qualified picker lifetimes. Independent source review ACCEPT; result docs/CRs/MDT-288/result.md. Integrated frontend 1586/0; 27 Documents journeys pass; combined browser retains only two MDT-248 failures.
---

# Clarify document workspace commands and tree operations

## 1. Description

### Requirements Scope

- preservation — improve document-workspace commands, derived tree operations and configuration lifetimes as one delivery.

### Problem

- `frontend/src/components/DocumentsView/DocumentsLayout.tsx` still combines recursive filtering/sorting/lookup with favorite mutations, preferences, path configuration and rendering.
- `FileTree.tsx` repeats ancestor/path walks while owning expansion/locate/scroll interactions; `PathSelector.tsx` combines filesystem/config loading, editable paths and save projection.
- Changes to workspace behavior cross several responsibilities despite established discovery and selection owners.

### Scope

- Consolidate pure derived tree operations over the existing inventory; give favorite/configuration commands and picker load/save lifecycle clear owners.
- Simplify the affected composition and callback delivery with shared preservation tests.
- Retain `useDocumentTree` / DocumentTreeReader as discovery authority and `useDocumentSelection` as selection/URL/realtime authority.
- Excluded: discovery/cache or backend eligibility rewrites, favorites/storage format changes, routing/filename grouping changes, permission changes, visual redesign or a generic tree framework.

## 2. Decision

### Chosen Approach

- One document-workspace delivery containing several focused commits: derived tree operations, command/lifecycle cleanup, integration and verification.
- Reuse existing inventory, models, persistence helpers and endpoint contracts; do not create a second tree snapshot or selection owner.
- Select exact helper interfaces after characterizing current failures, loading/empty states and tree interaction ordering.

## 3. Alternatives Considered

| Approach | Difference | Decision |
| --- | --- | --- |
| Workspace responsibility cleanup with shared evidence | Covers derived operations, commands, picker and composition together | ACCEPTED as the investigation/delivery direction |
| One ticket per helper | Repeats overhead without completing the workspace boundary | Rejected |
| Unified global tree/controller/cache | Adds new state authority and lifecycle coupling | Rejected |

## 4. Artifact Specifications

| Artifact | Expected outcome |
| --- | --- |
| `frontend/src/components/DocumentsView/DocumentsLayout.tsx` | Compose existing owners with cohesive workspace commands and derived tree data |
| `frontend/src/components/DocumentsView/FileTree.tsx` | Reuse pure traversal/ancestry operations while retaining expansion, keyboard/locate and scroll behavior |
| `frontend/src/components/DocumentsView/PathSelector.tsx` | Explicit filesystem/config acquisition, editable draft and save projection lifetimes |
| Existing discovery, selection, filename-tab and persistence modules | Retain authority and public contracts |
| Colocated tests and current navigation/path-selector owner docs | Shared baseline/final evidence with exact code/documentation paths |

## 5. Acceptance Criteria

- [x] AC-1: Record callers, authorities, interaction/effect ordering, exact mutation paths and shared baseline before production edits.
- [x] AC-2: Pure lookup/filter/sort/ancestry rules have consumed owners without mutating or duplicating the authoritative inventory.
- [x] AC-3: Favorites and path configuration retain payloads, optimistic/error behavior, recent/sort/collapse formats and project/access qualification.
- [x] AC-4: Selected-file reveal, filter recovery, expansion/collapse, locate, copy-path and scrolling retain their current behavior and DOM/selectors.
- [x] AC-5: Picker initial/failed loads, draft/save/cancel/retry and departed project/unmount completions are characterized; loading/empty/error/read-only states retain their contracts.
- [x] AC-6: Existing selection/discovery/filename models remain authoritative; relevant unit and Documents browser journeys pass before/after without weakening assertions.
- [x] AC-7: Review all changed/new files together; report combined metrics and retained debt; new production modules remain outside RED; types/lint/build/dependency and owner-document checks pass.

## 6. Verification

- Select existing Documents tree/selection/favorite/picker tests and browser journeys during preflight; add missing transition/resource cases before moving code.
- Use one shared frontend/browser baseline and final result, with focused checks per step.
- Run frontend dependency scan/fixtures, types, lint and affected builds; compare every changed/extracted file plus the red inventory.
- Reconcile MDT-162/179 navigation/discovery ownership and the canonical Documents navigation/path-selector surface contracts against the final code.
- Do not reopen completed MDT-284 or absorb unrelated reader/Settings UAT; keep any demonstrated correction distinguishable from structural preservation.

## 7. Deployment

- Frontend refactor only; no deployment or live server restart.