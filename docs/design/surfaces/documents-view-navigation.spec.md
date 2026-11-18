# Documents View Navigation

Navigation model for large configured document sets in Documents View.

## Composition

```text
DocumentsLayout
├── NoDocumentPathsEmptyState
│   └── ConfigureDocumentPathsCTA
├── DocumentsSidebar
│   ├── SidebarHeader
│   │   ├── SearchRow
│   │   │   └── SearchInput
│   │   └── ToolbarRow
│   │       ├── SortSelect
│   │       ├── SortDirectionButton
│   │       ├── CollapseTreeButton
│   │       ├── ScrollToActiveDocumentButton
│   │       ├── ConfigurePathsButton
│   │       └── HideNavigationButton
│   ├── FavDocuments
│   ├── RecentDocuments
│   └── FileTree
└── DocumentsViewerPanel
    ├── DocumentFilenameTabs
    └── MarkdownViewer
```

## Children

| Child | Component | Spec | Conditional |
|-------|-----------|------|-------------|
| DocumentsLayout | `frontend/src/components/DocumentsView/DocumentsLayout.tsx` | this spec | always in documents route |
| SidebarHeader | `frontend/src/components/DocumentsView/DocumentsLayout.tsx` | this spec | always |
| SearchRow | `frontend/src/components/DocumentsView/DocumentsLayout.tsx` | this spec | always |
| ToolbarRow | `frontend/src/components/DocumentsView/DocumentsLayout.tsx` | this spec | always |
| SearchInput | `frontend/src/components/DocumentsView/DocumentsLayout.tsx` | this spec | always |
| FavDocuments | `frontend/src/components/DocumentsView/FavDocuments.tsx` | this spec | when reconciled favs exist |
| RecentDocuments | `frontend/src/components/DocumentsView/RecentDocuments.tsx` | this spec | when user has opened documents |
| FileTree | `frontend/src/components/DocumentsView/FileTree.tsx` | this spec | when documents are configured |
| NoDocumentPathsEmptyState | `frontend/src/components/DocumentsView/DocumentsLayout.tsx` | this spec | when backend reports no configured document paths |
| DocumentFilenameTabs | `frontend/src/components/DocumentsView/DocumentFilenameTabs.tsx` | `document-filename-tabs.spec.md` | when selected markdown file belongs to a filename group |
| MarkdownViewer | `frontend/src/components/DocumentsView/MarkdownViewer.tsx` | `documents-view-file-updates.spec.md` | when a file is selected |
| PathSelector | `frontend/src/components/DocumentsView/PathSelector.tsx` | `documents-path-selector.spec.md` | when a write-capable user opens document path configuration |

## Source files

| Type | Path |
|------|------|
| Layout | `frontend/src/components/DocumentsView/DocumentsLayout.tsx` |
| Selection transitions | `frontend/src/components/DocumentsView/useDocumentSelection.ts` |
| Route path checks | `frontend/src/components/DocumentsView/documentSelectionPath.ts` |
| Layout CSS | `frontend/src/components/DocumentsView/documents-view.css` |
| Favs | `frontend/src/components/DocumentsView/FavDocuments.tsx` |
| Recent | `frontend/src/components/DocumentsView/RecentDocuments.tsx` |
| Tree | `frontend/src/components/DocumentsView/FileTree.tsx` |
| Navigation preferences | `frontend/src/config/documentNavigation.ts` |
| Fav star entity | `frontend/src/styles/entities/fav-star.css` |
| Path configuration | `frontend/src/components/DocumentsView/PathSelector.tsx` |
| Existing update spec | `docs/design/surfaces/documents-view-file-updates.spec.md` |
| Filename tabs spec | `docs/design/surfaces/document-filename-tabs.spec.md` |

## Navigation Rules

