# Reader document navigator

MDT-248 navigator contract, refined by approved UAT r22 on 2026-11-19; final verification/user acceptance tracked in UAT. Replaces the small title-triggered document dropdown with a full collection navigator. [Mockups](reader-document-navigation.mockups.md), [toolbar](reader-pane-toolbar.spec.md), [pin settings](reader-document-settings.spec.md).

## Owns / does not own

Owns the All documents dialog/sheet, source/pane orientation, pinned choices, hierarchy/search, selection/comparison controls, selected-row visibility and dismissal/focus. Does not own global ticket search, heading outlines, new panes, source routes/read policy, reading histories or the Settings shell.

## Composition and presentation

```text
All documents [file count when space permits]
└── Shared navigator: one active instance
    ├── Find a document · Expand all · Collapse all · Close
    ├── Pin icon + overflowed saved shortcuts, when present
    ├── Full hierarchy / filtered matches
    │   └── Name / optional disambiguating path / pane marker / directional action
    └── Configure pinned tabs (owner only)
```

- Open from the labelled All documents control of a multi-document ticket pane. The current name is not a second hidden trigger. One-file tickets have no navigator; their static toolbar retains direct current-file comparison. Repository sources have no ticket navigator.
- Desktop opens beneath the invoking All documents control, at 560–640px wide within the reader. The panel grows to fit its contents up to the space below the trigger. Search, bulk controls and Close share the first row. The transparent backdrop leaves the reader visible and handles dismissal.
- Only the list scrolls. When it fits, the row background reaches the panel’s inner edge. Longer lists use the shared native scrollbar, with search and the footer still visible.
- The available reader rectangle determines when to use a full-height sheet. Use it when the desktop width or usable space below the trigger would be too small. The sheet shows the owning ticket and pane in its footer. Fullscreen and the compact pane switch preserve navigation state.
- Reuse the base Modal/sheet focus/body-lock conventions and one overlay owner. The background reader is inert while this navigator is open. Escape consumes only this active layer, without hiding reference or closing the reader. No extra permanent toolbar band or file sidebar.

## Source identity and labels

- The dialog's accessible name identifies the owning ticket and source pane. The active trigger or sheet footer supplies visible source context. A conflicting source/project transition closes the navigator and invalidates old results.
- Use the full existing document tree/read policy. Main remains a real root destination; semantic filenames use labels such as Requirements and Requirements / Trace rather than unqualified main children. Folder-only activation expands/collapses; a document-bearing family has separately understandable disclosure and file activation.
- Show the pin strip only when saved shortcuts are absent from the invoking toolbar, in saved order. A pin icon serves as the visible label and the group has an accessible name. Hide the strip while searching. Names, paths and aliases from every saved pin remain searchable. Missing files have no placeholder.
- Show extra paths only where ancestry or equal labels need disambiguation. Do not repeat the identical ticket-folder prefix for every simple row. Full canonical relative path remains available to accessibility/tooltips and Copy in the owning toolbar.
- Selected/other-pane markers compare complete project/file/owner identity. User-entered short labels never affect equality, history, routes, copy or fetches.

## Interaction states

| Action/state | Result |
| --- | --- |
| Open/reopen | Search starts clear; preserve useful owner-local expansion; reveal current file and actual ancestors with the entire selected row below pinned search |
| Select a name | Navigate only the originating pane through its existing callback; close and focus its committed toolbar |
| Activate right/left arrow | Open opposite using ArrowRightToLine from main and ArrowLeftToLine from reference; retain source/session and existing history deduplication |
| Search | Filter names/aliases/paths and actual ancestors without inventing unrelated parents; selection does not change until activation |
| No matches | No matching documents plus Clear search; no dead-end or silent navigation |
| Clear | Restore pinned choices/tree and fully visible selected context |
| Escape/Close | Dismiss, preserve reading state and restore the originating trigger |
| Outside dismissal | Reuse modal dismissal rules; never close the reader behind the navigator |
| Configure pinned tabs | Owner-only contextual entry to the same Settings Appearance editor; dismiss navigator and preserve reader state |
| Tree loading/refresh | Keep current source/last-known navigation usable; do not infer a confirmed single-document owner from a pending tree read |
| File removed/live refresh | Reconcile by source identity; retain existing Main fallback or source error policy, never retarget a different owner |

