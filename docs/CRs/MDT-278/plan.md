# MDT-278 implementation plan

Accepted execution, 2026-11-18. Baseline `5e0619b7`; shared repository checkout (`.`). Existing unrelated dirty/untracked files are preserved. No staging, commits, dependencies, server restarts or deployments by this task.

## Scope and architecture

Implement the accepted seven-category Settings workspace and focused editors described by `settings.spec.md` and `settings.interactions.md`. A bounded presentation catalog drives browsing/search; existing browser writers, backend descriptors/exposure and strict domain schemas remain authorities. A component-lifetime scalar session retains confirmed/candidate/revision state, serializes/coalesces ordinary writes and survives closed/category views. Feature editors retain complete-list/access command ownership. Settings query intent stays in the existing project route, preserving reader lifetime and unrelated query parameters. Existing four route-hook effect order remains unchanged.

Server resource serialization and the narrow accent PATCH are a shipping prerequisite owned by `thr_zxwd2ibraa`. No server/shared edits here. Root reconciles broad route/preference architecture owners and runs integrated gates/commits.

## Exact production mutation intent

Create:
- `frontend/src/components/SettingsWorkspace/index.tsx`
- `frontend/src/components/SettingsWorkspace/catalog.ts`
- `frontend/src/components/SettingsWorkspace/scalarSession.ts`
- `frontend/src/components/SettingsWorkspace/useSettingsSession.ts`
- `frontend/src/components/SettingsWorkspace/useBrowserPreferences.ts`
- `frontend/src/components/SettingsWorkspace/SettingsNavigation.tsx`
- `frontend/src/components/SettingsWorkspace/SettingRows.tsx`
- `frontend/src/components/SettingsWorkspace/ScalarField.tsx`
- `frontend/src/components/SettingsWorkspace/AccentControl.tsx`
- `frontend/src/components/SettingsWorkspace/SharingSettings.tsx`
- `frontend/src/components/SettingsWorkspace/FocusedEditor.tsx`
- `frontend/src/components/SettingsWorkspace/workspace.css`
- `frontend/src/config/notifyConfigConsumers.ts`
- `frontend/src/components/routes/hooks/useSettingsIntent.ts`
- `frontend/src/styleguide/settingsCases.tsx`

Modify:
- `frontend/src/components/SettingsModal.tsx` (compatibility entry)
- `frontend/src/components/SettingsModal/PinnedDocumentsSettings.tsx` (Apply/onApplied adapter)
- `frontend/src/components/SettingsModal/PinnedDocumentsEditor.tsx` (optional commit label/cancel availability only; drag unchanged)
- `frontend/src/components/SettingsModal/ReadAccessTokens.tsx` (existing grants first, focused creation, explicit-operation feedback)
- `frontend/src/hooks/useBackendConfig.ts` (narrow consumer notification extraction only)
- `frontend/src/components/routes/ProjectRouteHandler.tsx`
- `frontend/src/components/routes/ProjectOverlays.tsx`
- `frontend/src/styleguide/externalReferences.tsx`
- `frontend/src/styleguide.html`
- `frontend/src/index.css`
- `frontend/src/styles/design-tokens.css` only if workspace sizing tokens are absent

No production deletes. No TicketViewer edits; MDT-289 teammate retains settingsOpen focus/inert contract.

## Documentation and test artifact intent

Update current implementation/readiness claims in `docs/design/surfaces/settings.spec.md` and `settings.interactions.md`; retain historical proposal, mockups and design-review evidence. Write this plan and `docs/CRs/MDT-278/result.md`. Root owns ticket close/status and broader architecture reconciliation.

Migrate obsolete navigation/layout assertions only in `frontend/src/components/SettingsModal.test.tsx`; retain persistence/access/error assertions. Add colocated `catalog.test.ts`, `scalarSession.test.ts`, `workspace.test.tsx`, and `useSettingsIntent.test.tsx`; add `tests/e2e/settings/workspace.spec.ts` and register selectors if needed in `tests/e2e/utils/selectors.ts`. Focused editor tests may be extended in their existing test files without suppressing coverage.

## Acceptance and evidence

| ID | Accepted contract | Verification |
| --- | --- | --- |
| SW-1 | Seven categories, bounded capability-filtered catalog, aliases/ranking/scope search, canonical target | catalog/component/browser tests |
| SW-2 | Browser writers retained; backend schemas/descriptors decide values/exposure | persistence/component tests; compatibility hook tests |
| SW-3 | Scalar drafts, Enter/blur dedupe, IME, serial/coalesced writes, revisions, retry, load failure, downgrade and dismissal lifetime | deterministic session/component tests |
| SW-4 | Narrow accent mutation preserves unrelated selector state | UI request test + backend teammate evidence |
| SW-5 | Pins Apply/Cancel and sharing captured identity; explicit access/token commands | existing and extended feature/component/browser tests |
| SW-6 | Query/direct URL/Back/contextual return preserve reader source; no active underlying reader trap | route tests + browser reader journey |
| SW-7 | Desktop/narrow/short layout, keyboard/feedback, production styleguide | browser checks, build, semantic classes |
| SW-8 | Cohesive ownership, no generic engine/store, exact path/doc reconciliation | self-review, scoped lint/types, all changed-file metrics |

