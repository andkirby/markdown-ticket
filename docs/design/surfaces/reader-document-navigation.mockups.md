# Reader document navigation — mockups

MDT-248 reader navigation examples. The [live style guide](../../../frontend/src/styleguide.html#reader-toolbar-cases) shows the production controls. [Toolbar contract](reader-pane-toolbar.spec.md), [navigator](reader-document-navigator.spec.md), [settings](reader-document-settings.spec.md).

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

Reqs is a saved short label for requirements.md. This example shows the path line used in split view. In single-pane view, the path sits beside the date above the document.

## Full collection, opened from the left pane

```wireloom
window "All documents dropdown":
  panel:
    row:
      input placeholder="Find a document…" type=search
      button "Expand all"
      button "Collapse all"
      button "Close documents"
    row:
      text "📌"
      button "Tasks"
    row:
      button "Main"
      spacer
      button "Open Main in right pane"
    row:
      button "Expand Requirements"
      button "Requirements"
      spacer
      text "2" muted
      button "Open requirements in right pane"
    row:
      button "Review follow-up"
      spacer
      button "Open review follow-up in right pane"
    row:
      button "UAT" primary
      text "Main pane" muted
      spacer
      button "Open UAT in right pane"
  footer:
    text "18 documents" muted
    spacer
    button "Configure pinned tabs"
```

The dropdown opens below All documents. Search and Close share one row. The pin strip shows Tasks because it did not fit in the toolbar. Short lists fill the panel width, and longer lists scroll between search and the footer. The accessible name identifies the ticket and pane.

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
window "All documents sheet":
  panel:
    row:
      input placeholder="Find a document…" type=search
      button "Expand all"
      button "Collapse all"
      button "Close documents"
    row:
      button "Requirements / Trace" primary
      spacer
      button "Open requirements trace in left pane"
    row:
      button "UAT"
      spacer
      button "Open UAT in left pane"
  footer:
    text "ABC-003 · Right pane · 18 documents" muted
    spacer
    button "Configure pinned tabs"
```

The sheet fills the available reader height. Search and Close stay visible, and the footer identifies the ticket and pane.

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

Configured pins stay in saved order. In a crowded toolbar, up to two recent unpinned documents follow them in document order. A tab keeps its position when revisited. Narrow widths remove recents first. The path copies on activation, and the date tooltip shows when the file was updated or created.

## R22 collection fragment

```wireloom
window "Documents · ABC-029 · Left pane":
  panel:
    row:
      input placeholder="Find a document…" type=search
      button "Expand all"
      button "Collapse all"
      button "Close documents"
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

In All documents, an overflowed family shortcut narrows the picker to that family. Use All documents in the footer to return to the full list.
