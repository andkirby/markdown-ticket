# Shared Primitive Inventory

The catalog of global CSS classes in this project. **Curated by hand** — a human
writes the `Purpose` annotations — and kept accurate by a **nightly drift check**
that flags classes which appear in `@layer components` but not here (undocumented),
or here but not in CSS (orphaned).

**This is an inventory, not a rulebook.** For *how* to name and extract classes,
see [STYLING.md](STYLING.md). For *which ITCSS layer a file belongs in*, see
[ITCSS.md](ITCSS.md). For *what tokens exist*, see [THEME.md](THEME.md).

---

## Drift check

The nightly ITCSS task (02:00) reconciles this table against the actual
`@layer components` selectors in `frontend/src/`. Each entry's `Class` cell is the key. When
the check reports drift:

| Drift type | Meaning | Action |
|---|---|---|
| **Undocumented** | A class selector in `@layer components` that isn't listed here | Add a row (curate the Purpose) if it's a shared primitive; ignore if it's a one-off component-local class that doesn't belong in the shared inventory |
| **Orphaned** | A row here whose `Class` no longer exists in any CSS file | Remove the row, or fix the rename that orphaned it |

The check is advisory — it reports, it does not edit this file. Keeping the curation
human-owned preserves the annotations a script can't author.

---

## Buttons & forms

| Class | Purpose | File |
|-------|---------|------|
| `.btn`, `.btn-*` | Button variants | `styles/components/buttons.css` |
| `.input`, `.input-error` | Form inputs | `styles/components/forms.css` |
| `.label` | Form labels | `styles/components/forms.css` |

## Cards & layout

| Class | Purpose | File |
|-------|---------|------|
| `.card`, `.card-*` | Card structure | `styles/components/layout.css` |
| `.control-group`, `.control-group__item` | Joined segmented control cluster — flattens wrapped children into one visual silhouette via border-radius zeroing + margin collapse. The no-color object: owns structure only, inherits skin from children. | `styles/components/layout.css` |
| `.avatar`, `.avatar-*` | Avatar sizes | `styles/components/layout.css` |
| `.header`, `.header__*` | Sticky navigation bar | `components/Header/header.css` |
| `.board-container` | Kanban grid layout | `components/Column/column.css` |
| `.column`, `.column--over` | Board column + drop target | `components/Column/column.css` |
| `.column__header` | Column gradient header bar | `components/Column/column.css` |
| `.column__count` | Ticket count badge in header | `components/Column/column.css` |
| `.column-drop-zone` | Inner scrollable ticket list | `components/Column/column.css` |
| `.draggable-ticket`, `.draggable-ticket--*` | Drag wrapper states | `components/Column/column.css` |

## Badges & indicators

| Class | Purpose | File |
|-------|---------|------|
| `.badge`, `.badge[*]` | Ticket attribute badges (`data-status`/`data-priority`/`data-type` variants) | `components/Badge/badge.css` |
| `.badge__icon`, `.badge__icon--indicator` | Badge glyph; secondary indicators use 0.75em while retaining the shared badge gap | `components/Badge/badge.css` |
| `.priority-dot`, `.priority-dot[*]` | Card-only 8px priority dot | `components/Badge/badge.css` |
| `.ticket-code__type-icon[*]` | Key-line type glyph sizing + `--type-*` colors (MDT-244, opt-in) | `components/TicketCard/ticket.css` |
| `.status-dot`, `.status-dot--*` | Pulsing status dots | `styles/components/loading.css` |
| `.count-badge`, `.count-badge--*` | Count indicators | `styles/components/loading.css` |
| `.skeleton`, `.skeleton-*` | Loading placeholders | `styles/components/loading.css` |
| `.fav-star`, `.fav-star--*` | Favorite star indicator | `styles/entities/fav-star.css` |
| `.fav-star-btn`, `.fav-star-btn--*` | Star toggle button wrapper | `styles/entities/fav-star.css` |

## Overlays & menus

| Class | Purpose | File |
|-------|---------|------|
| `.dropdown`, `.dropdown-*` | Dropdown menus | `styles/components/overlays.css` |
| `.modal`, `.modal-*` | Modal dialogs | `components/ui/modal.css` |
| `.modal__headline` | Canonical modal `<h1>` title | `components/ui/modal.css` |
| `.tooltip`, `.tooltip-*` | Tooltips | `styles/components/overlays.css` |

## Project selector

| Class | Purpose | File |
|-------|---------|------|
| `.project-card`, `.project-card--*` | Project selector card (rail + panel) | `components/ProjectSelector/project-selector.css` |
| `.project-chip`, `.project-chip__*` | Compact project chip (rail inactive) | `components/ProjectSelector/project-selector.css` |
| `.project-launcher` | Panel launcher button | `components/ProjectSelector/project-selector.css` |
| `.project-chips-overlay`, `.project-chips-overlay__*` | Hover-revealed inactive chip strip (MDT-185) | `components/ProjectSelector/project-selector.css` |
| `.project-expand-hint` | Chevron hint on active card edge (MDT-185) | `components/ProjectSelector/project-selector.css` |
| `.project-search` | Panel search input | `components/ProjectSelector/project-selector.css` |
| `.project-lift` | Shared hover lift transition | `components/ProjectSelector/project-selector.css` |

## Search

| Class | Purpose | File |
|-------|---------|------|
| `.search-result`, `.search-result__*` | Quick search result items | `components/QuickSearch/quick-search.css` |
| `.search-results-list` | Result list container with dividers | `components/QuickSearch/quick-search.css` |
| `.search-section-header` | Section header in results | `components/QuickSearch/quick-search.css` |
| `.search-mode-badge` | Mode indicator pill (In: CODE) | `components/QuickSearch/quick-search.css` |
| `.search-skeleton-bar` | Loading skeleton bar | `components/QuickSearch/quick-search.css` |

