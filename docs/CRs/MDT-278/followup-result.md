# MDT-278 Settings search follow-up

The accepted search layout is implemented in `feat/mdt-278-settings-review`, based on `4760e618`. The [original result](result.md) records the earlier workspace and persistence delivery.

## Delivered behavior

- Search stays above independently scrolling content. Results fill the bounded main column and include the label, help, category, scope and confirmed value or availability. On desktop, categories remain visible.
- A result opens its canonical control or editor. Back to results restores query, scope, active match, scroll and search focus. Clearing search restores the prior category or narrow-screen category index.
- Closing standalone Settings returns focus to its launcher, including after reopening with a retained search.
- The search uses the permitted catalog, with valid active-descendant references for keyboard navigation. Scalar Boolean summaries use On and Off. The browser journey dismisses the focused pin editor before returning to results.

## Verification

Against the baseline, six layout and interaction cases failed and standalone launcher focus passed. The launcher-focus case also reproduced the regression the independent review found in the first candidate before the fix.

| Command | Result |
| --- | --- |
| `bun run test:e2e -- tests/e2e/settings/search-layout.spec.ts tests/e2e/settings/workspace.spec.ts` | 17 passed in Chromium, including eight search cases and nine existing workspace journeys |
| `bun run fe:test` | 1,615 passed |
| `bun run build:all` | Passed |
| `bun run validate:ts` | Passed across five frontend files and the browser spec |
| Scoped ESLint, semantic class check, frontend module graph and strict Spec Trace validation | Passed |

The browser suite captures Light and Dark screenshots and tests persistent search at 320, 390 and 1100 pixels. The pre-commit review caught two defects. Chromium reproduced both and verified that clearing search restores the 390-pixel category index and that keyboard focus rings fit inside the desktop category scroller. The reviewer accepted both fixes.

## Owner reconciliation

The [Settings spec](../../design/surfaces/settings.spec.md) and [interactions](../../design/surfaces/settings.interactions.md) now describe the main-area results, scroll ownership and category restoration. The [technical debt review](debt.md) records the integration scope.
