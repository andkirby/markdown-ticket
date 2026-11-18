# MDT-278 implementation result

Implemented the accepted Settings workspace in the shared checkout from baseline `5e0619b7`. No staging, commits, dependency changes, server restarts or deployment were performed by this task. Root owns integrated review, broad owner reconciliation and commits. Root has now completed integrated technical verification; user acceptance remains separate.

## Delivered behavior and ownership

- Seven task destinations, bounded search/legacy aliases, explicit scope and canonical row focus. Capability/exposure filtering happens before search/counts. Search retains query/result selection and return position.
- Existing theme, default-view, Markdown, badge, pin-rail, event-history and selector-browser writers remain authoritative. No form engine, configuration service, dependency or application store was added.
- Ordinary backend scalars use strict domain validators and current descriptors. The Settings-only scalar session retains confirmed/draft/candidate revisions, serializes/coalesces unsent writes, deduplicates Enter/blur, respects IME, retains failures/retry and distinguishes write success from consumer-refresh failure. It survives category changes and visible dismissal; a closed-workspace failure offers a canonical return action.
- Reopen/reload reads reconcile only identities that stayed clean since read start. Competing reads, newer drafts and pending/admitted writes cannot be overwritten. Capability generations retire privileged candidates/results.
- Accent autosave uses only the teammate's narrow owner PATCH. Project identity is captured, including asynchronously resolved initial selection. The authoritative response supplies effective color; no whole-selector-state POST is used.
- Pins reuse the complete-list feature editor with Apply/Cancel and unchanged drag code. Sharing shows saved visibility and captures a project in a focused draft. Existing grants precede focused creation; explicit invite/revoke/rotation and once-only token reveal stay feature-owned. Unknown access-operation outcomes require read-back before repetition.
- Settings query intent preserves reader pathname, unrelated query/hash, sources/history/scroll and one history entry. The existing reader entry hook retains standalone compatibility. Return focus is restored after observed history dismissal, with an explicit captured reader trigger. The selected Settings project is passed into the existing project editor without selecting another reader project.
- Full-page responsive chrome, persistent search, scrolling navigation/content, mobile targets and reachable compound actions. Production styleguide uses the real workspace without owner requests in static previews.

Backend serialization and accent API evidence belong to [storage-result.md](storage-result.md); no cross-process serialization guarantee is claimed.

## Acceptance mapping

| Contract | Evidence |
| --- | --- |
| Ticket AC 1–2: audit and accepted navigation before implementation | Historical settings design-review, architecture proposal, accepted spec/mockups and explicit implementation authorization; preserved |
| Ticket AC 3 / SW-2, SW-4, SW-5, SW-6: access, values and contextual entry | Existing compatibility tests, new session/component/route tests, sharing/type/build/reader browser journeys; narrow backend contract evidence |
| Ticket AC 4 / SW-1, SW-3, SW-7: empty/loading/error/read-only/keyboard/responsive | Catalog/session/component tests; nine Settings browser journeys, including actual styleguide and non-drag dual-reader return |
| Ticket AC 5 / SW-8: canonical docs/styleguide | Settings spec/interactions updated; historical mockups/proposal/review preserved; production Settings styleguide added; root owns broad architecture/preference/modal reconciliation |
| SW-8: scope/cohesion and review | Scoped lint, production and explicit test types, semantic class check, every-file metrics, exact path inventory and integration-review regressions |

## Executed evidence

| Lane | Result / evidence |
| --- | --- |
| Focused pre-edit baseline | 44 pass, 0 fail; 159 assertions, seven files; `/tmp/mdt278-baseline.log` |
| Focused candidate | 79 pass, 0 fail; 258 assertions, eleven files; `/tmp/mdt278-focused-ready.log` |
| Scoped ESLint | Exact owned TS/TSX paths, `--max-warnings 0`; final gate recorded below |
| Production TypeScript | `bun run --cwd frontend tsc`; passed |
| Explicit new/changed test TypeScript | `bunx tsc -p /tmp/mdt278-tests-tsconfig.json`; passed with a scratch declaration of Bun's installed jest-dom runtime matchers; no test errors suppressed |
| Production build | `bun run build`; passed, including generated production styleguide assets; existing Rollup annotations/chunk/logo warnings remain |
| Semantic classes | Actual installed v0.5.0 remote checker, `CONTRACT_ONLY=1`; passed for owned TSX paths |
| Documentation | Markdownlint passed for plan/spec/interactions; relative links and final result checked below |
| Browser compatibility | Five-spec candidate and final results recorded below; pre-existing drag failures remain separately identified |
| Metrics | Both baseline snapshots and every changed/new TS/TSX source, test and selector file measured with repository thresholds; final counts below |

