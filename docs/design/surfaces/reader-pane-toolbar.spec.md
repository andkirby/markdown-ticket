# Reader pane toolbar

Canonical MDT-248 UAT r14 standard for both sides of the reader. Runtime owner: `ReaderPaneToolbar.tsx` and `reader-pane-toolbar.css`. The shared ticket identity header remains owned by [ticket viewer](ticket-viewer.spec.md).

## Anatomy

```text
[Back] [Forward]  [other-ticket key] Document name ▾   [Copy] [Documents*] [Close*]
                 project-relative/source/path.md
```

One grid in both panes: history, flexible document identity, trailing fixed actions. Source path is the secondary line below the document name; it never competes with action alignment. The pinned band is at least 52px, with 32px action hit targets. Both source rows use the same typography, spacing, ellipsis and ghost controls. Full paths remain accessible through tooltip and copy. Truncation cannot widen the reader or hide the trailing close.

| Source | Document label | Owner marker | Documents action |
| --- | --- | --- | --- |
| Current ticket Main | Main | Shared header supplies identity | Absent |
| Current ticket subdocument | Humanized filename/namespace, e.g. Requirements / Trace | Shared header supplies identity | Absent |
| Another ticket's document | Main or humanized filename/namespace | Distinct owning ticket key before selector | Absent |
| Repository document | Parsed title, filename fallback | Source path below title | Present |

Ticket document labels derive from canonical file paths, never Markdown H1 or external Jira keys. A right document from the same ticket does not repeat the ticket key. Another ticket's key is a separate mono marker, outside the picker label. No duplicate ticket metadata header belongs to reference.

## Interaction states

- Every Copy control is visible at rest, using the same 32px ghost hit target on either side. Hover fills the hit target with `--state-hover-bg`, press uses `--state-press-bg`, keyboard focus uses one inset outline. Existing copied check/toast behavior is retained.
- History, optional Documents and close actions are ghost controls. Close uses the shared `ModalCloseButton`, stays last and aligns to the pane's right edge.
- Main pane close is available only while reference is visible and promotes reference. Reference close discards its session. Viewer close is a separate host control.
- A title/chevron is the only document-picker trigger. No extra Documents trigger or overflow ellipsis. Repository title has no ticket picker.
- Each picker row has a file-selection control and a separately focusable opposite-pane action. Main uses `ArrowRightToLine`, labelled Open {source} in right pane; reference uses `ArrowLeftToLine`, labelled Open {source} in left pane. Selection changes only its own pane. Opposite activation changes the destination, retaining the source pane and its session. Sending a reference left navigates main and preserves Back history; it is not promotion/discard.
- Hovering the nested transfer control in a hovered nonselected row must have a visibly distinct fill (`--state-nested-hover-bg`). Selected tint covers the row including its action. Glyphs remain visible, and keyboard/touch do not depend on hover.
- The narrow reference Return to main control remains history-leading; labels yield before source/actions become inaccessible. Both themes and narrow layouts share these components.
- All actions are read-only navigation or browser-local preferences; no additional write capability is introduced.

## Executable styleguide cases

[styleguide.html](../../../frontend/src/styleguide.html#reader-toolbar-cases) mounts the actual toolbar, CopyPathButton and TicketDocumentPicker. Fixtures cover single, same-ticket, other-ticket, repository, long namespaces and 320px widths. They allow local selection, opposite transfer, history, copy and close/promotion. Fixture code supplies documents; it must not duplicate production control CSS or fetch user project data.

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
