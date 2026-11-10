# Narrow picker exploration

**Superseded direction, 2026-11-09:** MDT-248 UAT r20 now owns the responsive document navigator at all widths. Do not build this older sheet independently; use the approved [navigator contract](../../design/surfaces/reader-document-navigator.spec.md) and MDT-248 execution brief. Implementation/closure is pending.

Inherited from MDT-248 design review. This bottom-sheet concept is **not shipped**; MDT-267 must evaluate it against the current collision-aware popover and confirm its responsive contract before implementation.

## Narrow screen — ticket picker sheet

```wireloom
window "Ticket reader — narrow picker":
  header:
    row:
      text "= ABC-003 • Public website search" bold
      spacer
      button "Details"
      button "Fullscreen"
      button "Close viewer"
  panel:
    row:
      button "Back"
      button "Forward" disabled
      button "Implementation ▾"
      button "Copy path"
    text "Implementation" bold
    text "Reuse the existing search service."
  sheet position=bottom title="Ticket documents":
    input placeholder="Find a document…" type=search
    row:
      button "Main"
      spacer
      button "Open Main beside"
    row:
      button "Implementation" primary
      spacer
      button "Open implementation beside"
    row:
      button "Review"
      spacer
      button "Open review beside"
```

At <640px the picker is a sheet with the same hierarchy/search/actions. The title above is visually truncated; complete identity and icon labels remain accessible. Trace/Epic actions, when applicable, retain reachable icon controls; the default example has no trace store. Header scope does not change on mobile.
