# UAT Refinement Brief

## Objective

Round 21 — 2026-11-10. Correct three acceptance issues in the delivered r20 reader: missing drag feedback before drop, repeated active-tab activation leaving main content loading, and oversized pin-editor rows. These remain MDT-248; broad Settings redesign stays MDT-278. Human acceptance remains pending.

## Approved Changes

- Show the entire dragged pin row under the pointer, with a dimmed tentative insertion position and live order preview while held. Drop stages the move; cancellation restores the prior draft. Retain Up/Down and atomic Save.
- Activating the current canonical file is idempotent, both loaded and during its original fetch. No new pending cover, request, URL/history transition or reading-position reset. Apply to both pane entry points and navigator rows.
- Move Document path / Short label (optional) into placeholders with stable accessible names. Replace nested row boxes with one grouped list frame/separators and standard bordered inputs/focus states. Use the production view in the styleguide.

## Changed Requirement IDs

Refine BR-1.27 and BR-1.28 in place; retain C2/C3/C8/C9. Refine reader_pinned_documents_drag_reorder and add reader_current_shortcut_is_idempotent. No requirements removed or strict baseline lock requested.

## Affected Downstream Trace

OBL-reader-r21-acceptance connects existing main selected-path authority and pin-editor view/CSS to a local drag-preview helper, focused owner units and the current browser suite. TEST-reader-current-selection adds loaded/pending reactivation coverage. Existing editor and navigation test plans remain GREEN targets.

## Execution Slices

TASK-27 is one sequential owner: useTicketDocumentNavigation, PinnedDocumentsEditor/usePinnedDocumentDrag, settings.css, editor/navigation units and reader-document-navigation.spec.ts; update shared surface contracts and current workflow docs. GREEN: reader_current_shortcut_is_idempotent, reader_pinned_documents_drag_reorder, TEST-reader-current-selection, TEST-reader-pins-editor and TEST-reader-navigation-customization. No persistence/API/permission changes or MDT-278 shell redesign.

## Current technical continuation — 2026-11-18

Continue the same approved r21/TASK-27 after the MDT-287/288/289/278 deliveries; no new round or requirement IDs. Baseline ceca1786 freshly reproduced both native drag failures. The native event trace identified a newly entered row after live preview that had no entry admission before release; the other failure delivered drop but never moved past a half-pixel midpoint. The bounded fix adds private-transaction dragenter admission and integer-pixel midpoint comparison through the existing hook. Settings retains the sole staged draft and accepted Apply/Cancel/reader-return integration.

| Check | Result |
| --- | --- |
| Existing editor-owner suite + new focused editor regressions | 15 passed / 0 failed, 75 assertions; original suite/assertions unchanged |
| Final regression cases against original ceca1786 production copies | 2 passed / 3 failed at entry admission and both midpoint directions; preservation cases pass |
| Native held/drop/Escape and dragTo/Apply | 2 passed / 0 failed before readiness refinements; final three-repeat run 6 passed / 0 failed |
| Reader navigation + reference + Settings workspace browser journeys | 61 passed / 0 failed, workers=1; existing source/focus/dual-scroll, failure/retry, keyboard and production styleguide assertions retained |
| Changed production/new unit/browser types | Passed with explicit test-inclusive frontend and DOM-capable browser configs |
| Scoped production/new-unit lint, semantic classes and CSS parsing | Passed; existing browser-file forced-lint debt is unchanged (18 → 18) and remains outside the repository's configured lint scope |
| Existing canonical trace, all stages | Passed with zero issues; no trace store, requirement ID or lock mutation |

Held screenshots and native event traces were inspected; screenshot evidence shows tentative whole-row dimming/order and retained compact fields. The OS-composited native drag ghost and final visual acceptance remain the user's observation, not inferred from a headless page screenshot. See [drag-fix-result.md](drag-fix-result.md) for exact paths, commands, intermediate evidence, metrics and remaining root review/shared gates. No live user runtime restart, dependency install, deployment, staging or commit was performed by this teammate. Root retains ticket/task status and commits; MDT-248 is not closed by this record.

## Root technical acceptance — 2026-11-18

Root reviewed the exact patch and its original event/geometry evidence. Full frontend passes 1,591/0; all package/styleguide builds, changed and explicit test types, full frontend lint and the 417-module dependency scan pass. The independent affected browser run passes 61/61, including both formerly failing native drag cases. Standard trace validation passes without store/ID/lock mutation. TASK-27 technical checks are complete. Exact checks and review mapping are in [drag-fix-result.md](drag-fix-result.md).

User visual acceptance of the native drag image/interaction remains pending. MDT-248 remains In Progress. Known boundary, Knip and OpenAPI debt is scoped separately in MDT-290; these checks do not claim whole-repository readiness.

## Prior partial validation — 2026-11-11

Specification stages validate with zero issues and were rendered. Current results (2026-11-11):

| Check | Result |
| --- | --- |
| Original navigation suite + new active-selection units | 15 passed, zero failures; original test file is unchanged |
| Pin editor units | 10 passed, zero failures, including whole-row image, held order, cancellation and placeholders |
| Changed TypeScript | Passed, both changed projects |
| Frontend and bundled production styleguide build | Passed |
| Scoped frontend lint | Passed, zero warnings |
| Active-document browser regression | Passed in both panes and the navigator; URL, 160px/120px offsets and zero extra reads retained |
| Native held-drag browser regression | Incomplete: startup/page-load timeouts; the latest 180-second run stopped during page.goto before the drag assertion |

Early browser attempts could not finish Chromium/page setup under heavy host load. One run reached the held-drag assertion but the raw pointer fixture measured rows outside the visible Settings area. It now explicitly scrolls the final row into view before measuring pointer coordinates; no visual/order/cancel assertion was removed. The corrected fixture has not yet completed in a live browser. The alternative computer-use browser host is unavailable.

The focused unit command needed longer runner/async-query timing allowances on this host; all behavioral assertions are unchanged. An initial collision with an existing navigation test file was corrected: the original 13 cases are restored unchanged and the two new cases live separately in useTicketDocumentSelection.test.tsx. The earlier four-failure RED capture is historical under the initial filename; do not represent it as a fresh capture for the relocated file. A first post-change editor attempt also needed a setDragImage test-double method because Happy DOM leaves that browser method unimplemented. No production fallback or assertion was weakened for the test environment.

Historical TASK-27 status at that snapshot: changes were committed on user request while native held-drag acceptance and final deterministic/independent completion verdict remained pending. R20 proof remains historical in tests.md and Git, with its immutable evidence references. The final isolated attempt stalled and was interrupted; its owned wrapper performed teardown. Current technical continuation and remaining human/root acceptance are recorded above.

## Watchlist

- Cancelling a drag does not stage/save the tentative order; existing edited values remain attached to stable row IDs.
- Repeated activation during a pending fetch must not clear that original pending state prematurely. Content completion remains the only authority to finish the original load.
- Keep standard input affordance, accessible labels, keyboard reorder and light/dark focus/hover/press states. No added animation beyond the requested live drag feedback.
- Preserve source ownership, both histories, independent scroll/focus/disclosure and all prior comparison/promotion/read-policy regressions.
- Preserve unrelated Settings/board/idea/STYLING edits. Do not restart live development servers or push.
