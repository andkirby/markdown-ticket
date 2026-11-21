# Pinned ticket document settings

Approved MDT-248 UAT r20 target, 2026-11-09; implemented; browser verification and user acceptance are tracked in the current UAT brief. A focused editor inside the existing Settings Appearance tab. Broad Settings redesign belongs to MDT-278.

Related: [mockups](reader-document-settings.mockups.md), [toolbar](reader-pane-toolbar.spec.md), [navigator](reader-document-navigator.spec.md), [Settings shell](settings.spec.md).

## Owns / does not own

Owns ordered pin editing, optional short labels, preview, defaults, validation/save/cancel feedback and contextual entry/return. Does not own the Settings shell redesign, configuration registry architecture, document discovery/read policy, reader histories or per-browser presentation settings.

## Composition

```text
Settings > Appearance > Ticket reader
└── Pinned ticket documents
    ├── Scope: Across all projects; owner-managed
    ├── Ordered rows
    │   ├── Ticket-relative document path
    │   ├── Optional short label
    │   └── Drag handle / Move up / Move down / Remove
    ├── Add document
    ├── Main is always available; absent files are skipped
    ├── Preview using the staged order/labels
    └── Restore defaults / Cancel / Save
```

## Values and scope

- The single setting is `ui.reader.pinnedDocuments`, user scope in `CONFIG_DIR/user.toml`, using the existing owner-only configuration write boundary. The same ordered choices apply across projects and both panes; each pane matches its own ticket's canonical relative file paths. This is not a per-ticket pin list or browser override.
- Main is built in, not an editable entry. Defaults: `requirements.md`, `tasks.md`, `uat.md`. A deliberately empty list is valid and means no optional pins. It does not hide Main/current/All documents on multi-document sources.
- Each row has a required supported ticket-relative file path and an optional one-line short label. Blank label uses the filename/namespace label. Preserve case-sensitive path identity; normalize safe relative syntax consistently before duplicate checks. Reject root Main entries, empty/absolute/traversal/URL paths and control characters through the shared contract.
- Do not require a configured file to exist in the current ticket. Well-formed paths from another project/ticket remain valid global choices. Missing entries produce no placeholder tab. Distinct paths may share a short label; full paths disambiguate their preview/navigator/accessibility identity.
- Owner-capable sessions load saved pins through the existing gated UI read. Non-owner readers retain built-in defaults without probing this owner-only route; they cannot mutate pins. Show the setting read-only with an owner-managed explanation when Settings is available to such a caller. No new permission prompt or access capability is introduced.

## Editing and feedback

| State/action | Behaviour |
| --- | --- |
| Load | Show loading state, then saved order and preview; do not stage defaults as a write |
| Add | Add an editable path/label row; suggestions may use the current ticket but free valid paths remain possible |
| Move up/down | Move exactly one slot; disabled at bounds; drag-and-drop handles also reorder rows, with keyboard buttons retained |
| Drag and hold | Use the whole row as the native drag image; dim the tentative insertion slot and preview sibling order before release. Keep the newly entered native target valid after preview moves rows beneath a stationary pointer, including release before another dragover. Drop stages the order; cancelled drag restores the prior draft without saving. |
| Remove | Remove the row from the draft only |
| Short label | Change shortcut presentation only; keep canonical path/full name accessible |
| Preview | Show the staged order and labels in the reader's flat tab style, with Main as the default. Apply saves the draft to reader navigation. |
| Restore defaults | Stage the documented default rows; Save is still required |
| Save | Validate all rows and atomically write the complete list; disable duplicate submission while pending |
| Saved | Apply the returned effective value to both pane consumers, show success, retain selected sources/history/scroll |
| Validation/save error | Keep draft and last-good reader configuration; show field/general error and permit correction/retry |
| Cancel/Close/Escape | Discard the unsaved pin draft without saving; preserve unrelated settings semantics |
| Config absent/invalid/unavailable | Reader falls back safely; editor explains load failure and does not silently write defaults |

