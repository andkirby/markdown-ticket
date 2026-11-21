# MDT-278 Settings workspace

[Current editable file](../mdt-current-project-scopes.fig) · [Composition](../../docs/design/surfaces/settings.spec.md) · [Interactions](../../docs/design/surfaces/settings.interactions.md) · [Architecture proposal](../../docs/CRs/MDT-278/settings.architecture-proposal.md) · [Audit and research](../../docs/CRs/MDT-278/settings.design-review.md)

Accepted design snapshot from 2026-11-10: searchable task categories, ordinary automatic saving and focused compound editors. The runtime implementation was subsequently committed as `347c34cb`; see [implementation results](../../docs/CRs/MDT-278/result.md). This directory owns visual authoring and static design evidence.

OpenPencil pages:

- **Settings · MDT-278 proposal** — 17 desktop, mobile and editor references.
- **Settings · components & states** — reusable navigation/search/controls and saving/error feedback.
- **Settings · audit & directions** — research synthesis and architecture ownership.

## Review

[Appearance Light](02.png) · [Same frame Dark](02-dark.png) · [Search](08.png) · [Mobile](10.png) · [Pin dialog](13.png) · [Architecture board](architecture.png)

| Frame | Preview |
| --- | --- |
| 01 General | [Browser defaults and owner-wide project selector](01.png) |
| 02 Appearance | [Theme, personal color and ticket identity](02.png) |
| 03 Board & reading | [Browser preferences and pin editor entry](03.png) |
| 04 Links & previews | [Owner-wide controls with ordinary autosave](04.png) |
| 05 Projects | [Captured project, saved sharing summary and explicit actions](05.png) |
| 06 Access | [Existing named grants before creation](06.png) |
| 07 System | [Discovery, updates and troubleshooting](07.png) |
| 08 Search | [Cross-category results open the canonical setting](08.png) |
| 09 Mobile index | [Full category names](09.png) |
| 10 Mobile General | [Stacked fields with scope](10.png) |
| 11 Mobile search | [Readable results and scope filter](11.png) |
| 12 Color popover | [Immediate presets and valid hex commit](12.png) |
| 13 Pin dialog | [Complete ordered draft, Cancel / Apply](13.png) |
| 14 Sharing dialog | [Captured project and explicit Apply](14.png) |
| 15 Access dialog | [Name, project search, expiry and Create](15.png) |
| 16 Short viewport | [Invalid draft and retained confirmed value](16.png) |
| 17 Mobile pin editor | [Scrolling body with fixed Cancel / Apply](17.png) |

[Feedback states](states.png) · [Research synthesis](research.png) · [Architecture](architecture.png)

## Theme and reusable components

Use **Apply variable mode → MDT semantic → Light / Dark** on an outer frame. Saved scenes default to Light. Dark exports were made from the same frames by applying Dark, then restoring Light. There are no independently painted dark screens. Palette swatches represent actual color values and remain constant.

Semantic UI colors, vector icon paints, chrome typography metrics and radii use document variables. Navigation/search/switch instances share native masters. Compound actions reuse the existing Modal action family with Apply/Create labels. Inter is the interface face; ticket-key fixtures use the installed JetBrains Mono Medium.

## Authoring ownership

`build-artboards.mjs` delegates to `source/build.mjs`. Modules separate primitives, controls, presentation catalog, shell, screens, focused editors, assets and review boards. Build with `bun designs/settings-278/build-artboards.mjs`; manifests identify current frames by stable names. Generated JSX is design authoring input, not application behavior.

`jsx/arrange.js` is generated from those manifests. `finalize-design.js` applies semantic modes and installed-editor icon/font corrections only within the three Settings pages. IDs change after save; resolve by name. Superseded first-round previews and authoring inputs are in `archive/round-1/`.

## Static verification

- Visually checked desktop Appearance/search, color popover, pin/sharing/access dialogs, narrow General/search/pin editor, short-height validation, feedback and architecture boards.
- Focused `color-contrast` and `min-text-size` lint: **0 errors, 0 warnings** on all three Settings pages in both Light and Dark.
- Text-parent overflow: **0 findings** on all three Settings pages. Top-level primary frames: **0 sibling-overlap findings**.
- Applied Dark to the existing semantic collection and visually checked the Appearance export; restored Light before saving.
- Reopened the saved file through the CLI for the 17-frame inventory; see [saved verification](saved-verification.json).

These checks do not establish executable search, keyboard/focus, scrolling, permissions, persistence or overall accessibility compliance. Runtime gates are owned by the architecture proposal. No application code or live settings values were changed.
