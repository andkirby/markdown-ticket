# MDT-288 document workspace refactor plan

Baseline: `5e0619b7`, 2026-11-18. User authorized the complete MDT-287/288/289/278 list, with a Codex teammate delivering links and then reader work. Root owns Documents and Settings, reviews delivery, and serializes commits. This ticket remains a single workspace outcome with several implementation tasks.

## Decision and boundaries

Decision: execute after characterization corrections pass. Shared unchanged-source baseline: `bun run fe:test` passes 1,477 tests, zero failed, 3,361 assertions / 145 files. The combined 15-spec browser command recorded in `/tmp/mdt-refactor-list-evidence/browser-baseline.log` passes 91 and reproduces the two existing MDT-248 native pin-drag failures; no Documents failure. File-level metrics and initial dirty-file hashes are captured alongside it. No production mutation preceded that snapshot.

`ProjectView` remains the production caller. `useDocumentTree` / DocumentTreeReader owns eligible discovery and its single inventory; `useDocumentSelection` owns URL/selection/realtime transitions; `documentFilenameTabModel` owns grouping. Keep these contracts. Concrete maintenance cost: the host repeats tree traversals and nests filter/sort policy, while full-state favorite requests and multi-step path configuration commands share the rendering lifetime. FileTree repeats ancestry traversal. PathSelector mixes two asynchronous sources, draft projection and tree UI.

Use pure projections over the existing inventory and cohesive command/resource hooks, not a global tree/controller or another cache. Pure traversal/projection and favorite metadata policy are independently consumed; command hooks retain current endpoint, queue and optimistic/rollback semantics. Picker acquisition is qualified by project/open-component lifetime, and pure draft decoding/patch construction stays separate from requests. Layout, expansion, preference formats and JSX remain with their current views.

Characterize departed picker responses and structured configuration failure before moving code. Any reproduced defect is recorded as a correction, distinct from structural preservation. Do not change backend eligibility, APIs, URL/storage formats, auth policy, filename behavior, modal DOM or visual design.

## Mutation intent

Production modifications: `frontend/src/components/DocumentsView/{DocumentsLayout.tsx,FileTree.tsx,PathSelector.tsx}`.

Characterization follow-up: checking structured outcomes exposed an existing 500 (`Cannot resolve project-scope selector ... without a project path`) in the browser path-save journey. The config router already supports validated `?projectId=` context. Also modify `frontend/src/config/configApiClient.ts` to accept optional captured project identity, retaining existing two-argument/global requests; consume it only in the Documents command. Add `frontend/src/config/configApiClient.project.test.ts` and `tests/e2e/documents/path-configuration.spec.ts` for transport identity and persisted project fields/isolation; register the existing editable-field selectors in `tests/e2e/utils/selectors.ts`. No backend/API change is required.

Allowed cohesive colocated creates: `documentTreeTraversal.ts`, `documentTreeProjection.ts`, `documentFavorites.ts`, `useDocumentFavorites.ts`, `pathSelectionModel.ts`, `usePathSelection.ts`, `useDocumentConfiguration.ts`. Each must be consumed and outside RED; remove an unnecessary abstraction rather than retaining it for a metric.

Tests: new `PathSelector.lifecycle.test.tsx`, `DocumentsLayout.commands.test.tsx`, `documentTreeOperations.test.ts`, `useDocumentFavorites.test.tsx`; add meaningful transition cases within these files. Existing tests/specs remain intact.

Documentation impact: UPDATE_REQUIRED. Update `docs/CRs/MDT-162/architecture.md` (host/tree/picker module responsibilities), `docs/CRs/MDT-179/architecture.md` (favorite command authority), `docs/design/surfaces/documents-view-navigation.spec.md` (current internal owners) and `docs/design/surfaces/documents-path-selector.spec.md` (acquisition/draft/command lifetimes), retaining inherited user contracts. Read exact and semantic matches for DocumentsLayout, FileTree, favorites, filtering, configuration and picker; historical results remain historical.

Artifacts: this plan, `result.md`, ticket checklist. Raw logs/metrics/manifests stay under `/tmp/mdt-refactor-list-evidence/`. Preserve initial unrelated files exactly; Settings drafts may change later only within separately authorized MDT-278. No dependency installation, live server restart, deployment or push.

## Acceptance and verification

| Criterion | Evidence |
| --- | --- |
| AC-1 | Caller/authority map, initial source/dirty manifest, baseline and exact paths above |
| AC-2 | Pure traversal/filter/sort/ancestry projections consumed by actual views; immutable-input and nested/missing/ordering tests |
| AC-3 | Favorite queue/latest-intent/rollback/project/access cases; configuration payload/order and structured failure tests; current preference formats retained |
| AC-4 | Existing FileTree, favorites, recents, selection and browser reveal/filter/locate/collapse/copy journeys; JSX/source comparison |
| AC-5 | Real picker delayed A/B responses, config decoding/draft patch/error; command success/failure/departed completion and cancellation coverage |
| AC-6 | Existing selection/discovery/model owners retained; full owning frontend and combined browser baseline/final parity, no assertion suppression |
| AC-7 | Combined metrics/red inventory for every changed/new artifact, lint/types including excluded new tests, graph/fixtures, full build and owner-doc validation |

Focused command: `bun test --isolate --timeout 60000 frontend/src/components/DocumentsView`. Shared final gates: `bun run fe:test`, the same 15 browser specs, `bun run build:all`, `bun run validate:ts:all`, test-inclusive TypeScript, `bun run lint:frontend`, `bun run check:frontend:modules`, `bun run test:frontend:modules`, `bun run check:modules`, `bun run knip` (two inherited findings recorded separately), and `ts-metrics --json --all frontend/src`. Builds and graph/type scans run sequentially to avoid generated-output cleaning races. Compare changed/new modules together and report retained host debt without claiming runtime speed improvements.
