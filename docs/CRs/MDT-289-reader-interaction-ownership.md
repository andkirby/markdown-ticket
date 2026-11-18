---
code: MDT-289
creationId: 694ec601-a21d-4771-ae23-e8ace2418392
status: Implemented
dateCreated: 2026-11-16T21:32:00.982Z
type: Technical Debt
priority: Medium
component: frontend
dependsOn: MDT-282
relatedTickets: MDT-283,MDT-267,MDT-268,MDT-278,MDT-248
implementationDate: 2026-11-18
implementationNotes: Implemented reader targets/commands, viewport/resource/chrome boundaries and three proven narrow corrections. Result docs/CRs/MDT-289/result.md. Integrated frontend 1586/0 and browser117pass/two original MDT-248 drag failures; MDT-248 human/pin acceptance remains pending.
---

# Consolidate reader navigation, scroll and interaction ownership

## 1. Description

### Requirements Scope

- preservation — consolidate reader navigation, viewport/focus effects and pane interaction ownership across TicketViewer and TicketSidePane as one delivery.
- On 2026-11-18 the user explicitly authorized full-list implementation, superseding the earlier investigation-only sequencing hold. Production uses the fresh shared baseline at `5e0619b7`; MDT-248 human/pin acceptance remains pending and outside this ticket.

### Problem

- `frontend/src/components/TicketViewer/index.tsx` coordinates URL/history commits, repeated target-to-route conversion, promotion, scroll capture/restoration, Escape/focus, frame layout and rendering.
- `TicketSidePane.tsx` combines reference content/cache/request state with scroll/focus effects, picker delivery and presentation.
- Existing source, history/session and layout owners are already separated. The remaining maintenance cost is coordination between those owners and browser effects.

### Scope

- Canonical derived reader targets and explicit commands for main navigation, Back/Forward, promotion and reference delivery.
- Source-qualified viewport restoration and cleanup, separating committed route from matching displayed/content-ready source.
- Cohesive reference content/request/cache lifetime using existing fetch/parser and storage contracts.
- Explicit focus/dismissal/pane-presentation boundaries and thinner host composition; reuse existing shared toolbar/navigation/content components.
- Excluded: new reader features, Markdown/link policy redesign, URL/storage format or history semantics changes, new global stores/state-machine libraries, broad Settings work and MDT-248 pin-editor acceptance.

## 2. Decision

### Proposed Approach

- Investigate a functional decision core with capability-based reader commands and browser effects at React boundaries.
- Retain `useReaderSourceSession`, `useMainPaneHistory`, `useSidePane`, session storage, ticket-document navigation/content hooks and existing layout/navigation context as their current authorities.
- Treat route commitment and display readiness as separate milestones. Reuse existing models instead of mirroring their state in a large reader reducer/controller.
- Keep one outcome-based ticket with several implementation commits and shared baseline/final evidence. Exact module interfaces require architecture review and live characterization before code changes.
- [Architecture investigation and proposal](MDT-289/architecture-proposal.md) records current ownership, recommended boundaries, alternatives and the executed investigation snapshot.

## 3. Alternatives Considered

| Approach | Difference | Recommendation |
| --- | --- | --- |
| Composed owners, explicit commands and scoped viewport effects | Consolidates orchestration while preserving distinct lifetimes and data authorities | Recommended for investigation |
| Move the host into a large controller hook | Reduces JSX-file size but carries the same coupling and wide interface | Reject |
| Replace existing models with a global reducer/store or state-machine package | Duplicates or migrates source/history/session authorities | Reject without a concrete need |
| One shared configurable pane for every mode | Risks a flag-heavy interface across different main/reference semantics | Share only proven presentation primitives |

## 4. Artifact Specifications

| Existing artifact | Intended responsibility after refactor |
| --- | --- |
| `frontend/src/components/TicketViewer/index.tsx` | Compose source/session, commands, viewport/chrome and pane views |
| `frontend/src/components/TicketViewer/TicketSidePane.tsx` | Reference-pane interaction/presentation consuming explicit content and viewport owners |
| `useReaderSourceSession.ts` | Retain source qualification/acquisition and reference persistence lifetime |
| `useMainPaneHistory.ts`, `useSidePane.ts` | Retain main visits and project-keyed reference histories/sessions |
| `useReaderPaneLayout.ts`, `readerNavigatorContext.ts` | Retain distinct layout/active-pane and navigator-overlay state |
| Consumed policy/command/effect modules selected during preflight | Explicit targets, navigation ordering, DOM resource lifetime and narrow pane capabilities |

- Keep the investigation/proposal with this ticket, clearly separate from canonical implemented architecture.
- Record exact implementation and owner-document mutation paths before production changes; no per-helper tickets or parallel authoritative reader snapshot.

## 5. Acceptance Criteria

- [x] AC-1: Record actual callers, current authorities, ordering, lifetimes, exact mutation paths and a shared executed baseline under the explicit 2026-11-18 implementation authorization; preserve MDT-248 acceptance as pending.
- [x] AC-2: Main open/promotion/Back/Forward reuse canonical target/route decisions and explicit command ordering; capture outgoing positions before navigation and preserve idempotent current-file activation.
- [x] AC-3: Route commits produce the correct visit even while an older document is still painted; scroll restoration waits for the matching target/content and rejects superseded work on navigation, project change or close.
- [x] AC-4: Reference content acquisition/cache, requested versus displayed source, delayed success/failure and project isolation have explicit ownership without a new cache or session authority; existing previous-document-on-error behavior is preserved.
- [x] AC-5: Independent histories, hide/reveal/discard, promotion, full URL/anchor restoration, compact/fullscreen/layout changes, focus/announcements and Escape priority retain their characterized behavior.
- [x] AC-6: Host/view interfaces are narrower and responsibilities explicit; source/session owners from completed MDT-283 and existing shared pane controls are reused. No generic reader controller, duplicated state, new runtime dependency or DOM wrapper is introduced without a demonstrated need.
- [x] AC-7: Relevant real-owner unit tests and reader browser journeys pass against a shared baseline/final candidate; no assertion is weakened or skipped. Record pre-existing UAT failures separately and do not close MDT-248.
- [x] AC-8: Review all changed/new files together, compare combined complexity and retained debt, keep new production modules outside RED, and pass relevant types/lint/build/dependency and owner-document validation.

## 6. Verification

- Characterize source/history/selection/viewport ordering with existing TicketViewer, TicketSidePane, useMainPaneHistory, useReaderSourceSession and reader UAT tests, plus focused real-owner tests for new boundaries.
- Use `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts tests/e2e/ticket/reader-document-navigation.spec.ts --workers=1` before/after; retain exact failure evidence rather than suppressing pending native pin-editor cases.
- Run the owning frontend suite, dependency scan/fixtures, types, lint and affected builds. Include new tests in explicit type/metric checks when production tsconfig excludes them.
- Reconcile current ownership in route architecture, MDT-248 architecture and reader surface/interaction contracts only after implementation is verified.
- Baseline any defect exposed during characterization and distinguish its correction from structural preservation; re-plan if URL, persistence, access or reader behavior would change.

## 7. Deployment

- Implementation was explicitly authorized on 2026-11-18 against a fresh shared baseline, superseding the prior sequencing hold without accepting MDT-248. No deployment or live server restart.

Implementation evidence: [plan](MDT-289/plan.md), [result](MDT-289/result.md). The architecture proposal remains the historical investigation; current owner reconciliation is recorded in the result.
