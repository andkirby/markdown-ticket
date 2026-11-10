# Ticket Side Doc — Interactions

Canonical implemented reference-session lifecycle, routing and project boundaries through MDT-248 UAT r19. Closure evidence is recorded in [MDT-248 UAT](../../CRs/MDT-248/uat.md).

Related: [reference composition](ticket-side-doc.spec.md), [mockups](ticket-side-doc.mockups.md), [main reader interactions](ticket-viewer.interactions.md), [UAT brief](../../CRs/MDT-248/uat.md).

## Owns / does not own

Owns project-scoped reference closed/open/hidden states, its own browser-style history/scroll, link delivery and survival. Main navigation, details, fullscreen and promotion composition are host-owned. Link classification, permissions, parser, graph internals and modal primitives are unchanged owners.

## State and source model

One active reference session belongs to the reader's selected project. Retain independent sessions for other projects without rendering or loading them as the current project's content.
Each reference location identifies owning project, canonical relative file, ticket owner if any, document kind and anchor. History entries retain title and scroll using this full identity. A filename/path string alone is insufficient.
Closed means no session; open means visible; hidden means a session retained behind the reveal affordance. Main ticket hops within the same project never retarget a reference or its picker.

## Transitions

| From | Event | To / effect |
| --- | --- | --- |
| Closed | Open beside / repository link | Open; source-qualified target loads and initializes history |
| Open | Different reference selected | Open; capture current scroll, push source-qualified entry, truncate Forward |
| Open/hidden | Same current reference selected | Open/reveal/focus without duplicate entry |
| Open | Escape | Hidden; preserve current document, history/index/scroll |
| Open, compact | Main / Reference | Show selected full-width pane; preserve open reference, both sources/history/scroll |
| Hidden | Reveal pill | Open; same source/position |
| Open/hidden | Close right pane | Closed; clear active project's reference snapshot only |
| Any | Same-project main ticket link | Reference state unchanged; main changes independently |
| Any | Main project A -> B | Save/deactivate A; select B's session or empty; A paths cannot load under B |
| Any | Close viewer | Save current project session; reopening restores it hidden |
| Open | Close left pane / Use as main | Host promotes reference, consumes reference slot/pill and preserves source/scroll |

Promotion does not erase other projects' sessions. Restore is hidden; visibility is not a device preference. Project navigation must finish selecting its own state before fetching/rendering.
Legacy history policy is locked: DROP/ignore all old {projectId,ticketKey} snapshots, including valid ones; no migration and no path-owner inference. First r12 use starts with empty new-format state. Use a distinct project-keyed store with at most 50 reference entries per project; evict oldest, adjust index and prune evicted title/scroll keys. A new project never inherits another project's entries. Main history is per viewer-open only and clears on close; reference sessions alone persist.
Corrupt/unavailable new-format storage degrades safely. Reference history is browser-local reading state; it is independent of the device-wide details preference.

## Link routing and explicit picker intent

| Input | Delivery |
| --- | --- |
| Ordinary repository DOCUMENT link in either pane | Reference, using source-qualified resolution |
| Same-project ticket/epic key or ticket-file reference in main | Main ticket/document; reference unchanged |
| Same-project ticket/epic key or ticket-file reference in reference | Follow actual Main/subdocument in reference and push its Back/Forward history; main URL/document/scroll unchanged |
| Cross-project ticket reference | Existing project navigation; activate destination project/session |
| Current ticket subdocument name in main picker | Main document selection |
| Current ticket subdocument name in reference picker | Reference document selection |
| Explicit Open {ticket} beside on a same-project ticket reference | Resolve actual Main/linked file into the opposite pane: main to reference, reference to main; retain source and its scroll |
| Explicit Open {document} beside | Opposite pane; source unchanged |
| Known-missing target | Flagged/inert; no new pane |
| External link | Existing browser-tab behavior |
| In-page anchor / heading permalink in reference | Resolve the renderer ID inside reference and scroll only its body; no main URL/hash or visit-history change. An absent local target never resolves in main |
| Open in Documents | Full Documents workspace on the displayed document's source project/file |

Ticket-file classification remains authoritative for normal links, including root-style ticket/subdoc refs from repository prose. Explicit Open beside is a user-selected document destination, not a rewrite of global ticket-link classification.
Reference ticket picker scope is its source ticket. Source-based relative link resolution never changes because main navigated elsewhere. A reference click never creates a third pane.

## History, copy and async isolation

- Reference Back/Forward sits in its pinned toolbar and changes only its stack. Forward truncates on a new visit; consecutive duplicate identities do not push.
- Existing right-click history jump menus retain title over source path, nearest past first, and non-truncating jump semantics. Closing/dismissing a portal menu must not close the viewer behind it.
- Capture scroll at navigation/hide/close boundaries; restore it on history/reveal. Main history is separate.
- Copy, hand-off, link normalization, HTML sandbox, fetching, title/scroll maps, cache and error fallback all use owning project/file.
- On A -> B -> A, each project's index, history titles, content and scroll resume independently. Equal relative paths must still show different project content.
- Cancel/ignore old-context results and callbacks before applying destination state. Old requests/cache hits may not write another project's visible state or persisted snapshot.
- Rapid navigation follows committed visit order. A failed request retains loaded content/source with a clear failed-target error; no header/content owner mismatch or toast loop.
- Right Close clears only the active project. Global Close retains it hidden for reopen. Escape hides without destructive persistence changes.

