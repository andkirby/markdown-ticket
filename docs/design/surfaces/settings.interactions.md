# Settings workspace — interactions

MDT-278 implemented interaction contract. See [the result](../../CRs/MDT-278/result.md) for executed evidence and remaining integrated gates. Related: [spec](settings.spec.md), [mockups](settings.mockups.md). Owns query/navigation, draft/commit feedback, editor dismissal and return precedence. Domain validation and authorization remain with their current owners.

## Identity and state

Identify a preference by stable setting key plus storage resource/scope and project identity where applicable. A response for project A cannot update project B's row. Reopen and explicit reload reconcile confirmed values only for identities that remained clean since read start; newer drafts/pending writes and superseded loads take precedence. Retain the confirmed value separately from an input draft, submitted candidate and newest requested value.

Ordinary scalar state progresses through `idle → editing → saving → saved` or `error`. Invalid input stays in editing with an explanation; it does not issue a write. Compound editor drafts are separate from this scalar state.

## Automatic commits

- Toggles, checkboxes and selections commit a completed user choice immediately. For text/numbers/hex, commit a valid completed draft on Enter or blur. Enter followed by blur cannot submit twice. IME composition is not a completed edit.
- Do not issue a write when the candidate equals the confirmed value and there is no newer pending change. Local preview may be optimistic for reversible appearance choices; shared authoritative consumers converge on the returned effective value.
- One mutation owner orders writes for a resource. Coalesce unsent ordinary values for the same identity; never reorder or coalesce explicit access operations. An older acknowledgement cannot clear a newer draft, overwrite a newer choice or announce that the newest choice was saved.
- Keep Saving close to the affected row. Announce Saved only after the correct request is acknowledged. Success feedback is brief and does not move focus or create a toast for every preference.
- On failure, preserve the attempted value separately; show the last confirmed value as effective, an inline explanation and Retry for that identity. Retry uses the newest still-relevant candidate. Unknown transport outcomes require read-back/reconciliation before repeating a non-idempotent operation.
- If persistence succeeded but consumer refresh failed, report that distinction. Retry refresh rather than writing again or repeating an access action.
- Category/query changes and closing the workspace do not cancel an admitted write or lose its result. The mutation owner outlives the visible category. A failure after workspace dismissal uses the existing notification channel with an action returning to the affected setting. Never silently report Saved or silently store an invalid draft.
- Lock/sign-out/access downgrade invalidates privileged UI results, unsent privileged candidates and automatic retry eligibility. Server authorization still decides whether an admitted mutation is permitted.

## Focused editors

| Editor/action | Commit | Dismissal |
| --- | --- | --- |
| Color popover | Preset selection immediately; valid hex on Enter/blur | Escape closes; invalid incomplete text is discarded; pending acknowledged choices remain; return focus to trigger |
| Pin editor | Apply validates and submits one complete ordered list through the existing feature command | Cancel/Close/Escape discard only its draft; source reader is unchanged |
| Sharing editor | Apply submits one selected visibility for the captured project | Cancel/Close/Escape discard draft; main page continues showing saved visibility |
| Grant creation | Create submits the complete name/project/expiry form | Cancel discards draft; raw token shown only once after success |
| Invite/rotate/revoke | Explicit existing command/confirmation | No automatic retry that could create a second operation; reconcile uncertain outcome |

Only one editor is active. Opening a pin editor from the reader first dismisses the navigator. Editors use existing overlay/focus primitives; do not leave an active reader focus trap under the workspace. Do not auto-commit a compound draft when the project, category or dialog changes.

Project switch with a dirty compound editor offers Keep editing or Discard before changing its target; it never applies the draft implicitly. Explicit Cancel/Close/Escape follows the editor's documented dismissal contract. The reused MDT-248 editor exposes Apply/Cancel in this workspace; its standalone Save pins contract and drag algorithm remain compatible.

Edit project details opens the existing project form for the selected Settings project. Settings stays in view and yields interaction to the form and its confirmation dialogs. Closing the editor returns focus to Edit project details. Manage access carries that project to Access and focuses its heading.

The Appearance color picker opens with the current project first and filters the loaded list by name or code. Each option shows its custom or automatic color. Arrow keys move through the options and Enter chooses the color target. Escape returns focus to the trigger. Selecting a target changes the two project previews and their color editor without issuing an accent write.

## Search

- Search labels, descriptions, category names, existing configuration keys and bounded synonyms. Examples: `type`, `badge`, `hover`, `preview`, `Markdown density`, `pinned tabs`.
- Build category browsing and search from the same presentation entries. Filter by current capability/exposure before indexing or counting; omit forbidden settings, identities, secret values and file-only fields.
- Default is all permitted settings in the current context. Scope filters are explicit. Empty results never widen the project scope.
- Rank exact label/key, label prefix, then descriptive/synonym matches; use stable category/entry order for ties.
- Results render in the main content viewport and show help, category breadcrumb, scope and saved value/availability. Desktop categories remain in navigation; category scrolling never scrolls search away. Select/Enter navigates to the one canonical control, focuses it and briefly highlights the row. A compound setting opens its canonical focused editor after orientation.
- Back to results restores query, scope, selected result and main-content scroll position, then focuses search. Active selection follows a permitted stable setting key and falls back to the first match if that key disappears; no ARIA reference targets a removed result. Explicit Clear search, input clearing and Escape restore the category or narrow-screen category index where the query began, even after opening a result in another category. Choosing a category opens that destination and clears the query. Search does not switch projects or expose another project's metadata implicitly.

## Keyboard and focus precedence

1. An open dialog/popover receives Escape first; close/discard according to its contract and restore its trigger.
2. With no editor, Escape clears active search first. Otherwise it returns from Settings to its captured originating task.
3. Cmd/Ctrl+K focuses Settings search only while this workspace owns interaction; global search outside Settings is unchanged.
4. Tab reaches search, navigation, content controls and local actions in logical order. Arrows navigate search results while the search input owns result navigation; Enter opens the selected result. Standard native control arrow behavior is preserved inside fields.
5. Validation/transport feedback is announced and associated with the field. Do not steal focus on a background failure. Apply may focus the first invalid compound field.

Restoring Settings preserves the original route/subdocument, source pane, scroll and history. Return focus to the original trigger or a surviving equivalent. Honor reduced motion for search-target highlighting.

Close Settings is the single workspace dismissal action. All categories and Back to results remain available as navigation within the workspace.

## Loading, empty and restricted states

Show category/context while loading; disable only affected unavailable controls. Load failure offers Retry and never stages defaults as a write. Empty Access shows one Create read access action. Read-only values remain readable only where the caller is already permitted to see them; this redesign grants no new Settings access.

## Executable owners

The scalar session lives for the mounted Settings compatibility entry, including when its visible workspace is closed. Category/search views do not own admitted writes. Concrete config and accent adapters retain authoritative response values; the accent adapter uses only `PATCH /api/config/selector/accent` and never posts a selector snapshot. Existing read-access and sharing commands stay outside the scalar queue.

Focused editors suspend workspace interaction and retain their captured project. Explicit project-detail entry captures the selected Settings project for the existing editor, while the originating reader stays on its own project. Removing a sharing project retires that editor's UI results and restores workspace interaction. Once an explicit operation's outcome is unknown, access management offers read-back before repeating it.

See the implementation result for deterministic session/read/lifetime tests, actual component checks, wrapper-owned browser journeys, styleguide screenshots and known MDT-248 drag limits. Historical architecture/design-review documents remain proposal and design evidence.