Full frontend/all-package/graph gates and final integrated browser review are root's lanes. These focused checks do not substitute for them. No performance improvement is claimed from structural extraction.

## Known pre-existing limits

Two MDT-248 browser failures remain unchanged in cause and expected outcome:

1. `reader_pinned_documents_drag_reorder...`: Apply remains disabled after native drop (formerly Save pins).
2. `reader_pinned_documents_settings...`: native drag leaves `requirements.md` first where `tasks.md` is expected.

The drag implementation was not edited and assertions were preserved. New independent non-drag reader verification covers Cancel, Apply, browser Back, both pane sources and both scroll positions, so reader-return evidence does not depend on passing those drag cases. User acceptance and final ticket closure remain separate from automated checks.

## Teammate scoped gate record

Frontend implementation reached handoff with scoped gates green. Root integrated verification and subsequent corrections are recorded below.

- **Nine Settings browser journeys passed** (`/tmp/mdt278-settings-browser-ready.log`): workspace/search/autosave, load/write failure and Retry, narrow accent mutation, focused Apply/Cancel, narrow/short layouts, query/Back, capability visibility, production styleguide, and dual-reader return.
- **Five repeated reader-return journeys passed** after making setup wait for a stable source (`/tmp/mdt278-reader-stable-shortcut.log`). Cancel, Apply and browser Back preserve source focus, both panes and scroll. A dedicated route test proves an explicit source trigger survives transient Configure-button focus and source-node replacement. Route-backed restoration has one owner; standalone compatibility remains.
- The five-spec compatibility run before adding the two extra journeys was **34 passed / the same two known MDT-248 drag failures** (`/tmp/mdt278-e2e-final.log`). Root owns the final combined browser run against the integrated patch; do not infer an all-browser pass from these focused lanes.
- **79 focused tests passed**, 0 failed, 258 assertions in eleven files. Explicit test types, production types, scoped ESLint with zero warnings, semantic classes, whitespace and final build passed. Build includes the production Settings styleguide; its browser case confirms no owner requests.
- **40 changed/new TS/TSX artifacts measured**, including 29 production files, ten test/spec files and the selector inventory: **zero RED**. The baseline measured fourteen pre-existing files; the old SettingsModal was RED (CC 50, CoC 111, MI 8.76). File-level baseline/candidate JSON is retained; no aggregate complexity or performance improvement is claimed for the new behavior.
- Markdownlint passed for this result, plan and current Settings spec/interactions. Relative documentation links resolve. Historical proposal/design review/mockups remain intact. Broad route/preference/modal/token owner reconciliation and final integrated tests are root's lanes.
- The exact 49-path frontend/test/document inventory is listed below and copied to `/tmp/mdt278-evidence/file-list.txt`. The selector inventory preserves root's Documents selectors. No stage/commit was performed.

Evidence bundle: `/tmp/mdt278-evidence/` includes focused baseline/candidate logs, browser logs, build/lint/type/semantic/doc checks, metric baseline/candidate JSON, exact paths and actual desktop/narrow styleguide screenshots. Installed Bun jest-dom matchers are declared only in the scratch explicit-type harness, matching the runtime preload; errors were not disabled or suppressed.

Self-review covered serial/coalesced writes, stale acknowledgements/reads, lock/downgrade, dismissed errors, captured project/editor identities, StrictMode disposal, focus ownership, route-effect order, search scope and existing feature API boundaries. Integration-review regressions for selected project Edit, canonical failure return and late sharing response are in the real component suite. No unresolved defect is known within this frontend scope.

## Exact frontend/test/document paths

Backend/shared changes belong to the backend teammate. `configApiClient.ts` project-context support belongs to root and is deliberately not claimed here. The selector registry file includes preserved Documents additions from root; only the appended Settings selectors belong to this task. Historical Settings mockups/proposal/design-review are accepted inputs, preserved rather than rewritten.