- Documents View shows configured document paths only.
- The navigation tree shows only folders whose subtree contains at least one Markdown document. Folders with no Markdown document anywhere beneath them are pruned and do not render, even when they are valid configured roots.
- Folder pruning is shared with the path selector — both trees show only folders that contain at least one Markdown file. See `documents-path-selector.spec.md`.
- Documents View does not auto-open path configuration when no paths are configured; it shows an empty state with a clear configure action.
- Ticket paths are excluded from Documents navigation by default.
- `docs/CRs/` is always treated as ticket territory, not general documentation.
- If a configured document root overlaps `docs/CRs/`, the tree excludes the ticket area from that root.
- Custom configured paths are valid document roots only outside excluded ticket areas.
- Eligible folders and markdown documents can be marked as Favs from tree row star controls when the user has write/admin access.
- In read-only access, Favs may be shown from existing durable state, but add/remove star controls and path configuration are hidden because they write project/user state.
- Fav state is additive document navigation state; it must not change Recent or All Documents behavior.
- Selecting a document fav opens that markdown document and selects the matching tree row.
- Selecting a folder fav expands ancestors and locates the folder row without opening a document preview.
- The default tree is collapsed to root folders, except ancestors of the selected document.
- The active document remains highlighted even after filtering, sorting, or collapsing.

## Layout

- Sidebar keeps the two-pane layout and muted background, but its desktop width is resizable and collapsible.
- Sidebar default width is about one third of the Documents View; user-resized width and collapsed state persist per project.
- Collapsing navigation removes the sidebar and exposes a compact show-navigation control in the viewer pane.
- Header first row is the search input at full width — search is the primary affordance and gets the breathing room; it is not squeezed by sort controls or action icons.
- Header second row is a toolbar: the collapsed SortMenu trigger (+ direction segment when it fits) on the left, navigation action icons on the right (justify-between). SortMenu variants here are container-query driven by the panel width — owned by `sort-menu.spec.md` (A ≥ 300px, B 220–299px, C below; popover right-aligned). Attribute set: Filename, Title, Created, Updated.
- The navigation panel has no title; its identity is established by the surrounding route (the Documents View) and its content.
- The path configuration action uses a gear/settings icon, not an edit pencil, because it opens configuration rather than editing a document.
- Header padding matches board chrome tokens (`p-2`, 8px); inter-row gap is `gap-2` (8px) and the tight icon cluster is `gap-1` (4px), reusing the board spacing grammar rather than the larger content-reading padding.
- Sort controls and action icons may share the toolbar row because search no longer competes for it.
- Favs appear above Recent when reconciled favs exist.
- Favs are collapsible, default to expanded, and initially show up to 5 rows.
- Favs is an independently scrollable region: the section header stays fixed and the list body scrolls, borrowing the board column scroll pattern (shared shadcn `ScrollArea` primitive with `min-h-0` and an auto-hiding scrollbar).
- The Favs scroll region height is relative to the navigation column, not a fixed pixel value: content-sized up to roughly one third of the column height, so it scales with the viewport and never starves Recent or the file tree. The bound is exposed as a tunable value.
- The five-row cap and `Show all` / `Show less` are independent of the scroll bound: the cap controls how many fav rows render; the bound controls region height. Scroll engages only when rendered rows exceed the bound (typically after `Show all`, or on short viewports).
- When more than 5 reconciled favs exist, the Favs header shows a compact trailing `Show all` action.
- Favs expanded/collapsed state is browser-local UI state and persists for the current project.
- Favs rows can represent configured folders or markdown documents.
- Favs rows use an active star control aligned to the trailing/right edge to remove the fav.
- Recent documents appear above the full tree only after the user opens documents and below Favs when both exist.
- Recent documents are collapsible and default to expanded.
- Recent expanded/collapsed state is browser-local UI state and persists for the current project.
- Recent documents appear above the full tree, capped at 5 items.
- Favs has its own bounded scroll area (see above); Recent stays outside any scroll area, and only the file tree scrolls in the remaining sidebar space below the shortcut sections.
- A thin `--border` divider separates Favs, Recent, and the tree.
- File tree starts with configured roots collapsed by default.
- Favs and Recent rows use the same row padding, title/filename display, truncation, and hover treatment as file rows in the tree.
- Fav rows use folder icons for folders and file icons for markdown documents.
- Tree row star controls use inactive and active star states without increasing row height.
- Folder rows use the same row height and indentation rules as the existing tree.
- Documents View must not create page-level viewport scrolling; sidebar and viewer content scroll inside their own panels.

