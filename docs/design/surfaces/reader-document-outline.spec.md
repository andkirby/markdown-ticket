# Reader document outline

Owns: section navigation for a displayed main/reference document inside the reader. Does not own: document picking, main/reference visit history, the Documents workspace's existing ToC, sandboxed HTML contents or the shared reader shell.

## Composition and discovery

Each ReaderPaneToolbar has a 32px ghost ListTree icon before Copy path, with no visible Contents label. Native tooltip is Contents; accessible names distinguish Main document contents and Reference document contents. Use existing toolbar hover/press/focus states and selected surface while open. This replaces the reader's persistent floating ToC, preserving toolbar height and leaving the last content row unobstructed.

The transient portal below the trigger contains On this page plus the displayed filename/label, Find a section search, Top, and an indented heading list with the current section/check. It clamps/flips within the viewport using the existing Popover collision behavior. Opening it may temporarily overlay content; it closes after selection and never stays over the document bottom at rest.

## States

| State | Behaviour |
| --- | --- |
| Rendered headings available | Icon is visible in the owning pane toolbar |
| Empty/plain text, pending first render or sandboxed HTML | No empty outline control |
| Open | Focus search; filter only this source's headings; Top remains reachable |
| Section selected | Close menu, return focus to trigger, then scroll only this source; URL and visit history unchanged |
| Top | Scroll the owning source to zero; other pane untouched |
| Escape | Close only the outline, restore trigger focus, keep reference/reader open |
| Outside pointer | Dismiss the outline while preserving normal target activation |
| Source changes | New document starts with closed outline and source-owned headings |
| Live content update | Reconcile against actual rendered heading IDs/text/levels |
| Compact reader | Same icon and outline in whichever pane is selected |

## Heading identity and scrolling

Read headings from the displayed source's scroll root, retaining renderer-assigned IDs, duplicate-slug suffixes and actual levels. Do not parse a second Markdown representation or query global IDs: both panes may contain identical headings. Exclude headings outside that root and never inspect a sandboxed iframe.

Current section follows the source scroll position; at the end of a scrolling document select the last section. Selection respects the scroll root's resolved scroll-padding and reduced-motion preference. Begin scroll after portal focus restoration and click snapshots settle so those cannot cancel navigation. Keep each source's reading position, toolbar and histories independent. Menus start closed; the old persisted ticket ToC expansion does not auto-open them.

Reference heading permalinks and ordinary same-document fragment links follow the same source boundary. Unmodified primary clicks and Enter resolve actual IDs only inside reference, including duplicate-slug suffixes and encoded fragments. Keep the main URL/hash, main reading position and visit histories unchanged. Unknown local targets do nothing rather than resolving in another pane. The anchor href remains available for copying; explicit new-tab/download intents retain browser handling.

## Keyboard and styling

Native trigger button, labelled search, section navigation landmark, focus-visible rings. ArrowDown/Up moves between search/results; Home/End works on results while input editing retains its native keys; Enter selects. Existing Popover focus/portal/Escape rules apply. Current section uses aria-current=location and shared selected tokens.

Reuse --sz-control, --sz-icon, --gap-*, --radius-input, --state-hover-bg/press-bg/active-bg/active-fg, popover/foreground/border/ring and the existing toolbar button class. Outline has its own semantic CSS; no new colour/size palette.

## Source and verification

ReaderDocumentOutline/useDocumentOutline and reader-document-outline.css own the component; ReaderPaneToolbar composes it in main/reference and the production styleguide. Browser targets: reader_outline_is_pane_scoped, compact_reader_switch_preserves_both_documents, reader_height_stays_within_viewport. The live styleguide case matrix governs current visuals; the earlier exploration's Contents text label is superseded by the icon-only requirement.