Focused pre-edit baseline: `bun test --isolate` over SettingsModal, BackendConfigSection, PinnedDocumentsSettings, ReadAccessTokens, useBackendConfig, useReaderSettingsEntry and useProjectRouteValidation: **44 pass / 0 fail**, 159 assertions, seven files (`/tmp/mdt278-baseline.log`). Shared unchanged frontend baseline supplied by root: 1477 pass / 0 fail. Shared browser baseline: 91 pass / two pre-existing MDT-248 pin drag failures; drag algorithm is outside scope.

Candidate gates: focused unit/component/route suite; wrapper-owned Settings E2E; scoped ESLint; explicit test TypeScript check; production build after CSS; semantic class checker; ts-metrics for every changed/new TS/TSX file. Root runs integrated full suites/build/types/graph. No cross-process config serialization claim; backend coordinator is in-process only.

### Implementation seam refinement (before creating these files)

Add `SettingsWorkspace/settingsPersistence.ts` for the concrete config/accent request adapters and `SettingsWorkspace/focusBoundary.ts` for shared keyboard focus containment. Add `SettingsWorkspace/WorkspaceContent.tsx` for destination rows and `SettingsModal/ReadAccessCreation.tsx` for the existing grant form's focused presentation. These keep I/O, viewport composition and compound form markup cohesive; no generic engine or new state authority. Each new file is included in the metric/type/lint gates.

Add `SettingsWorkspace/SharingEditor.tsx` for the focused sharing/rotation confirmation markup; sharing request ownership stays in SharingSettings. This replaces a native confirm prompt with the existing modal/focus boundary and keeps every new production file outside RED.

Add `SettingsWorkspace/readAccessOperations.ts` as a focused explicit-command adapter for the existing read-access feature. It preserves its endpoints/payloads while letting the existing feature owner display transport errors and avoid duplicate commands without entering the ordinary scalar queue.

### Approved compatibility-journey migrations

Before edits, add these test mutation paths: `tests/e2e/sharing/read-access-journey.spec.ts`, `tests/e2e/ticket/type-icon-options.spec.ts`, `tests/e2e/settings/build-identity.spec.ts`, `tests/e2e/ticket/reader-document-navigation.spec.ts`. Replace obsolete tabs, explicit scalar Save and inline compound forms with canonical category/focused-editor/Apply paths. Preserve every persistence, path/order, drag and reader-return assertion, including the two known drag failures.

Scalar read reconciliation is part of SW-3: explicit reload and reopen read current server state; qualify competing loads and only reconcile a confirmed value when no local revision/draft/pending write changed since read start. A slow read never overwrites a newer local edit or admitted mutation.

Add `SettingsWorkspace/useWorkspaceFocus.ts` as the local focus/return/highlight owner. It keeps trigger restoration, inert handling and canonical-control focus out of the composition entry; route query/history remains in useSettingsIntent.

Integration review refinements remain in the authorized route/Settings paths: capture the explicit Settings project for the existing project-edit overlay through Settings navigation intent (never retarget the reader); route dismissed scalar failures to the canonical category/key; retire focused sharing results when that project leaves the context. Add regression coverage for all three. No new persistence owner or project form is introduced.

Ticket artifact intent: update MDT-278 implementation notes through the native ticket attribute tool to point at this plan/result and preserve In Progress pending root integrated review and user acceptance. Do not mark the ticket closed.

### Root integration review scope

Before final corrections, add `frontend/src/MODALS.md`, `frontend/src/PRIMITIVES.md` and `frontend/src/THEME.md` to owner reconciliation: replace the old unconstrained/tabbed Settings layout claim with the implemented viewport workspace/focused-editor contract, register its semantic classes and four geometry tokens. Repair malformed closing fences encountered in the touched modal guide. Root also owns the already planned shared route/preference architecture updates.

After frontend handoff, root will correct the reproduced hidden-target Tab wrapping and consumed Escape defects in `SettingsWorkspace/focusBoundary.ts` and `FocusedEditor.tsx`, with permanent `SettingsWorkspace/focusBoundary.test.tsx`; use canonical ModalCloseButton in the composition entry and preserve selected navigation styling on hover in workspace.css. The unchanged-source keyboard probe currently fails both cases. No persistence/drag policy change or additional state owner.

Final settled visual review also found that the legacy shared button hover selector outranked the workspace's selected theme styling. Root will correct selector specificity/press priority in the already listed workspace.css and assert selected theme fill/text remain stable under hover in the existing styleguide browser case. This changes presentation only; theme persistence remains with useTheme.