## States

| State | Trigger | Visual Change |
|-------|---------|---------------|
| default | documents route opens | root folders collapsed; selected document ancestors expanded |
| active document selected | user opens a file or route includes file | file row highlighted; ancestors expanded |
| no favs | no reconciled favs exist | Favs section is hidden; Recent and All Documents keep their positions |
| collapse all | user clicks collapse control | all folders collapse except selected document ancestors |
| favs collapsed | user collapses Favs | fav shortcut rows are hidden; divider and lower sections stay visible |
| favs collapse restored | user reloads Documents View in same browser/project | Favs restores the last expanded/collapsed state when reconciled favs exist |
| favs default expanded | no browser section-state preference exists | Favs renders expanded when reconciled favs exist |
| fav toggled on | user clicks an inactive tree star | star becomes active and the item appears in Favs |
| fav toggled off | user clicks an active star in tree or Favs | star becomes inactive and the item is removed from Favs |
| folder fav selected | user selects a folder fav row | filter clears if needed; ancestors expand; folder row scrolls into view and receives located state |
| more than five favs | six or more reconciled favs exist | first five rows render and the Favs header shows trailing `Show all` |
| show all favs | user selects `Show all` | all reconciled fav rows render; if they exceed the region bound the list body scrolls with the header fixed; action changes to `Show less` |
| show less favs | user selects `Show less` | Favs returns to the first five rows and the action changes to `Show all` |
| favs overflow | rendered fav rows exceed the region bound (relative column height) | Favs list body scrolls internally; section header, Recent, and tree positions are unaffected |
| favs scroll | user scrolls inside the Favs region | only the Favs list body moves; section header, Recent, and tree do not scroll |
| recent collapsed | user collapses Recent | recent shortcut rows are hidden; divider and tree stay visible |
| recent collapse restored | user reloads Documents View in same browser/project | Recent restores the last expanded/collapsed state when recent documents exist |
| recent default expanded | no browser section-state preference exists | Recent renders expanded when recent documents exist |
| sidebar resized | user drags the pane handle | navigation width changes immediately; preview pane gets the remaining width; the new width persists once on drag release (not on every drag tick) |
| sidebar collapsed | user selects the hide-navigation action or drags to collapsed size | navigation panel is hidden; viewer pane expands; show-navigation control appears |
| sidebar restored | user selects show-navigation | navigation panel returns to the last non-collapsed project width |
| expand current | user clicks target action | selected document ancestors expand and row scrolls into view |
| search active | user types in search input | tree shows matching folders/files; Favs and Recent remain visible |
| filter hides selected | selected file does not match filter | target action clears filter, expands ancestors, scrolls to selected file |
| no matches | filter returns no files | tree area shows compact empty state; Favs and Recent remain available |
| empty folder pruned | a configured root folder has no Markdown document in its subtree | the folder does not appear in the navigation tree or the path selector |
| no configured paths | backend returns 404 | centered empty state appears; modal stays closed |
| configure from empty state | user clicks `Configure document paths` | PathSelector modal opens with the same behavior as the sidebar gear action |
| read-only | access mode lacks write/admin | Configure paths hidden; tree and Favs star mutation controls absent; existing Favs and Recents remain selectable shortcuts |

## Filter Behavior

- The search input is a tree filter, not full-text content search.
- Match against file name, title, and project-relative path.
- Multi-word queries use AND matching.
- Matching folders show their matching descendants.
- Favs and Recent documents are not removed by the filter.

## Favs

