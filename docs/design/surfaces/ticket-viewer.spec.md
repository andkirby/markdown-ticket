# Ticket Viewer

A ticket/document reader for following references, comparing documents and returning to previous reading locations.

**Design status:** baseline implemented through MDT-248 UAT r19; UAT r20 pinned-document navigation/settings approved 2026-11-09 and implemented; final verification/user acceptance tracked in UAT. Current verification is recorded in [MDT-248 UAT](../../CRs/MDT-248/uat.md). Later refinements in this document supersede historical drawings.

Related artifacts:
- [Main reader interactions](ticket-viewer.interactions.md)
- [Review mockups](ticket-viewer.mockups.md)
- [Reference pane](ticket-side-doc.spec.md) and [its interactions](ticket-side-doc.interactions.md)
- [UAT brief](../../CRs/MDT-248/uat.md) and [ticket UX handoff](../../CRs/MDT-248/ux-design.md)

## Owns

- Shared reader header, main document toolbar and document-picker composition.
- Device-wide ticket-details disclosure, fullscreen/Restore, main navigation and promotion presentation.
- Orientation when main is a ticket document or a repository document.
- Existing Trace Graph entry/shell and epic board action.

## Does Not Own

- Reference lifecycle/project partition: ticket-side-doc.interactions.md.
- Markdown internals: markdown-content.spec.md. Documents workspace: documents-view-navigation.spec.md.
- Global search, editing, board-order Previous/Next, arbitrary extra panes, or graph-dashboard internals.
- Modal focus/portal/body-lock primitives: frontend/src/MODALS.md. The reader uses a viewport-bounded flex composition in single, split, compact and fullscreen modes, with one stable internal main scroll region.

## Composition

```text
Modal reader
├── Pinned shared header
│   ├── TicketCode template + H1 main ticket title OR H1 repository document title
│   ├── Ticket-details disclosure (ticket mode only)
│   └── Epic action when applicable, Trace when available, Fullscreen/Restore, Close viewer
├── Optional expanded badge row
└── Reading area
    ├── Main pane
    │   ├── Pinned toolbar: Back, Forward, ordered shortcuts/All documents OR static document identity, Copy path, hand-off, Close left pane
    │   ├── Source-scoped document navigator (reader-centred dialog / constrained sheet, when open)
    │   ├── Document scroll region with timestamp/content/loading/error
    │   └── Reveal pill (reference hidden)
    ├── Divider (split only)
    └── Reference pane (ticket-side-doc.spec.md)
TraceGraphShell (existing isolated full-viewport tool)
```

## Header and identity

- Header spans the whole reader and follows the main document. Desktop target height 48px; 32px chrome buttons with 20px glyphs.
- One H1 uses the existing modal headline pattern. Ticket identity is TicketCode + separator + title; preserve configured type/epic/worktree rules.
- Priority stays immediately before the ticket key. Do not move it into the trailing metadata control. Do not repeat the main key in its document toolbar.
- Title yields space through truncation before controls disappear. Full title remains accessible through its complete accessible name and tooltip.
- Trailing order: ticket-details disclosure, epic board action if applicable, Trace Graph if available, Fullscreen/Restore, Close viewer.
- Trace and Fullscreen/Restore use compact square ghost controls. Reserve a separate close-control slot at the header's trailing edge so the absolute modal close never overlaps actions, including in repository, split and fullscreen modes.
- Ticket-details is a single ghost control containing compact current-ticket metadata glyphs and a chevron. Transparent at rest with no visible border in either disclosure state. Neutral hover, neutral press feedback and a visible keyboard focus ring. Expanded state uses an up-chevron and accent foreground, without a persistent tinted fill. Accessible name Show ticket details or Hide ticket details; aria-expanded and aria-controls.
- Hover/focus shows a tooltip only. Click/Enter/Space toggles the in-flow badge row beneath the title; there is no hover badge dropdown.
- Disclosure is one browser/device-wide preference across projects, tickets, promotion and reopen. Default collapsed; unavailable/corrupt storage falls back safely without disabling in-memory operation. Repository mode hides the control/row without resetting this preference.
- Badge row starts at 36px and wraps. It uses existing badge components/order: status, priority, type subject to TicketCode type suppression, phase, assignee, worktree, related, depends, blocks, external refs. Existing external-ref grouping/+N/unavailable states remain. Board badge filters do not remove viewer metadata.
- Expanded details and header resizing preserve the reading positions beneath pinned chrome.

