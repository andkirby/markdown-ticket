---
code: MDT-291
creationId: 01b8916e-8853-48fc-bc3b-8e231e76e786
status: Proposed
dateCreated: 2026-11-18T09:28:58.471Z
type: Technical Debt
priority: Medium
component: frontend
relatedTickets: MDT-166,MDT-278,MDT-285,MDT-290
---

# Consolidate project creation and editing ownership

## 1. Description

### Requirements Scope

- preservation — consolidate project creation/editing as one complete flow while retaining current validation, persistence, permissions and edit restrictions.
- correction — retire stale path/folder/submission work and prevent equal-value parent renders from replacing a dirty draft. These four reproduced defects are explicit corrections within the refactor; suggestion, reset and callback timing decisions require a recorded implementation contract.

### Target Outcome

- Maintainers can change form decisions, path/folder acquisition or submission feedback through cohesive owners.
- Users retain their draft and selected project identity; superseded lookups or departed completions cannot affect another form or reopened editor.
- One delivery covers create/edit forms, folder selection, submission and shared regression evidence.

### Problem

- `AddProjectModal.tsx` combines path/discovery requests, submission, discard/configuration confirmations and success presentation.
- `useProjectForm.ts` combines initialization, dirty detection, updates, code generation, validation and deferred edit synchronization.
- `FolderBrowserModal.tsx` combines path resolution, directory acquisition, selection and click interpretation.
- Latest file-level cognitive complexity is 54 / 51 / 55 respectively; all three remain RED. Metrics identify candidates, not implementation goals.
- Source-unchanged native reproductions demonstrate stale path status, a retired folder listing replacing a reopened picker, Alpha's completed edit reporting success in Beta, and equal-value edit DTO rerenders clearing dirty edits.
- UI code suggestion also disagrees with the canonical validator; post-write creation acknowledgement, discard/reset and refresh timing need explicit decisions before implementation.

### Scope

- Investigate the live create/edit/folder-selection flow and Settings-to-project-editor integration.
- Retain ProjectValidator/domain schema authority, usePathResolution behavior, endpoints/payloads, identity/path restrictions, permissions, events and refresh ownership.
- Exclude new project capabilities, filesystem/backend redesign, generic form engines, application stores and unrelated reader/Settings changes.

## 2. Decision

### Preparation Direction

- Investigate a small functional decision core, explicit request lifetimes and a narrow submission outcome model.
- Reuse existing form and path-resolution authorities where appropriate; helper extractions remain tasks within this complete delivery.
- User currently authorizes ticket preparation and architecture investigation only; production implementation follows a reviewed plan.

### Architecture Deliverable

- Produce `architecture-proposal.md` with actual callers, owners/data flow, concrete maintenance risks, alternatives, useful design patterns and their costs, target ownership, exact proposed paths and verification.
- Explain behavior on create/edit, folder navigation, dirty close, reopen, project/access changes, delayed completion, rejection and success.
- Resolve or explicitly surface contradictory `project-edit-form.spec.md` claims about locked fields versus guarded change actions before implementation.
- Keep target proposals separate from verified current architecture.
- Preparation is complete in [the reviewed architecture proposal](MDT-291/architecture-proposal.md). Retain the current locked identity/path/tickets fields; proposed session/reset and outcome contracts remain target design until implementation is authorized and baselined.

## 3. Alternatives Considered

| Direction | Difference | Disposition |
| --- | --- | --- |
| Cohesive form decisions and scoped I/O/submission owners | Preserve authorities with explicit lifetimes | Investigation direction |
| One large controller hook | Relocates coupling behind a wide interface | Compare with concrete maintenance cost |
| Generic form/state framework | Adds dependencies and migration scope | Excluded without demonstrated need |
| Defer changes | Avoids churn | Compare with actual risks and missing evidence |

## 4. Artifact Specifications

| Candidate area | Concern |
| --- | --- |
| `frontend/src/components/AddProjectModal/AddProjectModal.tsx` | Create/edit composition and submission/confirmation outcomes |
| `frontend/src/components/AddProjectModal/hooks/useProjectForm.ts` | Draft and decision ownership |
| `frontend/src/components/AddProjectModal/components/FolderBrowserModal.tsx`, `FormField.tsx` | Folder lookup/selection lifetime |
| `frontend/src/hooks/usePathResolution.ts`, ProjectValidator/domain contracts | Reusable authorities; inspect before proposing edits |
| Existing capability/project-management tests and Settings project Edit coverage | Preserved access, identity and public behavior |
| Project edit surface, modal, route and project/worktree owners | Interaction and documentation contracts |

- These are investigation targets, not blanket mutation permission.
- Record exact production/test/owner-document creates, modifications and deletions after investigation.

## 5. Acceptance Criteria

- [x] PREP-1: Proposal maps production callers, data/I/O authorities, API contracts, lifecycle ordering and missing evidence.
- [x] PREP-2: Proposal explains target outcomes and compares concrete local patterns with controller/framework alternatives and deferral.
- [x] PREP-3: Baseline plan covers create, edit, folder selection, dirty close, delayed/rejected responses, close/reopen and project/access changes; documentation conflicts are explicit.
- [ ] AC-1: Decisions, requests and submission have cohesive owners without a duplicate draft, cache or project authority.
- [ ] AC-2: Superseded/departed work cannot overwrite a newer path/form, affect another project or dismiss a reopened editor; equal-value rerenders preserve dirty edits, and Done/timer completion is once-only for its captured session.
- [ ] AC-3: Validation, payloads, identity/path restrictions, permissions and event/catalog ownership remain supported by owner tests. Record reset, suggestion and callback/refresh timing decisions before implementation; preserve post-write acknowledgement and never automatically retry an uncertain persisted operation.
- [ ] AC-4: Existing browser assertions remain intact; focused and project/Settings Edit journeys, types, lint, builds and dependency checks pass against an executed baseline.
- [ ] AC-5: Complete changed/new metrics expose displacement/retained debt, new production modules stay outside RED and verified owner docs are reconciled.

## 6. Verification

- Preparation: source/caller/owner inspection and bounded source-unchanged characterization; distinguish suspected defects from demonstrated ones.
- Implementation: focused form/resource/command behavior tests, existing capability tests and `tests/e2e/project/management.spec.ts`; cover the explicitly selected Settings project Edit path.
- Use existing frontend build/type/lint/dependency gates and explicit test-inclusive metric/type checks.
- Recommended implementation order follows gate-integrity repair; preparation has no artificial dependency on MDT-248 human acceptance.

## 7. Deployment

- Preparation changes ticket artifacts only; no production implementation, live runtime restart, dependency installation or deployment.