- Favs are explicit user-selected shortcuts to eligible folders and markdown documents.
- The section label is `Favs`.
- Favs state is durable per-project user state stored in `CONFIG_DIR/projects/{project.id}/document-favs.json`.
- The persisted shape is an object with ordered `favItems`.
- Favs expanded/collapsed state is not part of `document-favs.json`; it is browser-local UI state.
- Favs header toggle writes its expanded/collapsed value immediately to browser-local state for the active project.
- Hidden empty Favs does not clear the saved expanded/collapsed preference.
- Favs are reconciled against the eligible document tree; deleted or excluded targets are hidden from the section and tree metadata.
- The star control in tree rows adds or removes a fav without selecting the row.
- In read-only mode, star controls are not rendered in tree rows or Fav rows.
- The synthetic root grouping row `./` does not show a fav star.
- Fav row and tree row star controls preserve the project favorite star active, inactive, hover, focus, title, and accessible-label pattern.
- Fav row and tree row star controls are trailing actions, not leading icons.
- Active stars remove favs. Inactive tree stars add favs.
- Trailing actions (copy path button and fav star) are hidden by default and revealed on row hover via the `group` class and `group:hover` cascade.
- Active/favorited stars are always visible (via `data-active` attribute) regardless of hover state.
- Copy path button is a trailing action present on all rows (files and folders) — see `copy-document-path.spec.md`.
- Selecting a document fav opens the physical file path, expands its tree ancestors, and selects the matching filename tab when applicable.
- Selecting a folder fav expands and locates the matching folder in the tree.
- Empty Favs is hidden.
- The Favs list body is an independently scrollable region. Its height is content-sized up to roughly one third of the navigation column (relative, not a fixed pixel value), so it scales with the viewport and never starves Recent or the file tree; the bound is exposed as a tunable value.
- The section header (toggle, label, and `Show all` / `Show less` action) stays fixed above the scroll area; only the list body scrolls, mirroring the board `Column` header + `ScrollArea` body pattern.
- The scroll uses the shared shadcn `ScrollArea` primitive with `min-h-0` and `scrollHideDelay` so the scrollbar auto-hides, matching board column behavior.
- More than five reconciled favs are persisted and remain reachable through `Show all`.
- More than five reconciled favs show a compact `Show all` action in the Favs header line.
- `Show all` reveals every reconciled fav in the section and changes to `Show less` in the same header position.
- `Show less` returns the section to the first five visible fav rows.
- Show-all state is browser-local per project and separate from the Favs expanded/collapsed state.
- The five-row cap and `Show all` / `Show less` are independent of the scroll bound: the cap controls how many rows render; the bound controls region height. Scroll engages only when rendered rows exceed the bound (typically after `Show all`, or on short viewports).

## Recent Documents

- Recent documents are file shortcuts, not folders.
- Recent section header toggles the shortcut list open or closed.
- Recent expanded/collapsed state persists in browser-local navigation preferences for the current project.
- Recent header toggle writes its expanded/collapsed value immediately to browser-local state for the active project.
- Hidden empty Recent does not clear the saved expanded/collapsed preference.
- Recent document rows render the document title as primary text when available and the filename as secondary text, matching tree file rows.
- Selecting a recent document opens the physical file path, expands its tree ancestors, and selects the matching filename tab when the file belongs to a grouped markdown set.
- Recent list is project-scoped.
- Deleted or excluded files are removed from recents on refresh.

## Filename Tab Boundary

- Documents navigation stays physical: all configured files remain visible in the tree.
- Dot-notation markdown grouping is a viewer concern owned by `document-filename-tabs.spec.md`.
- Tree selection, recent shortcuts, route query state, and filename tab selection all point to the same active physical file path.
- `useDocumentSelection` owns that selected path and its route/realtime transitions. DocumentsLayout retains the recent-preference callback, existing discovery tree and filename-tab model. It composes pure tree projections plus `useDocumentFavorites` / `useDocumentConfiguration`; FileTree keeps expansion/locate state and its local row presentation. No second inventory or selection authority is introduced.
- A delayed deletion result cannot override a newer file/project/route intent or write history/recents after unmount. Filename fallback still selects the existing model's root or first sorted sibling.

## Browser-Local Section State

- Favs and Recent section open/closed state is a browser-local presentation preference.
- Scope is current browser profile and project id.
- Default is expanded when no browser preference exists.
- Reloading Documents View for the same project restores the saved section state.
- Switching projects uses that project's saved section state, or defaults to expanded.
- Favs and Recent are stored as separate section-state values so collapsing one never collapses the other.
- Favs show-all/show-less state is a separate browser-local value from Favs expanded/collapsed state.
- This preference must not be written to `CONFIG_DIR/projects/{project.id}/document-favs.json`, `.mdt-config.toml`, or backend config routes.
- The preference may live beside existing document navigation localStorage state, but it must not merge fav item persistence into Recent storage.

