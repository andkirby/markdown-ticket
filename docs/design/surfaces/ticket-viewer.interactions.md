# Ticket Viewer — Interactions

Main-reader contract: implemented baseline through MDT-248 UAT r19; approved r20 shortcut/navigator/settings changes are pending implementation. Closure evidence: [MDT-248 UAT](../../CRs/MDT-248/uat.md).

Related: [composition](ticket-viewer.spec.md), [mockups](ticket-viewer.mockups.md), [reference lifecycle](ticket-side-doc.interactions.md), [UAT brief](../../CRs/MDT-248/uat.md).

Implementation ownership (MDT-289): committed-route visits and displayed-content readiness are separate milestones. Existing history/session/source owners remain authoritative; target/navigation adapters compose them, source-qualified viewport effects own browser restoration, and chrome/frame adapters own existing focus/dismissal/layout effects. Main restoration waits for matching settled content; reference restoration waits for displayed project/path identity and reads the live scroll map. Existing toolbar/navigation/content primitives and DOM remain intact. See [current reader ownership](../../CRs/MDT-248/architecture.md#mdt-289--reader-interaction-ownership) and [executed evidence](../../CRs/MDT-289/result.md). MDT-248 pin/human acceptance remains pending.

## Owns / does not own

Owns main visited-location history, picker intent, shared identity updates, details disclosure and promotion. Reference history/lifecycle/project persistence is owned by ticket-side-doc.interactions.md. Link classification, backend permission checks and graph internals retain their existing owners.

## Location and history

A location identifies source project, canonical relative file, ticket owner when applicable, document kind and anchor. A visited entry retains its reading position. Labels and Copy path refer to the actual displayed file, not an inferred key filename.
Main history is per viewer-open lifetime, clears on viewer close, and is not persisted. Only reference sessions persist across close. A fresh direct/reloaded reader starts with one main location and disabled main Back. Main history records visited locations, including ticket/subdoc transitions; Back/Forward is independent of the reference's stack. Forward history truncates on a new visit; consecutive identical destinations do not duplicate. Back/Forward restores selection, source context and scroll.
Same-project main navigation leaves reference untouched. Main project changes save/deactivate the old project's reference and select only the destination project's saved session or empty state. See reference interactions for restoration and stale-response rules.
No Previous/Next in board order and no viewer-local global ticket search are introduced.

## Document shortcut and navigator intent — UAT r20

| Action | Destination / side effects |
| --- | --- |
| Select a visible document shortcut | Navigate that source pane through its existing history authority |
| Open All documents | Shared navigator scoped to that pane's owning ticket; owner/pane heading is explicit |
| Select a file name | That pane; preserve the opposite source/session |
| Expand/collapse a folder | Change navigator presentation only; no toolbar row or navigation |
| Activate Open {document} in right/left pane | Opposite pane, using ArrowRightToLine from main and ArrowLeftToLine from reference |
| Open already-current source opposite | Retain existing deduplication/reveal rules |
| Filter names, short labels or relative paths | Match actual sources and useful ancestors; no navigation until activation |
| Clear search | Full tree and pinned choices; selected reading source unchanged |
| Configure pinned tabs | Dismiss navigator, open focused Settings Appearance group, preserve reader state |
| Cancel/Close/Escape in Settings | Discard unsaved pin draft, restore originating pane entry and reading state |
| Save pins successfully | Commit effective user-wide list and update both pane rails; no visit or scroll reset |

The current source and All documents are mandatory in constrained multi-document navigation; optional trailing pins yield first. A late selected pin/unpinned source occupies one current slot and never creates a persistent open-tab set. Main-only ticket identity has a direct comparison action but no selector. Repository sources have no pinned ticket navigation.

Selection and comparison are separate keyboard/touch controls. Markers compare full source identity. A reference navigator stays bound to its owner after main visits another ticket and never opens a third pane. See [navigator](reader-document-navigator.spec.md), [toolbar](reader-pane-toolbar.spec.md) and [settings](reader-document-settings.spec.md) for detailed states.

## Details preference

| Event | Result |
| --- | --- |
| Fresh profile / invalid or unavailable persistence | Collapsed default; toggling still works in memory |
| Resting metadata control | Ghost styling: transparent with no visible border; expanded uses accent foreground/up-chevron, without a persistent tinted fill |
| Hover metadata control | Neutral highlight and Show/Hide ticket details tooltip only |
| Keyboard focus metadata control | Visible focus ring and Show/Hide ticket details tooltip; no badge dropdown |
| Press metadata control | Neutral press feedback in either disclosure state |
| Click / Enter / Space | Toggle badge flow immediately below title; update global browser/device preference |
| Ticket/project navigation or viewer reopen | Apply the same remembered disclosure state |
| Ticket document promotion | Recompute metadata for new owner; keep disclosure state |
| Repository promotion | Hide ticket-only control/row; leave saved preference unchanged |

Disclosure is independent of board badge filters, project histories and fullscreen. Never expand badge labels inline in the title row on hover; adjacent actions must not move under the pointer. Badge row wrapping/disclosure must not reset document reading positions. Metadata glyphs, reference counts and Trace/Epic targets always follow main identity.
Keyboard labels and aria-expanded/aria-controls expose state without requiring hover.

## Main close and promotion

| Situation | Action | Result |
| --- | --- | --- |
| Reference visible, main visible | Close left pane | Promote reference to single main |
| Compact Reference selected | Use reference as main | Same promotion without switching to Main |
| Compact comparison | Main / Reference | Switch visible document; preserve both sessions/history/scroll |
| Single main | Close viewer | Close entire reader; no pane-close control is shown |
| Reference open | Close right pane | Discard active project's reference only; main remains |
| Reference open | Escape | Hide reference with reveal pill; main remains |

Promotion is atomic: source project/file/owner, content selection, title, priority, badges, graph availability and scroll move together. Same-ticket promotion keeps the ticket header. Another-ticket promotion uses that ticket's header. A repository document uses document title/path/copy/hand-off and no ticket-only chrome.
Append the promoted location to main history after capturing previous main context. Main Back restores that earlier reading location; it does not automatically recreate the consumed reference/split.
Consume the promoted reference slot and its reveal pill; do not leave a second hidden copy. Other projects' saved sessions remain untouched. Do not implicitly reveal a target project's unrelated reference on promotion.
If a target cannot be loaded/validated for promotion, keep the existing main/header intact and expose the failure in reference; no stale-header/new-content pairing. Focus the promoted main toolbar on success and announce its source.
Repository promotion uses /prj/{sourceProject}/read?doc={encodedProjectRelativePath}. Promotion pushes this route; in-session browser Back returns to the preceding ticket URL. Direct/reloaded entry opens one repository main document with no active reference/pill and no restored main history. Close viewer replaces this URL with the source /documents?file= URL. Existing Documents links retain their workspace behavior; rationale is in MDT-248 architecture.md.

## Fullscreen / Restore

Fullscreen toggles app-viewport geometry, not document identity or browser fullscreen state. Store the prior frame/split arrangement for Restore. Preserve both histories, selected documents, scroll, details disclosure and remembered split ratio.
Fullscreen state is local to the reader session; device persistence is required for details, not for fullscreen. Fullscreen does not open the graph shell. Restore is explicit; Escape follows the layer chain below.

## Keyboard, focus and close scope

- Tab order follows shared header, main toolbar/content, reference toolbar/content when visible.
- Tree arrow keys expand/move within the picker; Enter selects the focused destination; separately focusable Open beside exposes its complete destination name.
- Back/Forward controls are ordinary named buttons. Disabled bounds remain understandable and tooltip-accessible.
- Escape consumes exactly one active layer: picker/history menu, Trace shell, visible reference hide, reader close.
- In compact comparison the shared header and global Close stay visible. Main / Reference changes only the visible pane; Escape hides the reference session, reference Close discards it, and Use reference as main promotes it. These are separate actions.
- Reuse existing modal portal exemptions so dismissing a picker/menu cannot close the viewer behind it.
- Closing global viewer returns focus to its originating control when available; navigation/promotion focuses the committed destination toolbar.

## Failure and source-boundary rules

Async results must match the active source/location generation. Old project data cannot populate another project's header, cache identity, error fallback, history titles, scroll or saved record.
A failed navigation retains a previously loaded document with its own title/source; identify the failed target separately in the error. With no prior document show the existing path-naming empty error. Known-missing targets remain inert.
Deleted main subdocs fall back to Main; a missing reference remains a recoverable session error, never silently resolves against another project.
These behaviors are planned acceptance targets; the UAT brief records current evidence and locked route/storage decisions.

UAT r14 toolbar refinement: [shared toolbar standard](reader-pane-toolbar.spec.md) and the production styleguide case matrix supersede earlier toolbar drawings. File selection stays in its pane; a separate directional action opens it in the opposite pane. Both sides expose copy with ghost hover/focus states. Source path sits beneath the filename; only another ticket adds an owner key. Repository sources alone expose Documents hand-off.

UAT r15: inline Open {ticket} beside is an out-of-flow, line-sized ghost chip with a 24px hit target. Main comparison points/opens right; reference comparison points/opens left while retaining the reference and main Back history. Inline/context-menu icons and behavior agree; ordinary same-project ticket links follow their source pane; modified/cross-project navigation retains existing browser handling. See shared toolbar spec for flow and line-end rules.

## Current r19 document navigation

The toolbar includes an icon-only ListTree/Contents control before Copy path on each side, without a visible Contents label or an extra row. Its source-scoped On this page popup/search/hierarchy/Top replaces any earlier floating ToC depiction. Selection scrolls only its own document and closes; Escape restores the trigger without hiding reference/reader. Current contract: [reader document outline](reader-document-outline.spec.md); live production styleguide cases govern current controls. Prior contained-main-only ToC annotations are superseded.

## Ordinary ticket following versus comparison

A normal same-project ticket Main/subdocument link follows its current pane. Main follows main; reference follows reference and joins reference history while main URL/document/scroll stay unchanged. Open beside and its context-menu action target the opposite pane. Shared header identity remains owned by main. Existing repository-document delivery, cross-project navigation and explicit browser modified/new-tab behavior retain their policy.
