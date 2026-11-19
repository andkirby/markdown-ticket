# Reader document navigation — mockups

MDT-248 reader navigation review states; the r22 sections below refine the earlier r20 states. Current verification is tracked in uat.md. [Toolbar contract](reader-pane-toolbar.spec.md), [navigator](reader-document-navigator.spec.md), [settings](reader-document-settings.spec.md). These schematic navigation fragments replace older title-trigger dropdown drawings. Existing shared header, ghost icon slots and source-qualified histories remain owned by their current specs.

Wireloom button text names the action for review; runtime Contents/Copy/Close stay icon-only. No PNG is a canonical implementation dependency.

## Frequent documents, current file pinned

```wireloom
window "Ticket reader — document navigation":
  panel:
    row:
      button "Back"
      button "Forward" disabled
      tabs:
        tab "Main"
        tab "Reqs"
        tab "Tasks"
        tab "UAT" active
      button "All documents · 18"
      spacer
      button "Copy path"
    text "docs/CRs/ABC-003/uat.md" muted
    divider
    text "UAT Refinement Brief" bold
```

Reqs is an optional configured short label for requirements.md, not an automatic abbreviation. The toolbar remains the existing two-line band. Outline/copy/close slots are retained by the toolbar spec.

## Full collection, opened from the left pane

```wireloom
window "Documents · ABC-003 · Left pane":
  header:
    row:
      text "Documents · ABC-003 · Left pane" bold
      spacer
      button "Close documents"
  panel:
    input placeholder="Find a document…" type=search
    section "Pinned":
      row:
        button "Reqs"
        button "Tasks"
        button "UAT"
    section "All documents · 18":
      row:
        button "Main"
        spacer
        button "Open Main in right pane"
      row:
        button "Requirements"
        spacer
        button "Open requirements in right pane"
      row:
        button "Requirements / Trace"
        spacer
        button "Open requirements trace in right pane"
      row:
        button "Review follow-up"
        spacer
        button "Open review follow-up in right pane"
      row:
        button "UAT" primary
        text "Left pane" muted
        spacer
        button "Open UAT in right pane"
    button "Configure pinned tabs"
```

Real hierarchy/search keeps disclosure and file activation distinct. Names activate their source pane; directional actions open opposite. Header/search/footer stay pinned and selected rows remain fully visible below search. Right-pane invocation names its owner and Right pane, and uses left-directed actions.

## Narrow split: leading pins yield, single-file owner has no selector

```wireloom
window "Reader — narrow source navigation":
  panel:
    row:
      col 340:
        row:
          button "Back"
          button "Forward" disabled
          button "UAT" primary
          button "All documents"
        text "ABC-003 / uat.md" muted
        text "UAT Refinement Brief" bold
      col 340:
        row:
          button "Back" disabled
          button "Forward" disabled
          text "Main" bold
          button "Open Main in left pane"
        text "ABC-006 · docs/CRs/ABC-006.md" muted
        text "Shared form service" bold
```

The fragment omits unchanged trailing icon controls to show the width priority clearly; runtime must fit them too. A distinct other-ticket owner key can move to the secondary path line. Current and All documents survive; optional tabs are removed from the tail, not arbitrarily reordered. The right source has only Main and therefore has no tabs/count/chevron/navigator, but retains direct comparison.

## Constrained navigator uses the available reader height

```wireloom
window "Documents · ABC-003 · Right pane":
  header:
    row:
      text "Documents · ABC-003 · Right pane" bold
      spacer
      button "Close documents"
  panel:
    input placeholder="Find a document…" type=search
    row:
      button "Requirements / Trace" primary
      spacer
      button "Open requirements trace in left pane"
    row:
      button "UAT"
      spacer
      button "Open UAT in left pane"
    button "Configure pinned tabs"
```

This is the full-height constrained presentation, not a second navigation model. Search and Close remain visible; the collection fills and scrolls in the remaining space. A repository source does not expose this ticket navigator.

## R22 single-pane source and stable navigation

```wireloom
window "Ticket reader — frequent documents":
  panel:
    row:
      button "Back"
      button "Forward" disabled
      button "Main"
      button "Reqs"
      button "BDD"
      button "Arch"
      button "UAT"
      button "Tasks"
      button "Review follow-up" primary
      button "All documents · 30"
    divider
    row:
      button "docs/CRs/ABC-029/review-followup.md"
      spacer
      text "2 days ago" muted
    text "Review follow-up" bold
```

Configured tabs remain in saved order. Recent unpinned sources follow them, capped at two; narrow widths remove recents before optional configured tabs. Split/compact modes retain pinned source paths. Path button copies the canonical path; full date tooltip names Updated at or Created at.

## R22 collection fragment

```wireloom
window "Documents · ABC-029 · Left pane":
  panel:
    row:
      input placeholder="Find a document…" type=search
      button "Expand all"
      button "Collapse all"
    row:
      button "Expand Requirements"
      button "Requirements"
      spacer
      text "2" muted
      button "Open in right pane"
    row:
      button "Review inputs / UAT"
      spacer
      button "Open in right pane"
```

Expand/Collapse and directional controls use production ghost icon buttons; text labels here communicate actions structurally. Requirements opens its primary file directly; disclosure reveals Trace. The single-file Review inputs folder is one canonical file item. The right-pane version mirrors transfer direction and names its own owner.


## UAT r23 — grouped pinned document families

Family-tab presentation in this section is superseded by r24 below.

Pencil adds the local page MDT-248 · Reader r23 with single-pane path/date placement, an Architecture family menu showing a trailing count of four, a compact architecture*.md / Arch settings row and a narrow active-family state. These illustrate the shared [toolbar](reader-pane-toolbar.spec.md#uat-r23--grouped-pinned-document-families), [navigator](reader-document-navigator.spec.md#uat-r23--grouped-pinned-document-families) and [settings](reader-document-settings.spec.md#grouped-family-pins--uat-r23) contracts. Existing samples use ABC/JRP data. PNG exports remain outside version control.


## UAT r24 — anchored family dropdowns

A family tab opens a compact, non-modal dropdown anchored directly beneath that tab, using the existing Radix Popover interaction pattern. No backdrop, centred navigator shell, page-wide blocking, close button or footer. Show the family label and readable-file count, every matching document immediately in canonical source order, the current checkmark and a separate opposite-pane arrow on each row. Remove the redundant outer family folder; retain nested paths and disambiguate duplicate filenames visibly. Exact matching, grouping membership, pin order and saved settings are unchanged.

Small families (up to eight files) need no search field. Larger families add search and a bounded internal scroller; the dropdown grows only to its content and stays within available viewport space, flipping above or shifting at edges. Keyboard arrows/Home/End and letter navigation reach files; Tab reaches the opposite action; Escape/outside dismiss without hiding reference or closing the reader. Restore the invoking tab, or a safe live source control if it disappeared; outside clicks retain their destination focus. Opening another family or All documents closes the current dropdown.

All documents retains the roomy searchable navigator and full hierarchy. Its pinned-family shortcuts may scope that existing navigator; they do not create a second layer. No redundant root expansion is required in the tab dropdown.
