# Tasks: MDT-179

2026-11-03: authorized implementation; execute sequentially, preserving existing IDs. Prior scaffolding is preservation work, not new implementation. Backend cache is separate Proposed MDT-275.

## Shared reader

TASK-8 owns shared retained acquisition; TASK-7 owns local matching; TASK-1/3/6 preserve schemas/query/access contracts. TASK-2/4/5 integrate scope, rows, routing and browser acceptance.

Creates: frontend/src/types/document.ts; frontend/src/services/documents/DocumentTreeReader.ts; frontend/src/services/documents/DocumentTreeReader.test.ts; frontend/src/hooks/useDocumentTree.ts; frontend/src/components/DocumentsView/DocumentTreeProvider.tsx; frontend/src/components/QuickSearch/DocumentSearchState.tsx; frontend/src/hooks/useDocumentSearch.ts; tests/e2e/quick-search/documents.spec.ts.

Modifies: frontend/src/App.tsx (provider composition only); frontend/src/utils/documentExistenceCache.ts; frontend/src/auth/AuthSessionContext.ts; frontend/src/auth/AuthSessionProvider.tsx; frontend/src/components/DocumentsView/FileTree.tsx (type reexport); frontend/src/components/DocumentsView/DocumentsLayout.tsx; frontend/src/components/QuickSearch/{QuickSearchModal,QuickSearchResults,QuickSearchInput,DocumentResultRow,SearchScopeBar}.tsx; frontend/src/components/routes/ProjectOverlays.tsx; tests/e2e/utils/selectors.ts; docs/design/surfaces/quick-search.spec.md; docs/design/surfaces/quick-search.interactions.md; docs/design/surfaces/documents-view-navigation.spec.md; current MDT-179 workflow docs and ticket body.

Deletes: none. Backend source and API contracts unchanged. Preserve unrelated ticket/source changes; inspect dirty target diffs before edits.

Makes GREEN: TEST-retained-document-tree; TEST-document-discovery; TEST-document-lifecycle; TEST-document-palette and their canonical scenarios. Existing MDT-136 and Documents behavior must remain green. Bundles: spec-trace bundle MDT-179 TASK-8 and TASK-7/5 for exact trace ownership.

Verify: bun test --isolate frontend/src/services/documents/DocumentTreeReader.test.ts; bun run test:e2e -- tests/e2e/quick-search/documents.spec.ts tests/e2e/quick-search/uat.spec.ts; bun run validate:ts; bun run build; scoped lint and frontend metric gate.

Observe: browser rows open the exact document; return/reopen and both consumers share a loaded tree; events/reconnect/access changes do not revive stale rows. Record exact commands and counts in uat.md. Seal verifier baseline before product edits; independent read-only completion review follows deterministic proof.

- [x] Shared reader, matching and palette integration verified.
- [x] UAT and regression evidence recorded; trace strict green.
- [x] Independent review passed; commit scope verified and prepared.

## Preservation harness and identity refinement

Modifies additionally: frontend/src/components/QuickSearch/__tests__/QuickSearchModal.keyboard.test.tsx; frontend/src/components/QuickSearch/__tests__/QuickSearchResults.test.tsx; frontend/src/components/QuickSearch/__tests__/SearchScopeBar.test.tsx. These preserve existing assertions with the required providers, actual file type and visible fourth tab. Shared ID/code registration and metadata-refresh viewer retention belong to TASK-8. No new backend cache or independent frontend fetch remains.

### Task 1: Preserve schemas and representation
### Task 2: Enable Documents with existing keyboard controls
### Task 3: Preserve ticket/project location policy
### Task 4: Render grouped document rows and isolated states
### Task 5: Integrate exact selection/routing and acceptance
### Task 6: Verify reused endpoint/eligibility contracts
### Task 7: Match current-project filename/title metadata
### Task 8: Share bounded retained discovery and identity

UAT preservation correction in TASK-8: serialize existing DocumentsLayout favorite writes and reconcile only the latest pending intent. Add a deterministic held-first-save browser regression in the owned documents.spec.ts. No backend or favorite API contract changes.

TASK-8 additionally modifies tests/e2e/documents/favs.spec.ts to await and assert the final successful favorite save before its existing reload assertions. No existing persistence/navigation assertion is removed.

Independent-review backtrack, TASK-8: stable IDs are the only discovery/cache identity; remove alias merging. The legacy code-based index resolves through the visible-project code registry. Modify additionally frontend/src/utils/documentExistenceCache.test.ts and rename its timestamp hook parameter/documentation to projectCode in frontend/src/hooks/useDocumentFileTimestamps.ts (callers already supply codes). Strengthen identity tests and register the project list from the existing palette integration.

Commit hygiene: untrack the five legacy generated *.trace.md views and .tasks-status.yaml while retaining local files, per docs/MDT_WORKING_STATE_FILES.md. Canonical trace JSON/baseline and human workflow documents remain tracked.

## UAT 2026-11-09: TASK-9 visible project discovery

Objective: All and Projects discover the same visible projects regardless of ticket location.

Modifies: frontend/src/components/QuickSearch/QuickSearchModal.tsx; frontend/src/components/QuickSearch/__tests__/QuickSearchModal.keyboard.test.tsx; tests/e2e/quick-search/uat.spec.ts; docs/design/surfaces/quick-search.spec.md; docs/design/surfaces/quick-search.interactions.md; current MDT-179 workflow docs/ticket and canonical trace store/requirements lock. Creates/deletes: none. Preserve the pre-existing unrelated dirty paths.

Makes GREEN: all_visible_projects_discoverable, TEST-visible-project-discovery. Canonical TASK-9 owns the existing modal, keyboard-test and new UAT artifact.

Verify: bun test --isolate frontend/src/components/QuickSearch/__tests__/QuickSearchModal.keyboard.test.tsx; bun run test:e2e -- tests/e2e/quick-search/uat.spec.ts -g "MDT-179 All discovers"; then scoped-search and quick-search browser regression, affected units, validate:ts, build and scoped ESLint.

Observe: SMFL, smf and smart fl show Smart Flyer from another current project with All projects off; click/Enter open SMFL; toggling ticket location affects tickets only.

- [x] Project discovery regression and acceptance verified.

TASK-9 preservation amendment: additionally modify tests/e2e/quick-search/modal.spec.ts and tests/e2e/quick-search/external-references.spec.ts, selecting Tickets for their existing ticket-only no-match assertions. Own ART-search-modal-e2e and ART-search-external-e2e. First implementation evidence records the product change and 60/62 broad browser result; the follow-up plan captures these two assertions RED before their scope correction, then verifies the full browser suite.