- `frontend/src/components/SettingsModal.tsx`
- `frontend/src/components/SettingsModal.test.tsx`
- `frontend/src/components/SettingsModal/PinnedDocumentsEditor.tsx`
- `frontend/src/components/SettingsModal/PinnedDocumentsSettings.tsx`
- `frontend/src/components/SettingsModal/ReadAccessCreation.tsx`
- `frontend/src/components/SettingsModal/ReadAccessTokens.tsx`
- `frontend/src/components/routes/ProjectOverlays.tsx`
- `frontend/src/components/routes/ProjectRouteHandler.tsx`
- `frontend/src/components/routes/hooks/useSettingsIntent.ts`
- `frontend/src/components/routes/hooks/useSettingsIntent.test.tsx`
- `frontend/src/config/notifyConfigConsumers.ts`
- `frontend/src/hooks/useBackendConfig.ts`
- `frontend/src/index.css`
- `frontend/src/styles/design-tokens.css`
- `frontend/src/styleguide.html`
- `frontend/src/styleguide/externalReferences.tsx`
- `frontend/src/styleguide/settingsCases.tsx`
- `frontend/src/components/SettingsWorkspace/AccentControl.tsx`
- `frontend/src/components/SettingsWorkspace/catalog.ts`
- `frontend/src/components/SettingsWorkspace/catalog.test.ts`
- `frontend/src/components/SettingsWorkspace/focusBoundary.ts`
- `frontend/src/components/SettingsWorkspace/FocusedEditor.tsx`
- `frontend/src/components/SettingsWorkspace/index.tsx`
- `frontend/src/components/SettingsWorkspace/readAccessOperations.ts`
- `frontend/src/components/SettingsWorkspace/scalarSession.ts`
- `frontend/src/components/SettingsWorkspace/scalarSession.test.ts`
- `frontend/src/components/SettingsWorkspace/ScalarField.tsx`
- `frontend/src/components/SettingsWorkspace/SettingRows.tsx`
- `frontend/src/components/SettingsWorkspace/settingsPersistence.ts`
- `frontend/src/components/SettingsWorkspace/SettingsNavigation.tsx`
- `frontend/src/components/SettingsWorkspace/SharingEditor.tsx`
- `frontend/src/components/SettingsWorkspace/SharingSettings.tsx`
- `frontend/src/components/SettingsWorkspace/useBrowserPreferences.ts`
- `frontend/src/components/SettingsWorkspace/useSettingsSession.ts`
- `frontend/src/components/SettingsWorkspace/workspace.css`
- `frontend/src/components/SettingsWorkspace/workspace.test.tsx`
- `frontend/src/components/SettingsWorkspace/WorkspaceContent.tsx`
- `frontend/src/components/SettingsWorkspace/useWorkspaceFocus.ts`
- `tests/e2e/settings/workspace.spec.ts`
- `tests/e2e/settings/build-identity.spec.ts`
- `tests/e2e/ticket/type-icon-options.spec.ts`
- `tests/e2e/sharing/read-access-journey.spec.ts`
- `tests/e2e/ticket/reader-document-navigation.spec.ts`
- `tests/e2e/utils/selectors.ts`
- `docs/design/surfaces/settings.spec.md`
- `docs/design/surfaces/settings.interactions.md`
- `docs/CRs/MDT-278/plan.md`
- `docs/CRs/MDT-278/result.md`
- `docs/CRs/MDT-278-improve-settings-navigation-and-visual-hierarchy.md`

## Root integrated verification (2026-11-18)

Final source review and integrated verification are complete. Implementation acceptance is recorded separately from MDT-248 pin/human acceptance and any deployment.