## Responsive

| Breakpoint | Change |
|------------|--------|
| < 640px | Documents route uses one primary pane at a time: navigation list or document preview |
| < 640px | persistent sidebar/tree must not remain beside the markdown preview |
| < 640px | navigation mode keeps title/actions above the search/sort row; Favs and recent documents remain above tree |
| 640-1024px | sidebar width may be resized only while preview content still has readable measure; tree rows truncate long names |
| > 1024px | two-pane layout; sidebar sections remain visible above scroll area; artifacts in preview may use remaining pane width |

## Tokens used

| Element | Token | Usage |
|---------|-------|-------|
| sidebar background | `--muted` | existing sidebar tint |
| text | `--foreground` | row labels and section labels |
| secondary text | `--muted-foreground` | paths, filenames, disabled pins |
| selected row | `--primary` | active file highlight |
| border | `--border` | sidebar divider, header separator, and Favs/Recent/tree divider |
| focus ring | `--ring` | input and icon-button focus |
| favorite star | `--star-*` | inactive, active, hover, and active-hover document fav states |
| copy path icon | `--muted-foreground` / `--foreground` / `--primary` | hover-revealed trailing action — see `copy-document-path.spec.md` |
## Classes used

| Element | Class | Source |
|---------|-------|--------|
| navigation shell | `.documents-view__layout`, `.documents-view__navigation-panel`, `.documents-view__preview-panel` | resizable Documents View split |
| navigation header | `.documents-view__navigation-header`, `.documents-view__search-field`, `.documents-view__navigation-toolbar` | compact two-row sidebar header: full-width search, then a sort+actions toolbar |
| search and sort controls | `.documents-view__sort-select`, `.documents-view__sort-direction-button` | sort select + direction button grouped on the toolbar row's left side |
| tree row state | `data-tree-state` proposed | semantic row state: `selected`, `muted`, `disabled`, `located` |
| fav star | `.fav-star`, `.fav-star--document`, `.active` | shared star icon state for tree and Favs rows |
| document fav star button | `.document-fav-star-button` | compact focus, hover, and opacity treatment |
| fav star hover reveal | `.fav-star-btn--document`, `[data-active]` | hidden by default, visible on `group:hover`, always visible when favorited |
| copy path button | `.copy-path-btn` | hover-revealed trailing action — see `copy-document-path.spec.md` |
| row hover group | `.group` (Tailwind) | required on all row containers for trailing-action hover cascade |
| sidebar section | Tailwind inline utilities | compact section spacing and dividers |
| favs scroll region | `ScrollArea` (shadcn) with `min-h-0` + relative `max-h` bound (≈ one third of column, tunable) | shared `ScrollArea` mechanism with board `Column` — see `frontend/src/components/Column/index.tsx`, `frontend/src/components/Column/column.css`; bound resolves against the `.documents-view__navigation-panel` definite height |

## Extension notes

- Do not add content search into this sidebar filter. If content search is needed, make it a separate search mode or command surface.
- Do not duplicate ticket navigation inside Documents View. Ticket files belong to the ticket board and ticket viewer.
- Do not add unmanaged pinned lists. Durable shortcuts must use explicit Favs add/remove controls and the document fav state owner.
- Favs uses one bounded scroll region (column-style) for overflow; do not stack a second nested scroller or a popover overflow inside it.
- The Favs scroll bound is relative to the column height (≈ one third, tunable), not a fixed pixel value, so it shares the sidebar fairly with Recent and the tree across viewport sizes.

## Shared discovery (MDT-179)

Documents View and Quick Search consume the same bounded in-memory document-tree reader, including favorite enrichment. Viewer content, preview permissions, navigation preferences and selected-document event handling remain separate. Discovery is invalidated on file/project/access/network context changes and revalidated on access after 60 seconds; read-only activation requires an authorized response. No persisted content or new polling. See docs/CRs/MDT-179/architecture.md.
