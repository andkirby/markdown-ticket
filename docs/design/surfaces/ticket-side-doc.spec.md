# Ticket Side Doc

Independent reference document beside the main ticket/document, with source-owned navigation and project-isolated reading history.

**Design status:** baseline implemented through MDT-248 UAT r19; approved r20 shortcut/navigator/settings changes are implemented; final verification/user acceptance tracked in UAT. Verification scope is recorded in [MDT-248 UAT](../../CRs/MDT-248/uat.md).

Related: [interactions](ticket-side-doc.interactions.md), [mockups](ticket-side-doc.mockups.md), [host reader](ticket-viewer.spec.md), [UAT brief](../../CRs/MDT-248/uat.md).

## Owns

Reference toolbar/body, visible/hidden/closed states and reveal pill, split geometry, source provenance, reference history and project-partitioned lifetime.

## Does Not Own

Shared H1/header, main document picker/history, device details toggle, fullscreen and promotion identity: ticket-viewer.spec.md and ticket-viewer.interactions.md.
Link classification/missing flagging, markdown internals, HTML sandbox guarantees, modal base behavior and Documents workspace retain their existing owners.

## Composition

```text
Reader shared header + optional badges (host-owned)
Reading area
├── Main toolbar/body/reveal pill (host-owned)
├── Draggable divider (split)
└── Reference
    ├── Pinned toolbar
    │   ├── Back / Forward (right-click history jump menus)
    │   ├── Source-owned document shortcuts/All documents OR static single/repository identity
    │   │   └── Smaller source identity/path
    │   └── Copy path, Open in Documents when applicable, Close right pane
    └── Independent document scroll region
        ├── MarkdownContent using document variant
        └── Existing HtmlSandboxViewer for HTML
```

## Toolbar and source identity

- 52px desktop toolbar aligns with the main toolbar beneath the shared header; 32px controls/20px glyphs reuse the existing chrome pattern.
- History controls are in the toolbar. Remove the floating history chip so it cannot cover prose or tables.
- Title is prominent; source label is secondary. Same-ticket references use the shared header owner; different-ticket references show their owning key separately. Both retain the actual source path below the document label.
- Repository references show their source project/path; include project name when needed for disambiguation. Full path remains available through tooltip/accessibility and Copy path.
- Multi-document ticket references use their own ordered shortcuts and All documents navigator, independent of the left ticket. Main-only sources have no selector and retain explicit current-file comparison. Repository documents have no ticket navigation. See the shared toolbar overflow and navigator contracts.
- Copy path copies the actual displayed project-relative source, with existing copied-check/toast feedback. Open in Documents resolves that same source project/file.
- Source identity is always project-qualified internally. Identical relative paths in different projects cannot share content, cache, titles or scroll.
- Reference can show ticket-owned markdown/HTML subdocuments or repository documents. It has no second ticket metadata header; the shared header belongs to main.

## Layout

- Framed split cap min(94vw,1560px), default main width clamp(420px,46%,640px), reference fills remainder. Divider can change the ratio; neither column below 340px.
- Shared header is above both columns. Only content bodies scroll; both toolbars remain visible. The host-owned global close stays at the reader's top-right, not attached to the dragged ticket width.
- In framed split, retain the thin work-surface frame and available viewport height; fullscreen removes outer margins. Main/reference scroll positions survive all transitions.
- Divider retains 9px hit area/1px rule, col-resize cursor, primary hover/focus/drag emphasis, pointer drag, ArrowLeft/Right by 32px and double-click reset.
- Remember the split as a percentage using the existing split-preference pattern. This layout preference is independent of project history and device details disclosure.
- Both panes use the same icon-only toolbar Contents control and source-scoped transient outline (reader-document-outline.spec.md). No persistent ToC covers either document bottom. Neither controls nor prose can widen the reader when a table overflows.

## Session and close behavior

| State/action | Result |
| --- | --- |
| No reference session | Single main, no reveal pill |
| Open beside / repository link | Reference loads beside main; main location unchanged |
| Another reference opened | Replace right document; retain browser-style reference history |
| Escape | Hide reference, retain history/scroll, show source-naming pill |
| Compact Main / Reference | Show selected pane without hiding or discarding reference |
| Reveal pill | Restore current reference and its reading position |
| Close right pane | Discard only active project's reference session, return to single main |
| Same-project main ticket change | Reference owner/history/file unchanged |
| Project change | Save/deactivate old project's reference; restore only destination project's session or empty |
| Close viewer / reopen project | Persist bounded project history, restore hidden with pill |
| Close left pane / narrow Use as main | Host promotes reference, consumes its slot and adopts its document identity |

First r12 use drops/ignores all legacy project+ticket snapshots without migration. Only new project-keyed reference history persists, with 50 entries per project and oldest-entry eviction. Main history remains per viewer-open.

The reveal pill names the current document (and owner when needed); accessible name Show {document title} side pane. It remains a single button at the main content's bottom-right. Restore/history rules are defined only in the interaction contract.

## Divider junction

The separator is a 1px visible rule. Its 9px pointer/focus resize target overlaps the pane edges rather than reserving a blank gutter, so both toolbar bottom borders meet the vertical rule. Keep the conservative 689px split threshold and existing resize floors, drag/keyboard/reset behavior. Hover/focus/drag accents the same centered rule; compact mode hides the divider.

## Responsive

| Available reader-body width | Presentation |
| --- | --- |
| >=689px | Main + 9px divider + reference; each column >=340px; both toolbars pinned |
| <689px | Main / Reference switch above body; one full-width pane with its own history/source/copy/close; Use reference as main available when Reference selected |
| Constrained reader rectangle | Approved r20 full-height document navigator; bounded labels and trailing-pin overflow preserve current/All documents and fixed actions. Implemented; use available reader space, not a browser-width-only threshold. |

