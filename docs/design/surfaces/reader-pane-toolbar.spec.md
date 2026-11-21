# Reader pane toolbar

Canonical standard for both reader sides. Baseline r14–r19 is implemented; UAT r20 navigation/settings changes are implemented and under verification. Runtime owner: `ReaderPaneToolbar.tsx` and `reader-pane-toolbar.css`. The shared ticket identity header remains owned by [ticket viewer](ticket-viewer.spec.md).

## Anatomy

```text
[Back] [Forward] [Main] [ordered pins] [current*] [All documents*] [Outline] [Copy] [Documents*] [Close*]
                [other-ticket key when narrow] project-relative/source/path.md
```

One grid in both panes: history, flexible document identity, trailing fixed actions. In comparison layouts the source path is the secondary line below the document name; single-pane reading places its copyable path beside the in-flow file date. Neither competes with action alignment. The pinned band is at least 52px when it carries a source path, with 32px action hit targets. Both panes use the same typography, spacing, ellipsis and ghost controls. Full paths remain accessible through tooltip and copy. Truncation cannot widen the reader or hide the trailing close.

The shortcuts and compact Main / Reference switch use the same flat underline treatment as [Documents filename tabs](document-filename-tabs.spec.md). A square tab sits on a recessed band, with an accent underline and foreground label for the current selection. The family chevron flips while its dropdown is open. Toolbar actions keep their own button treatment, and the toolbar owns the continuous divider beneath the band.

| Source | Document label | Owner marker | Documents action |
| --- | --- | --- | --- |
| Current ticket Main | Main | Shared header supplies identity | Absent |
| Current ticket subdocument | Humanized filename/namespace, e.g. Requirements / Trace | Shared header supplies identity | Absent |
| Another ticket's document | Main or humanized filename/namespace | Distinct owning ticket key before selector | Absent |
| Repository document | Parsed title, filename fallback | Source path below title | Present |

Ticket document identities derive from canonical paths, never Markdown H1 or external Jira keys. A configured optional short label may name a pinned shortcut; full filename/namespace and path remain accessible, and identity never depends on that label. A right document from the same ticket does not repeat the ticket key. Another ticket's key is a separate mono marker, outside the picker label. No duplicate ticket metadata header belongs to reference.

## Interaction states

- Every Copy control is visible at rest, using the same 32px ghost hit target on either side. Hover fills the hit target with `--state-hover-bg`, press uses `--state-press-bg`, keyboard focus uses one inset outline. Existing copied check/toast behavior is retained.
- History, optional Documents and close actions are ghost controls. Close uses the shared `ModalCloseButton`, stays last and aligns to the pane's right edge.
- Main pane close is available only while reference is visible and promotes reference. Reference close discards its session. Viewer close is a separate host control.
- All documents is the multi-document ticket navigator trigger. Do not retain a second title/chevron picker or generic overflow ellipsis. Main-only tickets and repository sources have static identity; a Main-only ticket retains a direct current-document opposite-pane action.
- Each picker row has a file-selection control and a separately focusable opposite-pane action. Main uses `ArrowRightToLine`, labelled Open {source} in right pane; reference uses `ArrowLeftToLine`, labelled Open {source} in left pane. Selection changes only its own pane. Opposite activation changes the destination, retaining the source pane and its session. Sending a reference left navigates main and preserves Back history; it is not promotion/discard.
- Hovering the nested transfer control in a hovered nonselected row must have a visibly distinct fill (`--state-nested-hover-bg`). Selected tint covers the row including its action. Glyphs remain visible, and keyboard/touch do not depend on hover.
- The narrow reference Return to main control remains history-leading; labels yield before source/actions become inaccessible. Both themes and narrow layouts share these components.
- All actions are read-only navigation or browser-local preferences; no additional write capability is introduced.

## Executable styleguide cases

