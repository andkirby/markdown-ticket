# Ticket Viewer — Mockups

**R20 navigation supersedes the historical drawings below.** Current shortcut, full-navigator, narrow-owner and single-document states are in [reader document navigation](reader-document-navigation.mockups.md). These older drawings preserve header/lifecycle discussions; their title/chevron picker controls must not be implemented for r20.

Canonical review states for the [viewer spec](ticket-viewer.spec.md) and [interactions](ticket-viewer.interactions.md). **Implemented reader hierarchy through MDT-248 UAT r19; schematic diagrams, not runtime screenshots.**
The shared shell belongs here; split/reference states belong to [side-pane mockups](ticket-side-doc.mockups.md).

**Review images:** local PNGs were discarded at closure. The live production styleguide and current toolbar/outline specs govern controls and interaction states.

The specs and embedded Wireloom below are self-contained and govern hierarchy, source labels, counts and ownership. Wireloom uses text labels for icon buttons so their scopes remain reviewable; runtime uses the existing icon set. Historical diagrams below retain the layout discussion; later r14–r19 annotations supersede their controls.

## Default single ticket — details collapsed

```wireloom
window "Ticket reader — single":
  header:
    row:
      text "= ABC-003 • Add public website global search for JRP-95" bold
      spacer
      button "Show ticket details" id="tv-details"
      button "Trace Graph" icon="tech"
      button "Fullscreen"
      button "Close viewer"
  panel:
    row:
      button "Back" disabled
      button "Forward" disabled
      button "Implementation ▾" id="tv-picker"
      spacer
      button "Copy path"
    divider
    text "Implementation" bold
    text "Reuse the existing search service and index public content."
    text "Search behavior" bold
    text "Return matching public documents while preserving source context."
```

Priority is the leading TicketCode glyph, not a moved metadata button. The single H1 is the ticket identity; main toolbar does not repeat its key. Header and toolbar stay pinned while prose scrolls. Trace is conditional on the main ticket's store. Both details/Trace/Fullscreen/Close are icon controls in the runtime; labels above convey accessible names.

## Details expanded — header fragment

```wireloom
window "Ticket reader — details expanded":
  header:
    row:
      text "= ABC-003 • Add public website global search for JRP-95" bold
      spacer
      button "Hide ticket details" primary
      button "Trace Graph" icon="tech"
      button "Fullscreen"
      button "Close viewer"
    row:
      chip "In Progress" accent=warning
      chip "Medium" accent=warning
      chip "95 59 68"
  panel:
    row:
      button "Back"
      button "Forward" disabled
      button "Implementation ▾"
      spacer
      button "Copy path"
```

The ordinary badge flow is directly below title, not a popover. This is one browser/device-wide preference across tickets/projects/reopen. Hover/focus only adds tooltip/highlight. Badge wrapping preserves the reading position; board badge filtering is separate. External links are existing reference-group controls, not generic chips in the runtime.

## Main document picker — Open beside

```wireloom
window "Ticket reader — document picker":
  panel:
    row:
      button "Back"
      button "Forward" disabled
      button "Implementation ▾"
      spacer
      button "Copy path"
    divider
    input placeholder="Find a document…" type=search
    row:
      button "Main"
      spacer
      button "Open Main beside"
    row:
      button "Acceptance matrix"
      chip "Beside"
      spacer
      button "Open acceptance matrix beside"
    row:
      button "Architecture ▾"
    row:
      text "Architecture /"
      button "Main"
      spacer
      button "Open architecture/Main beside"
    row:
      text "Architecture /"
      button "Trace"
      spacer
      button "Open architecture/trace beside"
    row:
      button "Implementation" primary
      chip "Main pane"
      spacer
      button "Open implementation beside"
    row:
      button "Review"
      spacer
      button "Open review beside" id="tv-open-beside"
```

This frame shows only the toolbar and its open picker, not a second permanent sidebar. The row's name and split-icon action are independent controls. Folder indentation models the tree; no new tab row appears. The main document remains unchanged when Open beside replaces the existing reference. Full source identity controls Main pane/Beside markers.

## Promotion — another ticket becomes single main

```wireloom
window "Ticket reader — promoted ticket document":
  header:
    row:
      text "↑ ABC-008 • Index public website content" bold
      spacer
      button "Hide ticket details" primary
      button "Trace Graph" icon="tech"
      button "Restore"
      button "Close viewer"
    row:
      chip "Open"
      chip "High" accent=warning
      chip "68"
  panel:
    row:
      button "Back"
      button "Forward" disabled
      button "Architecture ▾"
      spacer
      button "Copy path"
    divider
    text "Architecture" bold
    text "The index contains only public website content."
```

