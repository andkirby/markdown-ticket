---
code: MDT-281
creationId: 62f0fcd9-8068-44e1-a3de-695a4496b741
status: Implemented
dateCreated: 2026-11-15T00:58:52.225Z
type: Architecture
priority: Medium
level: epic
component: frontend
relatedTickets: MDT-233
implementationDate: 2026-11-16
implementationNotes: Architecture outcomes delivered through MDT-279 and MDT-282 through MDT-285. MDT-286 remains superseded by MDT-285. Completion evidence in docs/CRs/MDT-285/result.md.
---

# Establish frontend ownership and architecture guardrails

## 1. Description

### Requirements Scope

- preservation — make frontend data, lifecycle and dependency ownership explicit while preserving existing user behavior.
- Organize the completed Board cleanup and remaining frontend architecture work as separately verifiable children.

### Problem

- Large frontend composition surfaces mix acquisition, navigation, persistence and presentation responsibilities.
- MDT-279 proved a smaller Board ownership boundary and a dependency-cruiser policy; MDT-282 installed permanent frontend enforcement.
- The original follow-ups were split at individual extraction boundaries, repeating tracking and verification overhead. Remaining work needs a coherent subsystem outcome with several focused implementation steps.

### Affected Areas

- frontend/src/: Board, TicketViewer, document navigation, project selector and project-route composition.
- scripts/, package tooling and .github/workflows/: frontend dependency validation.
- docs/architecture/: current ownership contracts.

### Scope

- Completed child: MDT-279, Board ownership and the bounded tooling experiment.
- First delivery: promote the tested frontend dependency policies into maintained tooling and CI.
- Completed structural children: TicketViewer source/session coordination and document-selection transitions.
- Final delivery: MDT-285 covers selector policy/persistence lifecycle, pin actions and directly affected project-navigation wiring. MDT-286 is superseded and its scope is absorbed into that ticket.
- Reader behavior changes in MDT-248 and Settings redesign in MDT-278 keep their existing owners.
- A delivery ticket may improve several related responsibility boundaries. Broader overlay lifecycle work remains outside the remaining ticket.

### Delivery Map

| Child | Responsibility | Current delivery |
| --- | --- | --- |
| [MDT-279](MDT-279-frontend-architecture-guardrails.md) | Board ownership and dependency-cruiser experiment | Implemented |
| [MDT-282](MDT-282-frontend-dependency-ci.md) | Permanent frontend dependency policies and CI | Implemented; [evidence](MDT-282/result.md) |
| [MDT-283](MDT-283-reader-session-ownership.md) | TicketViewer source/session coordination | Implemented; [evidence](MDT-283/result.md); MDT-248 acceptance remains separate |
| [MDT-284](MDT-284-document-navigation-ownership.md) | Document selection/fallback transitions | Implemented; [evidence](MDT-284/result.md) |
| [MDT-285](MDT-285-project-navigation-preferences-ownership.md) | Project navigation and preferences: policy, persistence lifecycle, pin actions and affected wiring | Implemented; [evidence](MDT-285/result.md) |
| [MDT-286](MDT-286-route-pin-ownership.md) | Original pin-action proposal | Superseded by MDT-285; Rejected as a separate proposal, no implementation claim |

- MDT-282 depends on completed MDT-279 evidence. MDT-285 retains its dependency on the implemented permanent guardrail child.
- MDT-285 satisfies both final architectural outcomes with executed preservation evidence, completing this epic. MDT-286 remains superseded rather than claiming independent implementation. Previously completed children, acceptance evidence and commits remain unchanged.

### Delivery granularity

- A ticket owns a meaningful subsystem outcome and may contain several related changes; there is no minimum file/line count or one-hook-per-ticket rule.
- Individual extractions, simplifications and directly relevant regression fixes are tasks and reviewable commits within that ticket. Keep distinct state/persistence authorities even when their work is delivered together.
- Use one shared baseline, one final verification and one plan/result owner per ticket; run focused checks between steps. Repeat broader checks when a subsequent change, failure or unresolved risk warrants it.
- Split work into another ticket when it has an independent delivery goal, different prerequisites or materially different risk. Do not expand into unrelated cleanup to reach an arbitrary size.
- The ticket completes when the combined maintenance problem and acceptance criteria are satisfied, rather than when a chosen helper has been extracted.

## 2. Desired Outcome

### Success Conditions

- Every affected data or lifecycle concern has a named authoritative owner and a documented lifetime.
- Presentation-only interaction state remains local; controlled values are derived directly.
- Invalid frontend dependencies fail an executable local/CI check; permanent rules have one owner.
- A child completes its full subsystem scope through behavior/resource evidence and owner documentation, with several focused implementation steps where useful.

### Constraints

- Preserve authentication capabilities, SSE reconciliation, route-effect order, storage keys/precedence, DOM selectors and keyboard/navigation behavior.
- Reuse established hooks and pure modules; introduce no global store or controller framework without a demonstrated need.
- Preserve unrelated dirty work and coordinate reader changes with ongoing MDT-248 acceptance.
- Use file metrics to detect displaced complexity; do not turn line-count reduction into acceptance.

## 3. Open Questions

| Area | Resolution owner |
| --- | --- |
| Exact helper boundaries and affected interfaces in project-navigation work | Resolved in MDT-285; see its plan/result and reconciled owner documents |
| Future policy expansion beyond the validated frontend rules | Separate change with allowed/forbidden fixtures; no blanket utils classification |

## 4. Acceptance Criteria

- [x] EPIC-1: MDT-279 and the five bounded follow-ups are linked as children with explicit scope and status.
- [x] EPIC-2: The permanent frontend dependency gate rejects the tested invalid imports without replacing backend checks or duplicating route policies.
- [x] EPIC-3: TicketViewer source/session coordination has one documented owner, with stale-response/history preservation proof.
- [x] EPIC-4: Document selection has one transition owner covering direct navigation, deletion fallback and project changes.
- [x] EPIC-5: Selector persistence preserves backend/browser precedence, debounce and access-mode behavior through named owners (delivered within MDT-285).
- [x] EPIC-6: Route pin actions have one owner outside the composition shell without changing route-hook ordering or overlay lifetimes (delivered within MDT-285).

## 5. Verification

- Completed child evidence remains historical and unchanged. MDT-285 records one shared baseline/mutation boundary, focused step checks, relevant browser evidence, combined metrics and documentation impact.
- Epic closure requires MDT-285 evidence for both remaining outcomes. No independent delivery or implementation evidence is required from the superseded MDT-286 proposal.