## Divider

Pointer drag, ArrowLeft/Right +/-32px and double-click reset remain. Keep both columns >=340px plus the 9px divider in split; below 689px of available reader width show the Main / Reference switch and one full-width pane. Switching keeps both sessions and scroll regions; it does not hide reference. Persist the percentage as an independent layout preference. The global viewer close now belongs to the shared header rather than following the dragged main width.
Retain both internal scroll roots on split/compact/fullscreen transitions; never lose source context on resize.

## Keyboard and focus

One Escape per active layer: picker/history menu, Trace shell, visible reference hide, reader close. Fullscreen uses explicit Restore.
Open focuses source-naming reference toolbar; hide focuses pill; reference discard returns focus to main/origin; promotion focuses promoted main and announces it.
In compact mode Main / Reference switches the visible document without hiding or discarding reference. Use reference as main promotes it. The shared global Close remains exposed; pane close has a separate role. Inactive pane visibility removes it from pointer, keyboard and accessibility interaction while preserving layout and scroll.
Buttons use standard tab stops and focus-visible rings. Disabled history bounds remain tooltip-accessible; retained portal exemptions prevent an outside menu dismissal from closing the reader.

## Announcements and failures

Announce Opening {title} beside main, {title} tucked, Reading session closed, and source-labelled promotion/navigation. Include owning ticket/project where needed.
Keep the existing error boundary and first-load/replacement-failure behavior. Deleted saved documents remain an explicit error, not a fallback to another project's identically named file.
The sf-api-under-MDT history defect is recorded in UAT r12; store unit tests alone do not prove these live-context rules. Browser and asynchronous project-isolation regression evidence is recorded in the current MDT-248 UAT closure.

## UAT r13 entry clarification

A same-project ticket reference in either pane exposes a separate Open {ticket key} beside button and the same context-menu action. Ordinary same-project ticket activation follows its source pane: main stays main, reference stays reference. The inline action is visible on touch and keyboard focus (pointer hover may reveal it without layout shift). Other-project tickets retain ordinary navigation; this round does not add cross-project comparison or ticket search to the document dropdown. Resolution failure keeps the prior reference and reports the failed target. A stale completion after another open, project change or viewer close is ignored. Root-ticket Main files remain ticket-owned references; only multi-document owners expose All documents. Main-only sources have static identity and explicit opposite-pane comparison.

Ticket-owned source reads use the existing ticket Main/subdocument APIs even when ticketsPath lies outside repository documentPaths. This does not widen the Documents API's configured-path policy. Root ticket titles come from ticket metadata, not prettified filenames.

UAT r14 toolbar refinement: [shared toolbar standard](reader-pane-toolbar.spec.md) and the production styleguide case matrix supersede earlier toolbar drawings. File selection stays in its pane; a separate directional action opens it in the opposite pane. Both sides expose copy with ghost hover/focus states. Source path sits beneath the filename; only another ticket adds an owner key. Repository sources alone expose Documents hand-off.

UAT r18: inline Open {ticket} beside is a labelled, out-of-flow Open beside button with solid primary fill and contrasting text/icon, shown above the hovered/focused ticket link; retain minimum 24px target and a pointer bridge across the gap. Clamp within source edges and flip below pinned chrome when needed. Main comparison points/opens right; reference comparison points/opens left while retaining the reference and main Back history. Inline/context-menu icons and behavior agree; ordinary same-project ticket activation follows its source pane; modified and cross-project navigation retain existing browser handling. See shared toolbar spec for contrast, pointer/focus, flow and clipping rules.

## Current r19 document navigation

The toolbar includes an icon-only ListTree/Contents control before Copy path on each side, without a visible Contents label or an extra row. Its source-scoped On this page popup/search/hierarchy/Top replaces any earlier floating ToC depiction. Selection scrolls only its own document and closes; Escape restores the trigger without hiding reference/reader. Current contract: [reader document outline](reader-document-outline.spec.md); live production styleguide cases govern current controls. Prior contained-main-only ToC annotations are superseded.

## UAT r20 shortcuts and settings

Use the same ordered shortcut/navigator contract as main, resolved against reference's owner. A global short label changes presentation only, not full source identity, history, marker equality or copy. Hide trailing optional pins in saved order and preserve current/All documents. Navigator rows keep separately reachable left-directed comparison. Settings is an active top layer: Cancel/Close/Escape discards only its draft and returns focus to the originating pane entry. Successful Save updates both panes without a source/history/scroll change. See [shared toolbar](reader-pane-toolbar.spec.md), [navigator](reader-document-navigator.spec.md) and [settings](reader-document-settings.spec.md).