The row selection and opposite-pane action are separate focusable controls, never nested buttons. Both have explicit source/destination names. The directional glyph is visible at rest, with distinct nested hover/press/focus, and remains reachable on touch. Standard minimum hit targets and UI font size remain; selection is conveyed beyond colour.

Keyboard focus starts in search. Retain the established tree movement/expand/collapse contract, Enter selection, separate Tab access to comparison actions, one visible focus treatment and predictable Escape return. A selected row scrolled under search is a failure even if it exists in the DOM.

## Source / verification anchors

- TicketDocumentPicker, its row/tree/navigation helpers: evolve the existing source-scoped navigator rather than introducing another navigation state machine.
- ReaderPaneToolbar plus planned ReaderDocumentNavigation/readerDocumentShortcuts: entry/shortcut composition and pane-qualified callbacks.
- Existing main/reference delivery/history authorities; no global search or route owner is duplicated.
- reader-document-navigation browser/model tests, existing picker/toolbar/history tests and production styleguide; MDT-248 TASK-25–TASK-26 gates.
- In the [live style guide](../../../frontend/src/styleguide.html#reader-toolbar-cases), follow the desktop picker link and open All documents. Search for UAT to check the short-list edge. The narrow example shows the sheet.


R21 idempotence: activating the current file in the rail or navigator is a no-op. It does not reset scroll/history/URL or enter another pending state. During an original load, repeated activation preserves that load and lets its existing completion clear pending. Apply equally to main and reference.

## UAT r22 — direct tree navigation

Virtual document families render their primary file as the actionable name, with a separate labelled disclosure for companion files. Disclosure never opens the primary; name activation never toggles disclosure. Preserve canonical paths/other-pane markers and bilateral transfer. A subtree with exactly one readable file renders that file once with ancestry retained; never collapse multifile families into a false singleton. Recursive muted counts align trailing on expandable rows. Icon-only Expand all and Collapse all sit beside Find a document, have tooltips/accessibility/focus/press states, and are disabled while filtering. Search reveals matching canonical files with actual ancestors.


## UAT r23 — grouped pinned document families

Family-tab presentation in this section is superseded by r24 below.

Family tabs open this same navigator scoped to their claimed canonical members. The heading names family, ticket owner and pane. Preserve normal namespace/folder grouping and ordering, direct primary-file activation with separate disclosure, searchable members and directional opposite-pane actions. Do not include ticket Main or unrelated pins in a family collection. A visible All documents footer action restores the complete collection.

Show muted, trailing recursive readable-file counts on both folder and primary-family rows, excluding folder nodes and deduplicated files. In scoped menus count scoped members; the full collection counts every available member. Counts remain totals of each displayed group during search. Zero/singleton folders retain the existing compaction rule. Search, bulk expansion and keyboard behavior remain shared. Escape/outside dismissal restores the invoking tab or All documents if it disappeared; deleting the final member closes stale UI after source updates. [Settings](reader-document-settings.spec.md#grouped-family-pins--uat-r23) owns selector syntax and precedence.

R23 edge completion: a custom family label searches every claimed member, both within its menu and in All documents. Removing the last family from a Main-only ticket closes the menu and focuses the static source identity; All documents is restored only when it still exists.


## UAT r24 — anchored family dropdowns

A family tab opens a compact, non-modal dropdown anchored directly beneath that tab, using the existing Radix Popover interaction pattern. No backdrop, centred navigator shell, page-wide blocking, close button or footer. Show the family label and readable-file count, every matching document immediately in canonical source order, the current checkmark and a separate opposite-pane arrow on each row. Remove the redundant outer family folder; retain nested paths and disambiguate duplicate filenames visibly. Exact matching, grouping membership, pin order and saved settings are unchanged.

Small families (up to eight files) need no search field. Larger families add search and a bounded internal scroller; the dropdown grows only to its content and stays within available viewport space, flipping above or shifting at edges. Keyboard arrows/Home/End and letter navigation reach files; Tab reaches the opposite action; Escape/outside dismiss without hiding reference or closing the reader. Restore the invoking tab, or a safe live source control if it disappeared; outside clicks retain their destination focus. Opening another family or All documents closes the current dropdown.

All documents retains the roomy searchable navigator and full hierarchy. An overflowed family shortcut scopes the same navigator, focuses its search, and shows the family in the placeholder and footer. Use All documents in the footer to return to the full hierarchy. No redundant root expansion is required in the tab dropdown.