[styleguide.html](../../../frontend/src/styleguide.html#reader-toolbar-cases) mounts the actual toolbar, CopyPathButton, ReaderDocumentNavigation and TicketDocumentPicker. Fixtures cover Main-only, single pane, same-ticket, other-ticket, repository, long namespaces and 340px widths. Runtime-only presets exercise default, empty and long-label configurations without owner API reads/writes. They allow local selection, opposite transfer, history, copy and close/promotion. Fixture code supplies documents; it must not duplicate production control CSS or fetch user project data.

The older styleguide reader compositions remain structural examples. This live case matrix governs toolbar anatomy and states. Browser regression targets: pane_toolbar_identity_and_actions, reference_picker_opens_in_main, toolbar_styleguide_cases, plus existing copy/history/promotion and configured-path checks. Human review is separate from automated verification.

## Inline ticket references — UAT r18

TicketReferenceLink reveals a labelled Open beside button above the whole ticket link on fine-pointer hover or keyboard focus. Use solid primary fill and primary-foreground text/icon in both themes, with a separate hover/press state and focus-visible ring. The high-contrast button replaces the earlier line-sized ghost glyph. Keep the minimum 24px target and use a pointer bridge across the gap so moving from link to action cannot dismiss it. Touch retains an explicit reachable action.

The action remains absolutely positioned and reserves no sentence width at rest, hover, focus or touch. useReferenceChipPlacement measures the clipping/scrolling surfaces and actual action size: clamp horizontally inside the source pane, prefer above and flip below when pinned chrome leaves no room. Remeasure on resize and scroll. Never create horizontal overflow or reflow prose. Offscreen source actions stay with their source rather than being pulled into view.

Main shows Open beside followed by ArrowRightToLine and opens right; reference shows ArrowLeftToLine followed by Open beside and opens left. The accessible/context-menu label remains Open {key} beside, with matching directional glyphs. Preserve native link navigation and source pane/session/scroll/main Back. Six-case production styleguide bodies exercise sentence and clipped-edge examples in both directions/themes.

## UAT r16 — shared document metadata

[Document metadata](document-metadata.spec.md) owns the timestamp block above content on both sides. It is in document flow, not pane-specific floating chrome. Source-owned dates and Updated at / Created at tooltips are shared with Documents view. Unknown dates stay absent; a subdocument never inherits parent-ticket dates.

## Compact reader navigation (r17)

Toolbars retain identical anatomy on either side. When two 340px columns plus 9px divider do not fit, the host inserts the production ReaderPaneSwitch below the shared header. Main / Reference selects one full-width pane; both keep their own toolbar, source/history/scroll. This does not hide/discard reference. Use reference as main is a separate action when Reference is selected. Viewer Close stays in the shared header. The live narrow case demonstrates both sides through the same switch.

## Icon-only document Contents (r19)

Place the shared ReaderDocumentOutline control first in the actions group, before Copy path, on either side. It uses the existing 32px ghost toolbar button and ListTree glyph, Contents tooltip and source-specific accessible name; no visible Contents text. The conditional transient popup and source heading/navigation rules belong to [reader-document-outline.spec.md](reader-document-outline.spec.md). This adds no toolbar row or height. Heading-free/sandboxed sources hide the control. Repository SmartLinks also use the bilateral labelled action through shared ReferenceLink, preserving native current-pane following.

## Ticket follow intent

Normal same-project ticket links follow within their source pane, including Main and nested ticket files. Reference updates its own document/owner/picker/history and leaves main URL/scroll intact. The separate Open beside button/context-menu action opens the opposite pane. Normal reference following and comparison use distinct delivery intents backed by the same source-safe ticket resolver.

## UAT r20 — pinned shortcuts and overflow priority

- One shared pane navigation composition, using that pane's owning ticket and the global ordered `ui.reader.pinnedDocuments` list. Main is built in when there are alternatives. Match canonical ticket-relative paths; omit absent pins without placeholders. If the whole small collection fits, remaining files may follow in source order. Do not create per-ticket pin state or closable open tabs.
- Reserve history, icon-only outline when available, visible Copy, optional hand-off/Close and the labelled All documents action before optional shortcuts. Document count may yield before the All documents label. The active document remains visible in one current slot; a late configured pin outside the prefix is the sole exception to tail removal. Keep Main leading when it fits; at minimum width it may yield if another file is active.
- Use configured short labels or filename labels at the standard UI font size. Bound long labels and ellipsize before removing tabs; never squeeze them into unreadable slivers. A readable initial layout target is roughly 6–12ch for an optional label, with actual button/icon/padding geometry measured. Remove complete tabs from the tail until the leading prefix fits; do not skip an earlier wide pin to expose a later small one. Restore in order as width returns. No wrapping, horizontal rail scrolling or font-size reduction.
- Recompute from actual available pane width on resize, divider movement, density/zoom, source and successful setting changes. A reference owner can differ from main. When necessary move its distinct owner key to the beginning of the secondary source-path line to retain current/All documents and fixed controls at the 340px split floor.
- Both panes use the same [navigator](reader-document-navigator.spec.md), [pinned editor](reader-document-settings.spec.md), selected/hover/focus tokens and opposite-pane directions. Labels/paths retain full tooltips/accessibility. A configured short label applies only to shortcut/pinned presentation; canonical file labels and source identity stay available.
- Single Main has no tabs/All documents/count/chevron but keeps a ghost current-file ArrowRightToLine/ArrowLeftToLine action. Repository mode has no ticket pin controls. Histories, copy/outline, promotion, body scrolling and source-safe errors retain their current owners.
- Current mockup owner: [reader document navigation](reader-document-navigation.mockups.md). Extend the actual-component styleguide cases for settings, empty pins, ordered overflow, long labels, single file, both owners, both themes, density/zoom and short/narrow geometry. Earlier title-trigger drawings are historical, not r20 targets.

## UAT r22 — single-pane density and recent shortcuts

When one main document is visible, the toolbar uses one navigation line and the source path moves into the document metadata row beside its date. Split/compact comparison retains pinned source paths. Fixed toolbar copy/outline/history/close access remains. The shared metadata option renders the full path as a truncating copy action; unknown dates omit only the date.

After the unchanged configured pin prefix, show at most two recently visited unpinned documents in latest-visit order. This is temporary pane/owner/viewer state, cleared on owner/project change; pins never reorder. Remove recent shortcuts before compressing/removing the configured prefix; retain the current source as the sole required exception. No persistent or closable open-tab list.

Reference hide/reveal preserves the transient recent list and order within the same viewer/project/ticket owner. The stable pane host owns it above any visibility-dependent content. Owner change and viewer close/reopen reset recents; persisted reference history remains independent.


## UAT r23 — grouped pinned document families

Family-tab presentation in this section is superseded by r24 below.

A pin with several available unclaimed members is one labelled ghost tab with a visible chevron; click opens its source-owned collection. One member remains a direct tab, none omit it. The selected member highlights its family. Recents do not duplicate group members; existing leading-prefix overflow keeps the active group reachable. Tooltip/accessible names disambiguate equal short labels.

Single-pane Main/subdocuments put the copyable full path beside the exact-file date in content. Split comparison retains pinned toolbar paths. Group menus and All documents share the existing navigator; [navigator rules](reader-document-navigator.spec.md#uat-r23--grouped-pinned-document-families) own counts, selection and dismissal.


## UAT r24 — anchored family dropdowns

A family tab opens a compact, non-modal dropdown anchored directly beneath that tab, using the existing Radix Popover interaction pattern. The panel owns the rounded outline and its rows run flush across the panel with square corners. Show the family label and readable-file count, every matching document immediately in canonical source order, the current checkmark and a separate opposite-pane arrow on each row. Retain nested paths and disambiguate duplicate filenames visibly.

Small families (up to eight files) need no search field. Larger families add search and a bounded internal scroller; the dropdown grows only to its content and stays within available viewport space, flipping above or shifting at edges. Keyboard arrows/Home/End and letter navigation reach files; Tab reaches the opposite action; Escape/outside dismiss without hiding reference or closing the reader. Restore the invoking tab, or a safe live source control if it disappeared; outside clicks retain their destination focus. Opening another family or All documents closes the current dropdown.

All documents retains the roomy searchable navigator and full hierarchy. Its pinned-family shortcuts may scope that existing navigator; they do not create a second layer. No redundant root expansion is required in the tab dropdown.