## Ticket surfaces

| Class | Purpose | File |
|-------|---------|------|
| `.ticket-card`, `.ticket-card--invalid` | Ticket card surface + hover | `components/TicketCard/ticket.css` |
| `.ticket-card__title` | Ticket title typography | `components/TicketCard/ticket.css` |
| `.ticket-card--projected` | Cloud-projected stub (dashed border) | `components/TicketCard/ticket.css` |

## Settings & tabs

| Class | Purpose | File |
|-------|---------|------|
| `.settings-workspace__*`, `.settings-editor*` | Settings viewport workspace and focused editors | `components/SettingsWorkspace/workspace.css` |
| `.settings-*` | Shared setting controls and compatibility feature editors | `components/SettingsModal/settings.css` |
| `.tab`, `.tab__*`, `.tab--*` | Shared underline-tab object (every tab strip; also consumed by styleguide.html) | `styles/components/tabs.css` |
| `.checkbox` | Shared checkbox object — custom-drawn 16px, `--radius-xs` corner, primary checked fill (every checkbox input + prose task lists; also consumed by styleguide.html) | `styles/components/checkbox.css` |
| `.column-merge-checkbox` | Documented deviation — warning accent on merge-mode checkbox | `components/Column/column.css` |

## Reader pane toolbar

`ReaderPaneToolbar` + `.reader-pane-toolbar` own both reader navigation bands: history / document identity over source path / trailing actions. `.reader-pane-toolbar__button` is a 32px ghost action. `CopyPathButton variant="toolbar"` uses the same visible ghost states, and `ModalCloseButton` supplies the canonical close. Both panes use `TicketDocumentPicker`; its per-row directional transfer uses nested hover fill. See [toolbar contract](../../docs/design/surfaces/reader-pane-toolbar.spec.md) and [live cases](styleguide.html#reader-toolbar-cases).

Inline reader references: `ReferenceLink` owns native navigation plus a zero-flow labelled Open beside action for eligible ticket and repository references; `TicketReferenceLink` is its compatibility export. `DocumentDelivery.pane` selects right from main and left from reference, including icon placement. The floating button uses the primary/primary-foreground pair, visible hover/press/focus states and minimum 24px target. `useReferenceChipPlacement` keeps it above the source, clamps pane/viewport edges and flips below pinned chrome; resize/scroll subscriptions retain placement. A pseudo-element bridges the gap for pointer travel. Production styleguide cases exercise contrast, both directions, wrapping and clipped edges.

## Document metadata

Single-pane readers opt into `DocumentMetadata showSourcePath`: a full-width, truncating `CopyPathButton variant="path"` shares the in-flow timestamp row. Full path copying and ghost hover/focus/press/copied feedback reuse the shared control; split readers retain pinned toolbar paths. Unknown timestamps omit only the date when this option is active.

`DocumentMetadata` in `components/shared/` owns the in-flow right-aligned timestamp/sync block used by main reader, reference and Documents view. It composes `RelativeTimestamp`, whose Radix and native tooltips identify Updated at / Created at. Pass exact source dates and path; no parent-ticket fallback. `useDocumentFileTimestamps` reads repository metadata from the existing project document index. Unknown dates omit the block. Contract: [document metadata](../../docs/design/surfaces/document-metadata.spec.md).

## Reader pane switching and document outline (MDT-248 r19)

ReaderPaneSwitch is the shared compact Main / Reference control with aria-pressed state and document subtitles; it uses reader-pane-switch.css and the toolbar ghost action for Use reference as main. Runtime switching is based on measured reader-body width (689px floor), not browser breakpoints. ReaderDocumentOutline supplies an icon-only ListTree/Contents action in both pane headers. useDocumentOutline reads source-local rendered heading IDs and live changes; a transient searchable Popover closes on section selection and scrolls only that source. No floating ToC is mounted in the reader. Default Documents ToC keeps its separate owner. Contract: docs/design/surfaces/reader-document-outline.spec.md.

## Scrollbar presentation

| Class | Purpose | Source |
| --- | --- | --- |
| `.scroll-area` | Shared Radix root; caller owns bounded layout | components/ui/scroll-area.css |
| `.scroll-area__viewport` | Actual scrolling viewport; native bars suppressed by Radix | components/ui/scroll-area.css |
| `.scroll-area__viewport--shadow` | Existing optional internal shadow padding | components/ui/scroll-area.css |
| `.scroll-area__track` | Transparent vertical/horizontal interaction track | components/ui/scroll-area.css |
| `.scroll-area__thumb` | Rounded theme-aware board-standard thumb | components/ui/scroll-area.css |

Native scrolling uses the same tokens globally through styles/scrollbars.css; it needs no per-surface class. Existing hidden-scrollbar strips remain explicit exceptions.

## Raw document frontmatter

`DocumentFrontmatter` in components/shared/ owns the collapsed Frontmatter disclosure reused by Documents view, reference and main-reader ticket/repository documents. It renders only raw escaped/highlighted metadata, with no field conversion or heading/link processing. `extractDocumentFrontmatter` splits source text before Markdown rendering; source-keyed instances start collapsed when the displayed file changes. Root-ticket attributes and HTML stay in their existing pipelines. The existing `.document-frontmatter`, `.document-frontmatter__summary` and `.document-frontmatter__code` styles live in components/DocumentsView/documents-view.css. Canonical behavior: docs/design/surfaces/documents-view-file-updates.spec.md, Frontmatter Display.
