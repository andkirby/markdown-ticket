---
code: MDT-281
creationId: 62f0fcd9-8068-44e1-a3de-695a4496b741
status: Approved
dateCreated: 2026-11-15T00:58:52.225Z
type: Architecture
priority: Medium
level: epic
component: frontend
relatedTickets: MDT-233
---

# Establish frontend ownership and architecture guardrails

## 1. Description

### Requirements Scope

- preservation — make frontend data, lifecycle and dependency ownership explicit while preserving existing user behavior.
- Organize the completed Board cleanup and remaining frontend architecture work as separately verifiable children.

### Problem

- Large frontend composition surfaces mix acquisition, navigation, persistence and presentation responsibilities.
- MDT-279 proved a smaller Board ownership boundary and a dependency-cruiser policy, but permanent frontend enforcement is not installed.
- Combining every hotspot into one refactor would hide completion criteria and increase regression scope.

### Affected Areas

- frontend/src/: Board, TicketViewer, document navigation, project selector and project-route composition.
- scripts/, package tooling and .github/workflows/: frontend dependency validation.
- docs/architecture/: current ownership contracts.

### Scope

- Completed child: MDT-279, Board ownership and the bounded tooling experiment.
- First delivery: promote the tested frontend dependency policies into maintained tooling and CI.
- Subsequent children: TicketViewer source/session coordination; document-selection transitions; selector persistence precedence; route pin-action wiring.
- Reader behavior changes in MDT-248 and Settings redesign in MDT-278 keep their existing owners.
- Each child owns one concrete responsibility boundary; further overlay lifecycle changes require a separately scoped child.

### Delivery Map

| Child | Responsibility | Current delivery |
| --- | --- | --- |
| [MDT-279](MDT-279-frontend-architecture-guardrails.md) | Board ownership and dependency-cruiser experiment | Implemented |
| [MDT-282](MDT-282-frontend-dependency-ci.md) | Permanent frontend dependency policies and CI | Implemented; [evidence](MDT-282/result.md) |
| [MDT-283](MDT-283-reader-session-ownership.md) | TicketViewer source/session coordination | Implemented; [evidence](MDT-283/result.md); MDT-248 acceptance remains separate |
| [MDT-284](MDT-284-document-navigation-ownership.md) | Document selection/fallback transitions | Implemented; [evidence](MDT-284/result.md) |
| [MDT-285](MDT-285-selector-persistence-ownership.md) | Selector policy/persistence precedence | Proposed |
| [MDT-286](MDT-286-route-pin-ownership.md) | Project pin actions and their route wiring | Proposed |

- MDT-282 depends on completed MDT-279 evidence. The four structural follow-ups depend on the permanent guardrail child.
- The epic stays open while structural children remain incomplete. Its Approved status follows the existing usable-epic rule; child status records delivery progress.

## 2. Desired Outcome

### Success Conditions

- Every affected data or lifecycle concern has a named authoritative owner and a documented lifetime.
- Presentation-only interaction state remains local; controlled values are derived directly.
- Invalid frontend dependencies fail an executable local/CI check; permanent rules have one owner.
- A child completes through behavior/resource evidence and owner documentation, independently of unrelated hotspot work.

### Constraints

- Preserve authentication capabilities, SSE reconciliation, route-effect order, storage keys/precedence, DOM selectors and keyboard/navigation behavior.
- Reuse established hooks and pure modules; introduce no global store or controller framework without a demonstrated need.
- Preserve unrelated dirty work and coordinate reader changes with ongoing MDT-248 acceptance.
- Use file metrics to detect displaced complexity; do not turn line-count reduction into acceptance.

## 3. Open Questions

| Area | Resolution owner |
| --- | --- |
| Exact helper boundaries in remaining hotspots | Each child architecture preflight after inspecting live owners and preservation evidence |
| Future policy expansion beyond the validated frontend rules | Separate change with allowed/forbidden fixtures; no blanket utils classification |

## 4. Acceptance Criteria

- [x] EPIC-1: MDT-279 and the five bounded follow-ups are linked as children with explicit scope and status.
- [x] EPIC-2: The permanent frontend dependency gate rejects the tested invalid imports without replacing backend checks or duplicating route policies.
- [x] EPIC-3: TicketViewer source/session coordination has one documented owner, with stale-response/history preservation proof.
- [x] EPIC-4: Document selection has one transition owner covering direct navigation, deletion fallback and project changes.
- [ ] EPIC-5: Selector persistence preserves backend/browser precedence, debounce and access-mode behavior through named owners.
- [ ] EPIC-6: Route pin actions have one owner outside the composition shell without changing route-hook ordering or overlay lifetimes.

## 5. Verification

- Each child records baseline, mutation boundary, focused behavior/resource tests, relevant browser evidence, metrics and documentation impact.
- Epic closure requires child acceptance evidence; the aggregate checklist is not permission for a single combined refactor.
