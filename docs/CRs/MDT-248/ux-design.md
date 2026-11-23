# UX Design: MDT-248

**Implemented baseline:** r20/r21 pinned navigation and drag corrections; **current approved refinement:** r22 navigation density; current verification and human acceptance tracked in UAT. Canonical surface contracts and live production styleguide describe the delivered reader. Current verification is in [uat.md](uat.md); earlier round sections preserve the decisions that led here.

## Canonical ownership

| Contract | Owner |
| --- | --- |
| Shared header, details disclosure, main toolbar/picker and fullscreen | [Ticket Viewer](../../design/surfaces/ticket-viewer.spec.md) |
| Main history, picker intent, badge preference and promotion | [Ticket Viewer interactions](../../design/surfaces/ticket-viewer.interactions.md) |
| Reference toolbar/provenance, split geometry and compact pane switching | [Ticket Side Doc](../../design/surfaces/ticket-side-doc.spec.md) |
| Project histories, lifecycle, source-qualified routing and stale-result isolation | [Ticket Side Doc interactions](../../design/surfaces/ticket-side-doc.interactions.md) |
| Single/expanded/picker/promotion/narrow review states | [Viewer mockups](../../design/surfaces/ticket-viewer.mockups.md) |
| Same/other-ticket/repository references, history, hidden/error and compact states | [Side-pane mockups](../../design/surfaces/ticket-side-doc.mockups.md) |

This file is the ticket handoff/index, not a parallel copy of the surface contracts. [UAT brief](uat.md), canonical requirements/BDD trace and architecture/tests/tasks supply behavioral identities and execution closure.

## Approved direction

- Compact shared identity header with priority before the main key; independent pinned document toolbars and Copy path.
- Searchable owner-scoped document tree and explicit Open beside action; global search remains the ticket-search entry.
- Main and reference Back/Forward use independent visit history. Reference history is isolated and retained per project.
- Badge disclosure is click/keyboard activated, remembered browser/device-wide, and shows no hover dropdown.
- Closing main promotes the reference with its own source/header/metadata and scroll; repository promotion has document-only chrome.
- Fullscreen/Restore preserves reader state. Existing divider, rendering/sandbox, focus, missing-link, error-boundary and graph-shell rules remain.
- Separate table inspection (MDT-268), extra pane tabs, document editing and board-order Previous/Next remain outside the delivered scope.

## Visual review

Temporary review PNGs are excluded from Git and removed at closure. They contained obsolete controls/order or illustrative counts and never govern implementation.

Canonical surface specs and embedded Wireloom mockups are the self-contained review artifacts. A checkout does not require review images.
All 14 embedded Wireloom states in the canonical mockup files validate and render through wireloom-to-html. This is structural validation, not browser/runtime UAT.

## Reuse and extension

Reuse TicketCode, badge data attributes/order, existing theme interaction tokens, ModalCloseButton/32px chrome, copy feedback, prose/HTML sandbox, divider and Trace shell.
The baseline composition introduced main history, disclosure, promotion and a title-triggered picker. R20 replaces that navigation mechanism with a bounded shortcut rail and full navigator while preserving those authorities. No new palette is proposed.
frontend/src/MODALS.md records the reader-specific pinned single/split/fullscreen composition and stable internal scroll owners.

## Locked implementation decisions

Legacy project+ticket snapshots are dropped/ignored without migration. New project-keyed reference histories retain 50 entries per project, evict oldest, and persist across close. Main history lasts one viewer-open only. TASK-12a owns navigation truth; TASK-12b owns chrome, with separate owners/gates.

Repository promotion uses /prj/{sourceProject}/read?doc={encodedProjectRelativePath}. Promotion pushes this route; in-session browser Back returns to the preceding ticket URL. Direct/reloaded entry opens one repository main document with no active reference/pill and no restored main history. Close viewer replaces this URL with the source /documents?file= URL. Existing Documents links retain their workspace behavior; rationale is in MDT-248 architecture.md.

## R13 entry and dropdown closure

Use the sibling Open {ticket key} beside action or context-menu action on a same-project ticket reference. Normal same-project ticket clicks follow their source pane; reference stays reference and Open beside opens main. The right document dropdown stays scoped to that referenced ticket, including its actual Main file; no global ticket search is added. Portaled dropdowns avoid split clipping, support keyboard/outside/Escape dismissal, show accurate pane markers and reveal matching search ancestry. Source-safe root promotion and transitional-history guards are included in the verification slice.

## UAT r14 toolbar correction

The [shared toolbar contract](../../design/surfaces/reader-pane-toolbar.spec.md) and production case matrix in styleguide.html#reader-toolbar-cases supersede toolbar illustrations. Both sides share filename/owner/path identity, ghost copy/close and directional transfer actions. Comparison paths belong below labels; single-pane paths share the in-flow date row; only other-ticket sources need a separate key; only repository files get Documents hand-off. That r14 rule is historical: r20 introduces the labelled All documents entry and replaces the title-trigger-only picker; no generic overflow menu is added.

## Inline comparison — current UAT r18

The approved Open beside button floats above the ticket link, uses solid primary fill plus contrasting text/icon and reveals on whole-link hover/focus. A pointer bridge keeps it available when moving onto it. Main opens right with trailing ArrowRightToLine; reference opens left with leading ArrowLeftToLine, retaining reference/session/scroll and main Back. Context-menu direction matches. Absolute positioning preserves sentence width; clamp at pane edges and flip below pinned chrome when needed. Touch remains explicit/reachable. This supersedes the r15 line-sized ghost glyph; native link and source-safe resolution behavior stay unchanged. Production styleguide cases use the actual component in both themes and directions.