| Gate | Executed result |
| --- | --- |
| Full frontend | `bun run fe:test`: **1,586 pass, 0 fail**, 3,684 assertions, 164 files; baseline 1,477/0 |
| Combined browser | Original 15 baseline specs plus Documents path configuration, Settings workspace, sharing and type-icon journeys: **117 pass / the same two MDT-248 drag failures**, 119 cases, 19 specs, 2.8 minutes |
| Final Settings presentation follow-up | After the settled visual review corrected selected theme hover: frontend/styleguide rebuild passes and all **9 Settings journeys pass** again; includes actual narrow Tab/Shift+Tab and selected category/theme hover assertions |
| Affected backend/shared tests | Fresh root run: **104 server tests / 16 suites** and **18 shared tests**, all pass |
| Builds/types | `bun run build:all` passes; `validate:ts:all` 6/6; root scripts, 20 changed frontend test files, root fixture tests and seven changed browser/support files explicitly type-check |
| Lint/semantic classes | Full frontend and exact server/shared/tooling ESLint pass with zero warnings; installed semantic-class checker passes all 30 changed production TSX paths |
| Dependency policy | Frontend **417 modules / 1,511 dependencies / 0 violations**; backend/shared **314 sources / 1,188 edges / 0 violations**. Policy fixtures 86/0 and boundary fixtures 50/0 passed after their final policy/scanner edits |
| Complexity | All 64 changed/new frontend production files measured; all 20 changed frontend tests measured. RED inventory **26 → 21**, no new RED paths; both reader hosts and DocumentsLayout retain explicit debt |
| Documentation | 35 owned Markdown files lint successfully; 115 local file destinations resolve. Current owners manually compared with source; whitespace check passes |

The combined browser command is the baseline command recorded above (or in the linked ticket results), plus `tests/e2e/documents/path-configuration.spec.ts`, `tests/e2e/settings/workspace.spec.ts`, `tests/e2e/sharing/read-access-journey.spec.ts` and `tests/e2e/ticket/type-icon-options.spec.ts`, with `--workers=1`. Root logs/configs/raw metrics remain local under `/tmp/mdt-refactor-list-evidence/`; no scratch, PoC, generated bundle or screenshot is committed.

Residual global gates are bounded and unchanged: Knip reports only existing `validETag` and `CRFileContent`; the corrected boundary scanner reports the **same 28 baseline/candidate manifest errors**, with only the exact new accent maintenance guard registered. The original scanner reported 52 errors. The two old OpenAPI 500-response schema defects remain; the additive accent operation validates. None is represented as a whole-repository green check. No performance benchmark, cross-process write lock, live server restart, push or deployment is claimed.

Root reviewed the complete integrated patch and addressed the discovered project/route/resource/focus lifetime defects. Existing preservation assertions remain intact; the four Settings compatibility journeys changed only obsolete entry/commit presentation. Unrelated initial Board, ideas, STYLING and MDT-280 work remains byte-identical and unstaged. Accepted Settings design inputs are included with their implementation.

### Root integration corrections

The unchanged-source keyboard probe failed **0/2** before root corrections and the permanent owner tests now pass **2/2**: Tab wrapping omits hidden/inert responsive content, and focused editors respect a child's consumed Escape. The workspace uses canonical ModalCloseButton. Selected navigation and theme choices retain their active fill/text under hover; press priority remains explicit. Browser snapshots disable transitions for settled visual evidence. Both actual final desktop and narrow captures were inspected.

Root removed the route's unused duplicate scalar-category fallback; canonical catalog metadata supplies category/row/project at the workspace source. The teammate's route capture fix and real component regressions preserve selected-project Edit, late-sharing retirement and return focus after observed history dismissal. No new state/persistence owner was added.

The root boundary correction recognizes only imported canonical trackRequest wrappers, including aliases, preserving exact enclosing route identities. Its two new failing fixtures passed after the fix. Baseline/candidate scan comparison has identical remaining errors; the manifest adds one exact maintenance guard for the accent PATCH, without decoder/auth relaxation. Current shared/preference/route/modal/primitive/token owners are reconciled.

Additional exact root-owned Settings paths: `frontend/src/components/SettingsWorkspace/focusBoundary.test.tsx`, `frontend/src/MODALS.md`, `frontend/src/PRIMITIVES.md`, `frontend/src/THEME.md`; planned integration paths include the storage plan/result, shared/preference architecture, API docs/OpenAPI, boundary plan/scanner/test/manifest. Shared frontend pure-policy config/fixtures/route-owner documentation are committed as a separate architecture guard change. Initial accepted mockups, architecture proposal and design review are preserved with the feature.

### Final complete frontend artifact metrics