This follows Close left pane with ABC-008/architecture as the reference. No divider, empty column or pane close remains. Header, priority and all metadata belong to ABC-008; expanded preference survives. Back returns to the earlier main location without recreating the split. The sample's Trace icon assumes the promoted ticket has a store.

## Promotion — repository document becomes single main

```wireloom
window "Reader — promoted repository document":
  header:
    row:
      text "Public website search" bold
      spacer
      button "Restore"
      button "Close viewer"
  panel:
    row:
      button "Back"
      button "Forward" disabled
      text "sf-api/docs/prd/cms/public-search.md" muted size=small
      spacer
      button "Copy path"
      button "Open in Documents"
    divider
    text "Search API" bold
    text "Public search accepts a query and returns grouped results."
```

Repository mode has no ticket key, priority, details or Trace action. Details preference is retained without rendering a badge row. There is no repository-picker chevron. Uses /prj/{sourceProject}/read?doc={encodedProjectRelativePath}. Fresh/reloaded entry has no active reference and one main location. In-session Back returns to the preceding ticket; Close replaces with the source Documents workspace URL. Main history clears when the viewer closes.

## Narrow screen — current picker

Both panes retain the searchable, collision-aware document popover. Compact Main / Reference switching preserves each source and scroll position. A bottom-sheet alternative was moved to [MDT-267 exploration](../../CRs/MDT-267/ux-design.md); it is not part of the shipped reader.

## Trace graph shell — preserved tool boundary

```wireloom
window "Ticket reader — Trace Graph":
  panel:
    backbutton "Back"
    text "Trace dashboard iframe" muted
```

Back floats over the existing isolated full-viewport iframe. The dashboard owns its own UI. #trace remains the source of truth; no reader document toolbar/content/ToC is visible over the tool.

## Loading and failures

Use the default shell above with the relevant document body replaced by Loading… or a role=alert failure. Keep header/navigation usable and source-labelled. Missing tickets use Ticket Not Found; missing main subdocs fall back to Main. Reference first-load/replacement/crash behavior is owned by the side-pane mockups/spec.

## Semantic review anchors

Reuse .modal__headline, TicketCode priority template, .badge[data-*], .modal__close, --state-hover-bg and --state-active-bg/fg. New compositions are disclosure, title-triggered picker, independent main history and source-safe promotion. No new palette or hand-built modal is proposed.

The details disclosure uses ghost styling in collapsed and expanded states: no visible border or persistent fill. Expansion is signalled by accent foreground and an up-chevron; hover/press use neutral tokens and keyboard focus keeps a visible ring. Picker selection retains its own selected-state styling.

UAT r13 picker annotation: search reveals matching collapsed descendants with only their real ancestry. Keyboard arrows navigate the tree; Escape/outside activation dismiss it. Current-row markers reflect the pane (Main pane/Beside); repeated names show their relative source paths. No separate Documents trigger, overflow menu or ticket search is introduced.

UAT r14 toolbar refinement: [shared toolbar standard](reader-pane-toolbar.spec.md) and the production styleguide case matrix supersede earlier toolbar drawings. File selection stays in its pane; a separate directional action opens it in the opposite pane. Both sides expose copy with ghost hover/focus states. Source path sits beneath the filename; only another ticket adds an owner key. Repository sources alone expose Documents hand-off.

## UAT r17 geometry correction

Every reader state above is a viewport-bounded flex card, including title, expanded details, pane switch and toolbars. Framed card leaves gap-md at each vertical edge; fullscreen has no margin. Content scrolls internally in single and split states. At less than 689px available body width, insert Main / Reference controls below the shared header and show one full-width pane; both documents retain history/scroll. Keep global Close visible. Main ToC stays inside main; Top scrolls main only. Earlier overlay/return descriptions are superseded by this compact switch.

## Current r19 document navigation

The toolbar includes an icon-only ListTree/Contents control before Copy path on each side, without a visible Contents label or an extra row. Its source-scoped On this page popup/search/hierarchy/Top replaces any earlier floating ToC depiction. Selection scrolls only its own document and closes; Escape restores the trigger without hiding reference/reader. Current contract: [reader document outline](reader-document-outline.spec.md); live production styleguide cases govern current controls. Prior contained-main-only ToC annotations are superseded.
