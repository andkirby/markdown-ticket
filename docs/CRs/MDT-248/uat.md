# UAT Refinement Brief

## Objective

Round 20 — 2026-11-09. Apply the user-approved hybrid document navigation with a focused pinned-tabs settings editor, readable short labels and trailing-tab overflow. This is same-ticket MDT-248 refinement. Prior r19 closure and subsequent fixes remain historical evidence in tests.md and CR Section 8; they do not verify r20. Runtime changes and automated proof are recorded below; human acceptance is pending.

## Approved Changes

- Restore one-click document shortcuts: Main plus globally configured ordered paths, optional short labels and one temporary current-file slot. Hide absent files without placeholders.
- Add Settings > Appearance > Ticket reader > Pinned ticket documents. Add/Remove/drag handles/Up/Down, optional short labels, preview, staged Restore defaults, Save and Cancel. Use one owner-wide user.toml setting across projects, not per-ticket pin storage. Default requirements.md/tasks.md/uat.md; empty optional pins is valid.
- Keep standard font size. Use short labels or bounded ellipsis, then hide complete trailing optional tabs while preserving leading configured order. Current and All documents stay reachable; no extra toolbar band, wrap or horizontal rail scrolling. Narrow other-ticket identity may move onto the path line.
- Replace the small title dropdown with a reader-centred All documents navigator and full-height sheet at constrained sizes, reusing owner-scoped hierarchy/search, recognisable names, pane markers and separately focusable opposite-pane actions. No global ticket search or third pane.
- A Main-only ticket gets static identity and a direct current-file opposite-pane action without tabs/selector. Repository documents retain document mode without ticket navigation.
- Settings-wide redesign is separate MDT-278; no registry rewrite/dependency on MDT-238. MDT-267's responsive picker work is absorbed into this navigator rather than implemented independently.

## Changed Requirement IDs

Refine in place BR-1.13, BR-1.15, BR-1.22 and C3. Add BR-1.27, BR-1.28, BR-1.29, C9, Edge-9 and Edge-10. Preserve all prior requirement IDs and source/history/promotion/read-policy constraints. No strict requirement lock was requested.

## Affected Downstream Trace

Add settings, save-failure/return, ordered-overflow, scoped navigator, single-file and constrained-space scenarios. New configuration/editor/store/shortcut/navigator obligations and test plans connect TASK-24–TASK-26 to concrete runtime/test/doc owners. Existing toolbar/picker scenarios and obligations are refined for All documents without changing ordinary source-pane versus opposite-pane semantics.

## Execution Slices

1. TASK-24: user config contract and persistence through existing config seams; dedicated Settings editor/effective store/context return. Direct owners: domain app-config/config-management, UserConfigStorageAdapter, system router, PinnedDocumentsSettings/SettingsModal, readerPinnedDocuments/useBackendConfig and route overlay entry. GREEN: pin-settings/save-failure/return scenarios and config/storage/editor/settings test plans.
2. TASK-25: shared shortcuts, label compression/tail removal, responsive full navigator and single-file/repository composition. Direct owners: ReaderDocumentNavigation/readerDocumentShortcuts, ReaderPaneToolbar, TicketDocumentPicker/helpers, main/reference composition and reader CSS. GREEN: overflow/source-scope/simplification/constrained-space scenarios and shortcut/navigator/customization test plans.
3. TASK-26: actual-component styleguide, canonical/config inventory reconciliation and affected regression closure. Direct owners: readerToolbars/case model, reader-document-navigation browser tests/selectors and canonical reader/settings/config docs. GREEN: toolbar_styleguide_cases, full customization/UX gates and retained source/history/outline/promotion/frontmatter checks.

One editing owner per slice. Execute dependencies sequentially. tasks.md lists direct artifacts and each GREEN gate; canonical task bundles provide the closure packet.

## Validation

Specification validation completed: requirements, BDD, architecture, tests and tasks each report zero canonical issues; all stage projections were rendered. Seven new Wireloom states parsed and rendered successfully (structural validation only). Scoped whitespace validation passed.

R20 runtime verification — 2026-11-10:

| Check | Observed result |
| --- | --- |
| New reader navigation journeys + existing side-pane regressions | Final consolidated gate: 50 passed, zero retries/skips; the reference-lifetime regression also passed 3 isolated repeats. |
| Full frontend unit suite (`bun run fe:test`) | 1,388 passed, zero failures |
| Domain config/app tests (`jest --runInBand --testPathPattern=reader-pins\|app-config\|config-management`) | 67 passed / 6 suites |
| Server selector/storage/config API tests | 38 passed / 3 suites |
| Owner-only config policy | 4 passed / 1 suite; no ACL widening |
| `bun run build:all` | Passed: domain/shared/server/MCP/CLI/cloud/frontend and bundled styleguide |
| `bun run validate:ts` | Passed across all 4 changed projects; no skipped project |
| Scoped ESLint | Frontend 40, server 4 and domain 6 files passed, zero warnings |
| Metrics | No new frontend module in the red zone; existing large reader/Settings hosts remain existing debt |
| Canonical trace | All five stages validate with zero issues and are rendered |

The browser command used the standard `bun run test:e2e --` wrapper with `tests/e2e/ticket/reader-document-navigation.spec.ts tests/e2e/ticket/side-doc-pane.spec.ts --retries=0`. Its per-run configuration retained the wrapper's isolated backend and ran Vite directly so styleguide build activity could not reload an active reader. Framed/fullscreen, split/compact, owner identity, source-local navigation, copy, outline, promotion, frontmatter and history regressions all remain asserted. Magnification proof uses CSS zoom at 80%/125%; it is not a claim of OS-level zoom coverage.