Use compact placeholder-led fields (Document path / Short label (optional)), retaining stable accessible names after values are filled. Group the list in one bordered area with row separators; remove nested row boxes. Keep standard border-defined inputs and existing semantic form/ghost action/focus tokens. Do not make this an array-as-text or JSON field in Advanced. The dedicated section is its only editor; the generic backend list must not render a duplicate. A settings registry rebuild is not required.

## Entry, return and responsive behaviour

- Normal entry is Settings > Appearance > Ticket reader. `Configure pinned tabs` from All documents opens the same section and focuses its heading/first editable control; it is not a second editor.
- Dismiss the navigator before showing Settings. Preserve reader route, pane sources, histories and reading positions without an extra trapped navigator underneath. Closing Settings returns focus to the source pane's All documents trigger, or its surviving toolbar when the source changed.
- Keep the existing Settings shell and other preferences unchanged. At narrow widths stack row fields and retain labelled Up/Down/Remove controls; no horizontal form scrolling or drag-only interaction. Use a bounded settings body so Save/Cancel remain reachable on short viewports.
- Saving can shrink labels/update the rail live but must not select a file, push history, reset scroll or retarget a different ticket. A source change while editing does not reinterpret globally configured paths.

## Source / verification anchors

- SettingsModal and useBackendConfig/configApiClient: existing settings and owner-write seams.
- domain-contracts app-config/config-management and UserConfigStorageAdapter: one validation/default/persistence authority.
- `frontend/src/components/SettingsModal/PinnedDocumentsSettings.tsx` and `frontend/src/config/readerPinnedDocuments.ts`: focused editor/effective store; PinnedDocumentsEditor is the shared production view used by the styleguide.
- Config/editor unit tests and `tests/e2e/ticket/reader-document-navigation.spec.ts`; MDT-248 TASK-24 and current UAT brief define GREEN gates.


## Grouped family pins — UAT r23

The existing path field accepts exact .md/.html/.htm files and a bounded family selector such as architecture* or architecture*.md. The latter restricts the family to Markdown; both include matching namespace files and directory descendants already exposed by discovery, with case-sensitive dot/slash boundaries. No arbitrary glob syntax. Explain this beside the existing compact fields, with a chevron in the preview for a family selector. Missing matches hide the pin; one match opens directly; multiple matches use the existing source-owned document menu. First configured pin claims overlapping files. This does not change staged Apply/Cancel, drag or owner-wide persistence. Runtime/menu detail: [reader navigator](reader-document-navigator.spec.md#uat-r23--grouped-pinned-document-families).

R23 edge completion: a custom family label searches every claimed member, both within its menu and in All documents. Removing the last family from a Main-only ticket closes the menu and focuses the static source identity; All documents is restored only when it still exists.


## UAT r24 — anchored family dropdowns

A family tab opens a compact, non-modal dropdown anchored directly beneath that tab, using the existing Radix Popover interaction pattern. No backdrop, centred navigator shell, page-wide blocking, close button or footer. Show the family label and readable-file count, every matching document immediately in canonical source order, the current checkmark and a separate opposite-pane arrow on each row. Remove the redundant outer family folder; retain nested paths and disambiguate duplicate filenames visibly. Exact matching, grouping membership, pin order and saved settings are unchanged.

Small families (up to eight files) need no search field. Larger families add search and a bounded internal scroller; the dropdown grows only to its content and stays within available viewport space, flipping above or shifting at edges. Keyboard arrows/Home/End and letter navigation reach files; Tab reaches the opposite action; Escape/outside dismiss without hiding reference or closing the reader. Restore the invoking tab, or a safe live source control if it disappeared; outside clicks retain their destination focus. Opening another family or All documents closes the current dropdown.

All documents retains the roomy searchable navigator and full hierarchy. Its pinned-family shortcuts may scope that existing navigator; they do not create a second layer. No redundant root expansion is required in the tab dropdown.