The teammate's 40-file checkpoint is superseded by **41** final TS/TSX artifacts, including root's keyboard regression file. Existing baseline rows use the source-unchanged checkpoint. Actual final production and test-inclusive metrics replace intermediate values; browser/support metrics use the explicit browser configuration. No new production artifact is RED, and no aggregate complexity reduction is claimed for the new feature.

| Artifact | Baseline MI / CC / CoC | Final MI / CC / CoC | Zone |
| --- | --- | --- | --- |
| `frontend/src/components/SettingsModal.tsx` | 8.76 / 50 / 111 | 93.74 / 1 / 0 | GRN |
| `frontend/src/components/SettingsModal.test.tsx` | 31.23 / 2 / 4 | 28.05 / 3 / 7 | GRN |
| `frontend/src/components/SettingsModal/PinnedDocumentsEditor.tsx` | 37.67 / 3 / 10 | 37.38 / 3 / 11 | GRN |
| `frontend/src/components/SettingsModal/PinnedDocumentsSettings.tsx` | 33.07 / 18 / 32 | 28.58 / 20 / 34 | YLW |
| `frontend/src/components/SettingsModal/ReadAccessCreation.tsx` | New | 43.14 / 2 / 3 | GRN |
| `frontend/src/components/SettingsModal/ReadAccessTokens.tsx` | 25.25 / 17 / 44 | 21.93 / 21 / 47 | YLW |
| `frontend/src/components/routes/ProjectOverlays.tsx` | 30.81 / 7 / 14 | 29.40 / 10 / 14 | GRN |
| `frontend/src/components/routes/ProjectRouteHandler.tsx` | 19.29 / 25 / 38 | 18.39 / 26 / 39 | YLW |
| `frontend/src/components/routes/hooks/useSettingsIntent.ts` | New | 33.96 / 20 / 37 | YLW |
| `frontend/src/components/routes/hooks/useSettingsIntent.test.tsx` | New | 37.85 / 1 / 0 | GRN |
| `frontend/src/config/notifyConfigConsumers.ts` | New | 67.24 / 4 / 7 | GRN |
| `frontend/src/hooks/useBackendConfig.ts` | 32.40 / 13 / 35 | 35.43 / 9 / 22 | GRN |
| `frontend/src/styleguide/externalReferences.tsx` | 50.58 / 6 / 5 | 49.15 / 7 / 6 | GRN |
| `frontend/src/styleguide/settingsCases.tsx` | New | 65.68 / 1 / 0 | GRN |
| `frontend/src/components/SettingsWorkspace/AccentControl.tsx` | New | 31.69 / 21 / 20 | GRN |
| `frontend/src/components/SettingsWorkspace/catalog.ts` | New | 24.27 / 16 / 23 | YLW |
| `frontend/src/components/SettingsWorkspace/catalog.test.ts` | New | 43.30 / 1 / 0 | GRN |
| `frontend/src/components/SettingsWorkspace/focusBoundary.ts` | New | 55.12 / 10 / 9 | GRN |
| `frontend/src/components/SettingsWorkspace/FocusedEditor.tsx` | New | 47.63 / 10 / 9 | GRN |
| `frontend/src/components/SettingsWorkspace/index.tsx` | New | 24.13 / 38 / 48 | YLW |
| `frontend/src/components/SettingsWorkspace/readAccessOperations.ts` | New | 46.61 / 6 / 6 | GRN |
| `frontend/src/components/SettingsWorkspace/scalarSession.ts` | New | 26.46 / 31 / 43 | YLW |
| `frontend/src/components/SettingsWorkspace/scalarSession.test.ts` | New | 31.77 / 3 / 5 | GRN |
| `frontend/src/components/SettingsWorkspace/ScalarField.tsx` | New | 35.75 / 22 / 21 | GRN |
| `frontend/src/components/SettingsWorkspace/SettingRows.tsx` | New | 26.07 / 23 / 6 | GRN |
| `frontend/src/components/SettingsWorkspace/settingsPersistence.ts` | New | 41.97 / 9 / 13 | GRN |
| `frontend/src/components/SettingsWorkspace/SettingsNavigation.tsx` | New | 32.52 / 17 / 24 | GRN |
| `frontend/src/components/SettingsWorkspace/SharingEditor.tsx` | New | 43.05 / 5 / 6 | GRN |
| `frontend/src/components/SettingsWorkspace/SharingSettings.tsx` | New | 27.71 / 29 / 47 | YLW |
| `frontend/src/components/SettingsWorkspace/useBrowserPreferences.ts` | New | 40.01 / 8 / 13 | GRN |
| `frontend/src/components/SettingsWorkspace/useSettingsSession.ts` | New | 30.99 / 24 / 49 | YLW |
| `frontend/src/components/SettingsWorkspace/workspace.test.tsx` | New | 18.32 / 20 / 36 | YLW |
| `frontend/src/components/SettingsWorkspace/WorkspaceContent.tsx` | New | 35.16 / 6 / 9 | GRN |
| `frontend/src/components/SettingsWorkspace/useWorkspaceFocus.ts` | New | 47.11 / 17 / 14 | GRN |
| `tests/e2e/settings/workspace.spec.ts` | New | 21.45 / 11 / 22 | YLW |
| `tests/e2e/settings/build-identity.spec.ts` | 52.45 / 2 / 3 | 52.43 / 2 / 3 | GRN |
| `tests/e2e/ticket/type-icon-options.spec.ts` | 32.73 / 2 / 3 | 32.46 / 3 / 7 | GRN |
| `tests/e2e/sharing/read-access-journey.spec.ts` | 19.84 / 6 / 6 | 19.63 / 6 / 6 | YLW |
| `tests/e2e/ticket/reader-document-navigation.spec.ts` | 20.31 / 11 / 18 | 20.20 / 11 / 18 | YLW |
| `tests/e2e/utils/selectors.ts` | 17.36 / 3 / 4 | 16.98 / 3 / 4 | YLW |
| `frontend/src/components/SettingsWorkspace/focusBoundary.test.tsx` | New | 50.34 / 2 / 0 | GRN |