Early runs exposed and corrected native pin drag cancellation by the board's HTML5 backend, unequal toolbar heights, a pending-tree transient that closed the navigator, and geometric animation during sheet resize. One overlapping build/test run was invalidated by deleted/rebuilt package outputs; the reported unit and browser results come from stable reruns. The first consolidated evidence run later reported 48 passes and one 60-second timeout in the existing repository-main ticket-reference journey. Three isolated repeats with tracing passed (3/3, no retries); the repository-reference timeout did not reproduce. Retain that timeout in the evidence history and require a fresh clean consolidated run before completion review. A subsequent project-history run revealed stale mixed-project requests, despite five isolated visual replays passing. The strengthened request-level assertion reproduced the defect RED. A follow-up promotion trace exposed the reference remounting during the newly-qualified main pending state. Keeping it mounted within the same project and keyed across project changes passes three project-history plus three promotion replays. The promotion fixture now waits for its body and proves the assigned 120px position actually holds before closing main; the restored-scroll assertion is unchanged. Route-qualified metadata plus a project/ticket-qualified main snapshot now pass two source-isolation units and three browser repeats with zero mixed requests. A combined four-suite server invocation also once returned an unexpected 501 for a selector request. The verification contract now runs the selector/storage/config group (38 tests) and owner-only policy (4 tests) in separate Jest processes; both passed independently with all original assertions. The selector fixture now requests Connection: close so its short-lived Supertest listeners do not reuse pooled sockets after port reassignment. All original status/payload assertions remain; 20 consecutive 38-test replays pass. The exact lower-level transport cause is unconfirmed and the failed evidence is retained. Existing assertions were moved from the old title trigger to the current source identity, and each regression test resets pin configuration to avoid cross-test label contamination. No meaningful history/read-policy assertions were removed.

One source-fix evidence capture was invalidated by concurrent unrelated MDT-278 document creation; the replacement baseline preserves that work. The final visual check caught the shared folder-arrow size rule being removed with obsolete popover CSS. A new styleguide geometry assertion reproduced the oversized icon (902px rather than 16px); restoring the shared rule and the standard row target passes all eight new reader journeys, and the rendered navigator was inspected.

The exact keyboard reading-position assertion also reproduced a 160px → 204px native scroll-anchoring change during split reflow. With focus established before the offset, disabling anchoring in both scroll owners passes 3/3 keyboard replays with the original exact 160px assertion. No reading-position assertion was weakened.

The source fix also has an immutable two-test RED capture and three GREEN browser replays with zero mixed-source requests.

Independent completion review identified PV-1: the viewer's earlier loading guard still removed the reference subtree before its source-preservation logic could run. A controlled delayed-main-response test reproduced the disconnected reference DOM node RED. The guard now permits the qualified reference session and gates the unqualified main body. The same test passes, including the original DOM identity, expanded Frontmatter and focus assertions; three further isolated repeats pass. The immutable RED and focused GREEN captures are retained alongside the final content-bound proof. The fresh independent review passes all 13 checked requirements with no remaining issues. Human acceptance is separate.

Final deterministic run: `.git/mdt/evidence/MDT-248/runs/20261110T194239.475570Z-45fb1945.json`, verdict `pass`; all 18 commands exited zero. Reviewed envelope: `.git/mdt/evidence/MDT-248/envelopes/20261110-r20-pv1-abd62477.json`. These immutable local artifacts bind the reviewed pre-commit implementation snapshot; the final documentation-only closure records their results. Git hooks passed and committed runtime content matches that snapshot.

The first domain, navigator and styleguide expectations have immutable RED captures under `.git/mdt/evidence/MDT-248/before/`. Original per-slice plans remain historical; final closure uses a fresh content-bound verification plan after supporting-owner/trace reconciliation. The TASK-26 draft required refresh because its test baseline changed between capture and sealing; no replacement RED result is invented. Deterministic final proof and read-only completion review are separate gates, not user acceptance.

Human acceptance remains pending. Keep the ticket In Progress until the user accepts the resulting reader. MDT-267 is absorbed by this replacement; MDT-268 table work and MDT-278 Settings redesign remain separate. Unrelated board-filter/design/idea/STYLING work is preserved. No live development server was restarted or remote push performed.

## Watchlist

- Preserve unrelated work, source-qualified histories/read policy, single scroll owners, copy/fragment/frontmatter/outline and existing modal close scopes.
- One saved config authority; successful Save updates current-browser pane consumers without navigation. Other browsers load the persisted config normally; no new live cross-browser push claim.
- Explicit empty pins must not reset to defaults. Missing current-ticket files are not invalid global configuration. Root Main is built in, not a user-configured filename or accumulated open tab.
- Do not reduce fonts or silently invent abbreviations. Hidden tabs are a configured leading-prefix overflow, with one visible current-file exception. Keep owner identity legible at the 340px pane floor.
- Restore focus/reading context when Settings closes; no nested navigator/dialog stack and no implicit save on Close/Escape. Generic Advanced must not render a duplicate editor.
- Temporary image mockups are explanatory only; canonical surface contracts and actual-component styleguide govern implementation. Broad Settings redesign stays with MDT-278.