Below the measured split floor hide the divider; keep the inactive pane mounted with retained geometry/scroll but hidden from pointer, focus and accessibility. Opening reference selects it; main navigation selects Main; resizing preserves the last interacted pane. Main and Reference controls remain explicit; viewer Close always stays in the shared header. Switching is independent of hiding/discarding the reference session.
Resize switches presentation live without changing source identity, histories or scroll. Shared header/action placement and small-screen title treatment belong to the host.

## Failures and accessibility

- Loading keeps toolbar/source orientation; commit fetched content only to its matching source context.
- Failed replacement retains the prior loaded document and its source with an error naming the failed target; first-open failure shows a path-naming inline error. No repeated toast/refetch loop.
- Known-missing links remain flagged/inert. Deleted/inaccessible saved targets show the recoverable failure state; never rebase them under another project.
- Keep PaneErrorBoundary: a failing reference cannot unmount main or modal controls.
- Use the complementary landmark Document preview — {title}; announce open/hide/discard/promotion and source changes.
- Focus enters the reference toolbar on open, returns to reveal pill on hide, to surviving main on discard, and to promoted main on promotion.
- Full keyboard operation, visible focus, existing graph/portal Escape rules, prose/density/theme parity and sandboxed HTML remain required.

## Semantic style anchors

| Element | Reused anchor |
| --- | --- |
| Surface/prose | --background; .prose--document |
| Source label/divider | --muted-foreground; --border |
| Hover/selected/focus | --state-hover-bg; --state-active-bg/fg; --ring |
| Chrome | .modal__close and existing 32px/20px controls |
| Reveal pill | --bg-elevated; --radius-pill; active tint |
| Failure | --destructive; existing error-boundary/empty-state pattern |

Pinned toolbar/project identity and promotion require revised composition; there is no new color/token system.

## Source / verification anchors

| Anchor | Path | Status |
| --- | --- | --- |
| Reference owner | frontend/src/components/TicketViewer/TicketSidePane.tsx | Source-qualified reference content and shared toolbar |
| Session | frontend/src/components/TicketViewer/useSidePane.ts | Project-qualified reference history, visibility and scroll |
| Persistence | frontend/src/config/sidePaneSessions.ts | Legacy project+ticket snapshots are ignored; new project-keyed reference history caps at 50 entries per project, oldest evicted |
| Host integration | frontend/src/components/TicketViewer/index.tsx + useReaderSourceSession.ts | Coordinator owns source/session lifetimes; host applies project navigation, promotion and scroll |
| Rendering | frontend/src/components/MarkdownContent/index.tsx | Reuse pipeline/sandbox boundaries |
| Verification | tests/e2e/ticket/side-doc-pane.spec.ts | Implemented isolation/reader journeys; current evidence in MDT-248/uat.md |

## UAT r13 — opening another ticket reference

Use the separate Open {ticket key} beside action adjacent to a same-project ticket link, or its context menu. From main it opens the actual Main/linked document on the right without changing main; from reference it opens left while retaining the right source/session/scroll. The inline and context-menu glyphs mirror toward their destination. The compact chip floats without reserving text width, insetting over the link at clipped line ends. For a multi-document owner, right-side All documents browses that ticket's files and Main returns to its actual root. A Main-only owner has static identity and direct comparison instead of a selector. This entry is available in document prose and ticket relationship links within the reader. Normal same-project ticket clicks follow in their source pane; reference follows within reference and its history without changing main URL/document/scroll. Explicit Open beside alone transfers to the opposite pane. The document dropdown is not a global ticket search; other-project links retain existing navigation.

Ticket Main and internal references remain readable with a separate .tickets configuration; repository document path restrictions remain in effect. Main references display the ticket's real title rather than a filename-derived slug.

## UAT r14 — shared toolbar standard

[Reader pane toolbar](reader-pane-toolbar.spec.md) owns both pane navigation lines, filename/owner/source identity, copy states, aligned actions and the bilateral picker transfer. It supersedes earlier single-row path-placement and duplicated owner-label examples. Same-ticket references omit the redundant key; different-ticket references expose the owning key separately. Open in Documents is repository-only. Both menus support opening a source in the opposite pane without consuming their current document.

## UAT r16 — shared document metadata

[Document metadata](document-metadata.spec.md) owns the timestamp block above content on both sides. It is in document flow, not pane-specific floating chrome. Source-owned dates and Updated at / Created at tooltips are shared with Documents view. Unknown dates stay absent; a subdocument never inherits parent-ticket dates.

## Raw frontmatter parity

Reference, main ticket subdocuments and promoted repository reading share `DocumentFrontmatter` with Documents view. The block starts collapsed for a new source and expands independently per pane; preserve raw escaped YAML, line breaks and highlighting. Render only the extracted Markdown body as prose/heading navigation. See [the frontmatter display contract](documents-view-file-updates.spec.md#frontmatter-display).

## UAT r20 navigation boundary

[Shared toolbar](reader-pane-toolbar.spec.md) owns saved pin order, short-label/ellipsis and trailing-tab removal; [navigator](reader-document-navigator.spec.md) owns search/tree/source context; [pin settings](reader-document-settings.spec.md) owns the global editor. Right-side ordinary selection stays right; its ArrowLeftToLine opens left and retains reference/history. At narrow widths the other-ticket key may lead the path line, keeping source ownership legible. Settings save/resizing cannot navigate either pane or reset its scroll. The compact Main/Reference switch and 689px body floor remain unchanged. MDT-267's alternate picker work is folded into this shared responsive contract.
