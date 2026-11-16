---
code: MDT-286
creationId: f61b2365-9386-4997-9945-d9f8e20576e7
status: Rejected
dateCreated: 2026-11-15T01:01:33.641Z
type: Technical Debt
priority: Medium
phaseEpic: MDT-281
component: frontend
dependsOn: MDT-282
relatedTickets: MDT-246,MDT-248,MDT-285
---

# Separate project pin actions from route composition

## Disposition — superseded on 2026-11-16

The remaining work is consolidated into [MDT-285: project navigation and preference ownership](MDT-285-project-navigation-preferences-ownership.md), including pin metadata, activation and directly affected route wiring. Execute and verify it there as implementation steps, with shared baseline/final evidence.

This record is retained for history and removed from the independent delivery queue. `Rejected` records administrative closure of the separate proposal; it does not mean the pin work was implemented or abandoned. The original proposal below is historical input; current scope and acceptance belong to MDT-285.

## 1. Description

### Requirements Scope

- preservation — improve one frontend responsibility boundary without changing user-visible behavior.

### Problem

- Pin metadata resolution and open/navigation decisions add feature responsibility to the project route shell and widen callback wiring.
- Target: frontend/src/components/routes/ProjectRouteHandler.tsx and ProjectOverlays.tsx.
- This is a bounded child of MDT-281; it does not authorize refactoring the other hotspots.

### Scope

- Pin metadata resolution, pin activation/navigation and only the callback/prop wiring required for those actions. Review the relevant overlay interface without moving unrelated modal lifetimes.
- Excluded: Broad overlay lifecycle extraction, modal redesign, reader history changes, new global routing state, view-preference writers or another project manager.

## 2. Decision

### Chosen Approach

- One pin-action owner outside the route composition shell, with explicit capabilities consumed by the shell and props-only delivery surfaces.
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
| frontend/src/components/routes/ProjectRouteHandler.tsx and ProjectOverlays.tsx | Compose the named responsibility through a clear boundary |
| Colocated helper/test files chosen during preflight | Only consumed, cohesive modules; no duplicate authoritative state |
| Relevant architecture owner | Verified ownership and lifecycle claims after implementation |

## 5. Acceptance Criteria

- [ ] AC-1: Record current callers, authoritative state, transitions/effect ordering, preservation baseline and exact mutation paths before production edits.
- [ ] AC-2: Establish the named responsibility owner without introducing a second snapshot authority or a general controller framework.
- [ ] AC-3: Cross-project pin opens, missing/deleted ticket handling, active-ticket/document targets, pin persistence and selected-project authority. Preserve the established four route-hook call/effect order and Settings visibility ownership.
- [ ] AC-4: Focused behavior/resource tests and relevant browser journeys pass before/after; no existing assertion is weakened to accept the refactor.
- [ ] AC-5: New/extracted production modules stay outside the existing red metric thresholds; report every changed file and explain retained existing debt.
- [ ] AC-6: Permanent frontend dependency checks, relevant types/lint/builds and owner-document validation pass.

### Testing

- Same-project and cross-project pin activation navigate to the characterized target once.
- Missing/deleted targets and delayed metadata results do not select stale tickets.
- Route effect-order, overlay props-only and pin/browser regression checks remain green.

## 6. Verification

- Record exact baseline/final commands, pass/fail counts, unverified lanes and any pre-existing failure.
- Run the frontend dependency gate introduced by MDT-282 before accepting structural changes.
- Coordinate with related active work before moving shared code; keep preservation changes separate from feature/UAT corrections.

## 7. Deployment

- Frontend refactor only; no deployment or server restart is included.