### Ticket actions

- Trace Graph is an icon button, accessible name/tooltip Trace Graph; hidden when the main ticket has no standard store. It always targets the main ticket, never the reference's owner.
- Epic navigation retains the label Epics →, rows-3/arrow action vocabulary, accessible name Show {KEY} on Epics board, and destination /prj/:code/epics?epic=KEY. It leaves the reader in one navigation as specified by epic-navigation.interactions.md.
- Repository main mode has document title/source/copy/hand-off and global controls; no ticket key, priority, details, epic or Trace action.

## Main toolbar and document discovery

Approved UAT r20 target, implemented; final verification/user acceptance tracked in UAT. This supersedes the former title-trigger-only/always-show-Main-picker contract.

- Keep the existing two-line pinned toolbar band: history, pane-owned document shortcuts/All documents, fixed icon-only outline, Copy, repository hand-off when applicable and pane Close. No extra permanent navigation row. [Shared toolbar](reader-pane-toolbar.spec.md) owns width/overflow priorities.
- A multi-document ticket exposes Main, matching configured pinned paths and the current source, plus All documents and its count when space permits. These are shortcuts, not closable/open-session tabs. Missing files are omitted; a current unpinned file occupies one temporary slot.
- Labels use an optional saved short label or the existing humanised filename/namespace. Ellipsize within readable bounds before hiding complete trailing optional tabs. Preserve configured leading order; current and All documents remain reachable. Full labels/source paths remain accessible without reducing standard font size.
- All documents opens the shared [document navigator](reader-document-navigator.spec.md), scoped to that pane's owning ticket, with pinned choices, full tree, search, useful ancestry, visible selected row and separate opposite-pane actions. Opening from reference never re-scopes to main's ticket. Global ticket search stays outside this navigator.
- A ticket containing only Main has static identity and an explicit current-document opposite-pane action; omit tabs/chevron/count/navigator. Repository documents have their title/path/copy/hand-off and no ticket-document navigation.
- Back/Forward remain visit history, not tab order or adjacent board tickets. Main history is per viewer-open; reference sessions persist independently. Selection changes only its pane; explicit comparison changes the opposite pane without a third pane or history rewrite.
- Copy uses the actual displayed file's resolved project-relative path, including Main; preserve copied-check/toast feedback.
- Owner-controlled [pinned-document settings](reader-document-settings.spec.md) live in Settings > Appearance > Ticket reader. The contextual Configure pinned tabs entry opens that focused editor while preserving the reader. Broad Settings redesign is MDT-278, not a prerequisite.

## Framed, split and fullscreen layouts

- Use the base Modal and its existing dim/blur, focus trapping and body lock.
- The complete framed card is bounded to `100dvh - 2 * var(--gap-md)` including expanded details and a title clamped to two lines (full title via native tooltip); body takes the remaining height. Framed single width uses xl; split uses min(94vw,1560px). Shared header and pane toolbars stay pinned in both modes; document bodies scroll internally. This replaces the previous free-growing ticket-modal/tab-only sticky behavior.
- Fullscreen fills the app viewport without card margins. Restore returns to the prior frame and split preference. Both document locations, histories and scroll offsets survive. Browser Fullscreen API is not required; fullscreen is independent of the Trace shell.
- Split geometry and project-owned reference state belong to ticket-side-doc.spec.md. Neither column drops below 340px; retain remembered divider position and keyboard resize/reset.
- Both pane toolbars expose the same icon-only Contents control, before Copy path. The source-scoped searchable outline closes after selection; no persistent ToC overlays the last body row. See reader-document-outline.spec.md. The reference reveal pill retains its existing session affordance.
- Prose retains existing density/theme, document-source resolution, markdown pipeline and sandboxed HTML behavior. Wide tables scroll within the pane; a separate table inspection/expansion feature is not committed by r12.
- Timestamp stays above/beside content without covering a heading. Fetch failures show the existing inline error/loading treatment. Deleted main subdocs fall back to Main; removal of a reference target retains the error/session contract.

