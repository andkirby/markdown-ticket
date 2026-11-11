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

## Validation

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

TASK-27 remains in progress. The changes are committed on user request with native held-drag acceptance and the final deterministic/independent completion verdict still pending. R20 proof remains historical in tests.md and Git, with its immutable evidence references. The final isolated attempt also stalled and was interrupted; its owned wrapper performed teardown. Next: complete the corrected native held-drag/drop/cancel browser check in a stable runtime, inspect its captured preview and finish the remaining reader regression/completion gate.

## Watchlist

- Cancelling a drag does not stage/save the tentative order; existing edited values remain attached to stable row IDs.
- Repeated activation during a pending fetch must not clear that original pending state prematurely. Content completion remains the only authority to finish the original load.
- Keep standard input affordance, accessible labels, keyboard reorder and light/dark focus/hover/press states. No added animation beyond the requested live drag feedback.
- Preserve source ownership, both histories, independent scroll/focus/disclosure and all prior comparison/promotion/read-policy regressions.
- Preserve unrelated Settings/board/idea/STYLING edits. Do not restart live development servers or push.