### Storage and boundary tooling metrics

All fourteen changed/new native storage/API and boundary-scanner TS paths are measured, including tests/support. Baseline metrics use unchanged original text snapshots under a scratch explicit configuration; this is syntax/complexity evidence, not a second runtime baseline. Existing ConfigManager and scanner RED debt remains bounded; both new production modules are green. No broader scanner/CLI refactor was attempted.

| Artifact | Baseline MI / CC / CoC | Final MI / CC / CoC | Zone |
| --- | --- | --- | --- |
| `scripts/check-boundary-validation.test.ts` | 37.15 / 1 / 0 | 35.12 / 2 / 3 | GRN |
| `scripts/check-boundary-validation.ts` | 1.94 / 131 / 398 | 1.08 / 136 / 409 | RED |
| `server/modules/system/SystemService.ts` | 32.81 / 19 / 26 | 30.79 / 21 / 28 | GRN |
| `server/modules/system/router.ts` | 19.97 / 18 / 34 | 18.16 / 21 / 40 | YLW |
| `server/services/config/adapters/GlobalConfigStorageAdapter.ts` | 46.54 / 4 / 4 | 45.89 / 4 / 4 | GRN |
| `server/services/config/adapters/UserConfigStorageAdapter.ts` | 47.15 / 4 / 4 | 46.47 / 4 / 4 | GRN |
| `server/services/config/selectorAccentMutation.ts` | New | 70.38 / 1 / 0 | GRN |
| `server/tests/api/selector-accent.test.ts` | New | 36.08 / 1 / 0 | GRN |
| `server/tests/mocks/shared/utils/configWriteCoordinator.ts` | New | 94.62 / 1 / 0 | GRN |
| `server/tests/services/config/SelectorStateMutation.test.ts` | New | 42.28 / 1 / 0 | GRN |
| `server/tests/services/config/adapters/StorageCoordination.test.ts` | New | 28.84 / 8 / 24 | GRN |
| `shared/tools/__tests__/config-cli.test.ts` | 36.37 / 1 / 0 | 33.00 / 1 / 0 | GRN |
| `shared/tools/config-cli.ts` | 15.63 / 57 / 86 | 15.42 / 57 / 86 | RED |
| `shared/utils/configWriteCoordinator.ts` | New | 51.11 / 5 / 5 | GRN |

The separate frontend guard fixture inventory remains green (MI 42.24 / CC 1 / CoC 0); it is data-driven policy evidence rather than production application logic.