## Promotion and source ownership

| Reference document | Result of Close left pane |
| --- | --- |
| Same ticket | Its selected document fills main; ticket identity stays |
| Other ticket | Its selected document fills main; header, priority, badges and actions switch atomically to that owner |
| Repository document | Full-width document mode with its title/path/copy/hand-off; no old ticket chrome |

Close left pane is distinct from global Close viewer and reference Close. Tooltip: Close left pane; keep right document. It appears only while split. Promotion preserves source and scroll, consumes the reference slot/pill, and adds a main-history location. Main Back restores the previous main location without rebuilding a discarded split. Repository promotion uses /prj/{sourceProject}/read?doc={encodedProjectRelativePath}. Promotion pushes this route; in-session browser Back returns to the preceding ticket URL. Direct/reloaded entry opens one repository main document with no active reference/pill and no restored main history. Close viewer replaces this URL with the source /documents?file= URL. Existing Documents links retain their workspace behavior; rationale is in MDT-248 architecture.md.

### TraceGraphShell

- Opens from the `Trace Graph` action as a full-screen ticket-owned viewer.
- The shell owns app navigation: a floating semi-transparent `Back` button closes the shell and returns to the same ticket viewer state.
- The dashboard HTML does not own the back button and does not render MDT app chrome.
- **URL deep link (MDT-174):** shell open state is reflected in the URL via the reserved `#trace` hash fragment, so the URL is a shareable deep link into the graph view.
  - Opening the shell appends `#trace`; the `Back` control / overlay / Escape removes it.
  - The hash is the **single source of truth** for shell open state. No local component state mirrors it.
  - `#trace` is reserved and must not collide with legacy hash-based sub-document links; `useTicketDocumentNavigation` skips it during hash→path redirect resolution.
  - Switching sub-documents while the shell is open preserves `#trace` (document selection and graph open state are orthogonal).
  - Closing the ticket modal or switching tickets navigates to a hash-less URL, which drops `#trace` naturally — the viewer must not auto-close the shell via its own effects (that races the modal's initial `isOpen=false` state on deep-link load and strips the hash).
  - Reserved token and helpers live in `frontend/src/routes.ts` (`TRACE_GRAPH_HASH`, `TRACE_GRAPH_HASH_FRAGMENT`, `isTraceGraphHash`).
- The iframe source is ticket-based, for example:
  - `/spec-trace/trace-dashboard.html?project={projectCode}&ticket={ticketCode}`
- The dashboard HTML derives its data endpoint from `project` and `ticket`.
- The backing store path is standard and server-owned:
  - `{ticketsDir}/.trace/{ticketCode}/store.json`
- No header, title bar, store label, or other shell chrome is shown above the dashboard.
- The iframe receives the full viewport. The floating `Back` button overlays the top-left of the iframe with translucent background, border, text, and icon; it has no blur and becomes fully legible on hover/focus.
- The modal viewport variant has no outer padding, centered-card margin, rounded corners, or modal shadow. The iframe fills `100dvw × 100dvh`.
- The dashboard's own CSS and layout stay isolated inside the iframe.
- No ticket document tabs, ticket content, or TableOfContents are visible while the trace shell is open.
- This spec intentionally does not define the graph board internals. The dashboard HTML remains the owner of graph layout, filters, cards, edges, and graph-specific controls.


## States and verification expectations

| State | Trigger | Visible result |
| --- | --- | --- |
| Single ticket | Ticket opens | Shared ticket header, toolbar, content; saved details state |
| Navigator open | All documents activated | Owner/pane header, pinned choices, search/tree and explicit opposite-pane actions |
| Split | Open beside/reference link | Two aligned toolbars and independent bodies |
| Reference hidden | Escape | Single main with source-naming reveal pill |
| Details expanded | Disclosure activated | Badge flow below title; reader position retained |
| Project change | Navigate to a different project | Only that project's reference session is active |
| Promoted ticket/repository | Close left pane | One main document with its own source-specific header |
| Fullscreen | Fullscreen activated | Viewport reader; Restore available |
| Loading/error | Document fetch pending/fails | Existing content retention/inline error semantics |
| Missing ticket | Invalid ticket destination | Ticket Not Found; Close and return remain usable |
| Live update/removal | SSE changes current file | Refresh content/tree or fall back to Main without corrupting other history |

Current reader, navigation and regression evidence is recorded in [MDT-248 UAT](../../CRs/MDT-248/uat.md). Historical round results retain their original scope.

## Entry points and discovery

Returning-user design walkthrough, not runtime evidence: Main and configured pinned names reoccupy the former tab area in stable saved order, restoring one-click switching. All documents is a labelled persistent entry for multi-document tickets, not a hidden title gesture. Tail pins hidden by width remain in its Pinned section. A current source outside the visible prefix has its own current slot. One-file tickets show no false alternative. Settings is reachable from both its normal Appearance section and Configure pinned tabs in the navigator; closing it restores the originating pane without losing reading context.

Discoverability acceptance starts from the visible toolbar/settings entry and includes completion/return at default, persisted, empty-pin, narrow and short states. Scripted use of a known hidden control alone is insufficient. R20 runtime evidence and remaining human acceptance are recorded in the current UAT brief.

## Source / verification anchors

| Anchor | Path | Scope |
| --- | --- | --- |
| Host | frontend/src/components/TicketViewer/index.tsx | Main context, modal, reference, scroll |
| Header | frontend/src/components/TicketViewer/CompactTicketHeader.tsx | Compact identity and device details disclosure |
| Document navigation | frontend/src/components/TicketViewer/useTicketDocumentNavigation.ts | Canonical path authority; searchable picker presentation |
| Reference | frontend/src/components/TicketViewer/TicketSidePane.tsx | Source, copy, history and rendering |
| Behavioral contract | docs/CRs/MDT-248/requirements.trace.md | Approved canonical requirement identities |
| Verification | tests/e2e/ticket/side-doc-pane.spec.ts | Reader and regression journeys; evidence in MDT-248/uat.md |

## UAT r13 — document-dropdown review

R20 supersedes this r13 entry mechanism: All documents is the single full-collection trigger; visible shortcuts provide direct selection. Use tree semantics, keyboard arrows for movement/folder expansion, Enter for file selection and a separately focusable Open beside action. Searching expands matching ancestry without altering saved expansion and matches real file paths, configured short labels and names. Display full relative paths for repeated names. Escape restores trigger focus without hiding the reference/reader; outside pointer activation dismisses while allowing the target action. Mark current selection Main pane or Beside according to the pane, and mark the other document only when its full source identity matches. Ticket-reference Open beside is defined in ticket-side-doc.interactions.md; no global search is added here.

Picker presentation: use a visible standard --sz-icon split glyph inside each Open beside control; a single shared focus outline on search (no stacked forms-plugin ring); compact mixed-case, unbordered pane labels; selection tint spans the whole row with its accent check. Folder chevrons point right when collapsed and down when expanded, including during search.

## UAT r14 — shared toolbar standard

[Reader pane toolbar](reader-pane-toolbar.spec.md) owns both pane navigation lines, filename/owner/source identity, copy states, aligned actions and the bilateral picker transfer. It supersedes earlier single-row path-placement and duplicated owner-label examples. Same-ticket references omit the redundant key; different-ticket references expose the owning key separately. Open in Documents is repository-only. Both menus support opening a source in the opposite pane without consuming their current document.

## UAT r16 — shared document metadata

[Document metadata](document-metadata.spec.md) owns the timestamp block above content on both sides. It is in document flow, not pane-specific floating chrome. Source-owned dates and Updated at / Created at tooltips are shared with Documents view. Unknown dates stay absent; a subdocument never inherits parent-ticket dates.

## Leading document frontmatter

Ticket subdocuments and repository document mode use the same [raw frontmatter contract](documents-view-file-updates.spec.md#frontmatter-display) as Documents view and reference. Split a leading delimited block before rendering prose; show one source-keyed, initially collapsed Frontmatter disclosure after source timestamps. Its raw escaped YAML never becomes a heading, outline entry, link or derived ticket attribute. Plain/invalid/unterminated inputs retain existing extraction policy. Root ticket metadata and sandboxed HTML keep their existing owners.
