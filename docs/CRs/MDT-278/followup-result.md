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

## UAT preview and project context

The [UAT brief](uat.md) covers the refinement on baseline `0547b2cd`. Appearance groups card, identity and color controls with a production ticket card and project chip. Board & reading uses the reader's prose density classes. The link lab runs the existing recognition code on local examples, including simulated hover and missing-reference states.

Settings now offers one Close command. Editing a project opens the existing form above Settings, suspends the workspace and restores the edit trigger after Cancel, Discard or Save. Project details summarizes visibility, and Manage access takes the same selection to the sharing and named-access controls.

- The four UAT cases failed against the baseline. The candidate passed all 23 Settings Chromium checks, including the real update of the selected project and return to its Settings view.
- The full frontend suite passed all 1,615 tests. The full build, changed TypeScript, scoped ESLint, semantic-class checks, the frontend module graph and strict Spec Trace validation also passed.
- The modal remained below the red threshold. SettingsWorkspace cyclomatic and cognitive complexity fell from 49/68 to 45/58. The existing project form's complexity stayed at 23/54.

### Appearance by use

Appearance now has a Project navigation section with production project card and chip samples, and a Ticket cards section with the board card sample. One accent target and the existing color controls drive both project samples.

The updated Appearance case failed against the combined layout. It passed in the 54-case Settings and project selector run, which includes two accent preservation checks. The focused frontend suite passed 115 tests. The production build and all three live samples passed at desktop width and 390 pixels. The older accent journey that assumes Settings opens in Appearance also fails on the prior build, which opens General.

### Searchable project color picker

Appearance uses the shared project matcher for name and code filtering. The picker, color editor and previews read accents from the existing Settings session, including saved colors for projects whose editor has not opened yet. The Settings browser case verifies name and code search, swatches, keyboard selection, focus return and live updates after a color is saved.

All 23 Settings browser checks and 40 focused frontend tests passed. The built dropdown kept the highlighted option in view in a 42-project list at 1280 and 390 pixels.

The visual follow-up removed horizontal overflow from long project names and matched dropdown rows to Settings typography. The production ticket preview now keeps board badge sizing and renders its sample references without actions. The 27 Settings and external-reference browser checks passed, including a direct comparison to a narrow board card. The rebuilt 42-project dropdown had zero horizontal overflow at 320, 390 and 1280 pixels.

The typography follow-up assigns JetBrains Mono to ticket identity and uses standard badge typography for relationship, epic and external-reference labels. Chromium confirmed the rendered font on the board and in the rebuilt preview at 390 and 1280 pixels. All 30 targeted browser checks passed.
