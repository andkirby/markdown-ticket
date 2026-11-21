# MDT-278 Settings design exploration

[Editable current design file](../mdt-current-project-scopes.fig) · [Audit, research and interaction proposal](../../docs/CRs/MDT-278/settings.design-review.md)

**Proposal for review; application implementation and canonical settings specs are unchanged.**

OpenPencil pages:

- **Settings · MDT-278 proposal** — 14 reference screens.
- **Settings · components & states** — shared controls, icon masters and consequential feedback states.
- **Settings · audit & directions** — current-design findings, product references, three alternatives and recommendation.

## Start here

[Appearance — Light](01.png) · [Same frame — Dark](01-dark.png) · [Search](02.png) · [Mobile](09.png) · [Research board](research.png) · [State board](states.png)

| Screen | Preview |
| --- | --- |
| 01 Appearance | [This-browser preferences](01.png) |
| 02 Search | [Results across categories, with scope and current values](02.png) |
| 03 Shared display | [Search return, highlighted setting, per-field Save](03.png) |
| 04 Project sharing | [Project scope, visibility choices and explicit Save](04.png) |
| 05 Board & navigation | [Pin rail, badges, card preview](05.png) |
| 06 Links & previews | [Human labels for owner-managed link settings](06.png) |
| 07 Access management | [Existing named access before creation](07.png) |
| 08 Reading | [Browser text size and owner-wide pin-editor entry](08.png) |
| 09 Mobile index | [Full category names and scope groups](09.png) |
| 10 Mobile search | [Search results with destination and scope](10.png) |
| 11 Mobile destination | [Back navigation, stacked controls and preview](11.png) |
| 12 Short viewport | [Inline validation, adjacent Save and navigation scrollbar](12.png) |
| 13 Discovery & updates | [System controls](13.png) |
| 14 Diagnostics | [Scope indicated per group](14.png) |

## Theme and components

Apply the existing **MDT semantic** variable mode **Light** or **Dark** to the outer screen frame. The saved screens default to Light. `01-dark.png` is the same Appearance frame exported after applying Dark, then restored to Light; it is not a separately painted theme.

Semantic colors, icon vector paints, available chrome typography metrics and radii are bound to existing document variables. New Settings search/navigation/switch and icon masters are linked; Save/Cancel reuse the existing Modal action component family. Inter is the interface face. Ticket-key preview text uses the available JetBrains Mono Medium face; the editor did not list a Semi Bold face for that family.

`build-artboards.mjs` produces authoring JSX for exploration. `finalize-design.js` applies the installed editor's icon-paint/font corrections and semantic modes within the three Settings pages only. Native IDs in inspection snapshots are transient; use names when resolving saved components. Generated JSX does not implement application behavior.

## Verification

- Visually reviewed desktop Appearance/Search/Shared display/Sharing, narrow index/search/board, short-height validation, research and state boards.
- Checked all 14 screens for text escaping its parent: no reported text-parent overflow before the final copy/paint corrections.
- Focused `color-contrast` and `min-text-size` checks: **0 errors, 0 warnings** across all three Settings pages in Light; **0 errors, 0 warnings** across all 14 primary frames in Dark.
- The Dark export was visually checked after imported icon paints were bound. Checked checkbox marks and preview font rendering after native master corrections.
- Static design verification does not establish live search, keyboard/focus, scrolling, save/persistence, permissions or overall accessibility compliance. Those require implementation checks after approval.

Research uses primary [VS Code](https://code.visualstudio.com/docs/configure/settings), [Notion](https://www.notion.com/en-gb/help/workspace-settings), and [Linear](https://linear.app/docs/account-preferences) documentation. The scope-grouped sidebar recommendation is a design inference for MDT.
