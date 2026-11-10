# Pinned ticket document settings — mockups

Approved MDT-248 r20 review states. Related [spec](reader-document-settings.spec.md). Text labels describe action scopes; runtime reuses existing icons/ghost controls. The wider Settings redesign is MDT-278 and is not illustrated here.

## Existing Appearance shell, focused reader section

```wireloom
window "Settings":
  tabs:
    tab "Appearance" active
    tab "Board"
    tab "Sharing"
    tab "Advanced"
  panel:
    section "Ticket reader":
      text "Pinned ticket documents" bold
      text "Across all projects · Owner-managed" muted
      row:
        input placeholder="Document path" type=text
        input placeholder="Short label (optional)" type=text
        button "Add document"
      row:
        input placeholder="requirements.md" type=text
        input placeholder="Short label" type=text
        button "Move up" disabled
        button "Move down"
        button "Remove requirements"
      row:
        input placeholder="tasks.md" type=text
        input placeholder="Short label" type=text
        button "Move up"
        button "Move down"
        button "Remove tasks"
      row:
        input placeholder="uat.md" type=text
        input placeholder="Short label" type=text
        button "Move up"
        button "Move down" disabled
        button "Remove UAT"
      text "Main is always available. Missing files are skipped." muted
    section "Preview":
      tabs:
        tab "Main"
        tab "Requirements"
        tab "Tasks"
        tab "UAT" active
      button "All documents"
      text "Tabs at the end hide first when space is limited." muted
    row:
      button "Restore defaults"
      spacer
      button "Cancel"
      button "Save" primary
```

Path and optional label are editable row fields in the runtime. Blank labels fall back to filename labels; a user can enter Reqs without renaming requirements.md. The path inputs illustrate the canonical filenames; labels affect the preview without renaming files.

## Failed Save retains the draft

```wireloom
window "Pinned ticket documents":
  panel:
    text "Across all projects · Owner-managed" muted
    row:
      input placeholder="review.md" type=text
      input placeholder="Review" type=text
      button "Move up"
      button "Remove review"
    status "Could not save. Your changes are still here." kind=error
    row:
      button "Cancel"
      spacer
      button "Retry save" primary
```

## Narrow editor row

```wireloom
window "Pinned ticket documents":
  panel:
    text "Across all projects · Owner-managed" muted
    section "Document":
      input placeholder="requirements.md" type=text
      input placeholder="Reqs" type=text
      row:
        button "Move up" disabled
        button "Move down"
        button "Remove"
    text "Main is always available. Missing files are skipped." muted
    row:
      button "Cancel"
      spacer
      button "Save" primary
```

The settings body scrolls at short heights; fields stack before controls clip. Drag handles support pointer reordering; Up/Down remain required keyboard alternatives. None of these states changes another Settings control's save semantics.