## UAT r16 file metadata

Use the shared [document metadata](../../design/surfaces/document-metadata.spec.md) block above content in both panes and Documents view. It belongs to document presentation, uses exact source dates, remains in flow and labels the tooltip Updated at / Created at. Existing relative timestamp toggle/sync indication remains.

## UAT r17 — compact comparison and bounded reader

Supersedes older <1100px reference overlay/hidden-global-close descriptions. Measure reader body: at >=689px show two >=340px columns plus 9px divider; below it use the production Main / Reference switch with a separate Use reference as main action. Switching preserves both documents/history/scroll and does not hide/discard the session. Global Close remains visible. The full framed card, including long title/details/switch/toolbars, fits within 100dvh minus gap-md per edge; fullscreen uses 100dvh. Main uses one internal scroller in all modes. The r19 icon-only outline below supersedes the interim main-only ToC. The delivered baseline picker is a collision-aware popover; r20 now incorporates the constrained navigator presentation previously tracked in MDT-267.

## Retained r19 outline and repository comparison

Use the approved toolbar Contents concept with the user's final icon-only adjustment. [Reader document outline](../../design/surfaces/reader-document-outline.spec.md) owns per-source headings/search/Top/current section and conditional popup behaviour. Both pane headers have the same control and no persistent floating ToC; the earlier r17 contained-main-only design is superseded. [Shared toolbar](../../design/surfaces/reader-pane-toolbar.spec.md) owns action order. Both ticket and eligible repository SmartLinks have labelled opposite-side actions; ReferenceLink is the shared presentation and TicketReferenceLink its compatibility export. Normal following remains in its current pane.

## UAT r20 — approved pinned navigation and focused settings

Approved 2026-11-09, implemented; current verification and human acceptance tracked in UAT. Replace the title-trigger-only picker with ordered shortcuts plus All documents; add a user-wide editor for paths, optional short labels and order. Standard-size labels ellipsize before complete trailing optional tabs yield; preserve the leading configured prefix, current source and All documents without wrapping/horizontal scrolling. One-file tickets have static identity plus direct comparison; repository sources have no ticket pin controls.

Canonical owners: [toolbar](../../design/surfaces/reader-pane-toolbar.spec.md), [navigator](../../design/surfaces/reader-document-navigator.spec.md), [settings](../../design/surfaces/reader-document-settings.spec.md), [navigation mockups](../../design/surfaces/reader-document-navigation.mockups.md) and [settings mockups](../../design/surfaces/reader-document-settings.mockups.md). Earlier title-dropdown drawings and PNGs are superseded. This row remains one existing toolbar band; icon-only outline/copy and source/history/promotion semantics remain.

MDT-267's mobile picker presentation is incorporated into the same responsive navigator. MDT-278 owns the separate broad Settings redesign, and MDT-238 owns registry architecture. Neither is a delivery prerequisite for the focused pin editor.

## UAT r22 — navigation density

Keep configured user-wide pins stable and append at most two transient recent unpinned documents when space permits; recents yield before pins and never write configuration. In single-pane mode put the full-path copy action beside the exact-file date in normal document flow, reducing pinned chrome to one line. Comparison retains pinned per-pane paths.

Primary document-family names open their canonical file directly; separate disclosure shows companions. Singleton subtrees become one ancestry-labelled file. Search retains canonical identity and actual ancestors; labelled Expand all/Collapse all icons sit beside it and recursive readable-file counts stay muted and trailing. Shared production styleguide and the local MDT-248 Reader r22 Pencil page illustrate these states. Native command evidence and user acceptance remain distinct in uat.md.


## UAT r23 — grouped pinned document families

Grouped pin selectors use the same source-owned navigator, retaining its grouping, counts, search and bilateral delivery. Multi-file pins have a visible chevron; single-file pins remain direct actions. Surface owners: reader-pane-toolbar.spec.md, reader-document-navigator.spec.md and reader-document-settings.spec.md. Single-pane Main path/date placement remains the r22 standard.

Reader shortcuts, the compact pane switch and the settings preview use the same `Tab` and `TabRow` as Documents filename tabs. In a single pane the underline meets the toolbar divider. The path beside the date stays muted on hover and copies on click or keyboard activation. [Toolbar contract](../../design/surfaces/reader-pane-toolbar.spec.md) and [metadata contract](../../design/surfaces/document-metadata.spec.md).


## UAT r24 — anchored family dropdowns

A family tab opens a compact, non-modal dropdown anchored directly beneath that tab, using the existing Radix Popover interaction pattern. No backdrop, centred navigator shell, page-wide blocking, close button or footer. Show the family label and readable-file count, every matching document immediately in canonical source order, the current checkmark and a separate opposite-pane arrow on each row. Remove the redundant outer family folder; retain nested paths and disambiguate duplicate filenames visibly. Exact matching, grouping membership, pin order and saved settings are unchanged.

Small families (up to eight files) need no search field. Larger families add search and a bounded internal scroller; the dropdown grows only to its content and stays within available viewport space, flipping above or shifting at edges. Keyboard arrows/Home/End and letter navigation reach files; Tab reaches the opposite action; Escape/outside dismiss without hiding reference or closing the reader. Restore the invoking tab, or a safe live source control if it disappeared; outside clicks retain their destination focus. Opening another family or All documents closes the current dropdown.

All documents retains the roomy searchable navigator and full hierarchy. Its pinned-family shortcuts may scope that existing navigator; they do not create a second layer. No redundant root expansion is required in the tab dropdown.
