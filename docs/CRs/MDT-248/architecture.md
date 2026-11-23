# Architecture: MDT-248

## Implemented architecture — closure review 2026-11-02

The baseline reader is implemented through UAT r19; the r20 implementation below is under final verification. [UX contract](ux-design.md), canonical trace and the current ownership below govern the shipped structure. Earlier round sections record design/implementation history; they do not assert remaining work. [UAT](uat.md) records verification scope.

## Ownership

| Owner / seam | Implemented responsibility |
| --- | --- |
| TicketViewer/index.tsx | Compose main route context, reference, promotion, fullscreen and stable scroll roots |
| useReaderSourceSession.ts (MDT-283) | Qualify route metadata and delegate ticket reads; cancel repository main loads; coordinate existing main-history lifetime and reference hydration/save/discard |
| useSidePane.ts + config/sidePaneSessions.ts | Project-qualified reference history, visibility, title/scroll state and bounded persistence |
| TicketSidePane.tsx + sidePaneDocs.ts | Source-owned fetch/cache/error fallback, rendering and shared reference toolbar |
| useTicketDocumentNavigation.ts | Canonical ticket file/path resolution and selected-document navigation |
| useMainPaneHistory.ts | Per-viewer-open main visits, scroll snapshots, pending restore and Back/Forward model |
| TicketDocumentPicker.tsx + ticketDocumentPickerRows.ts | Owner-scoped tree, search and expansion state; r20 composes this with ordered shortcuts and All documents |
| TicketDocumentPickerRow.tsx + ticketDocumentPickerNavigation.ts | One tree row with opposite-pane action; keyboard navigation without duplicating selection state |
| ReaderPaneToolbar.tsx + CopyPathButton.tsx | Symmetric filename/owner/path, history, outline, copy, repository hand-off and close controls |
| CompactTicketHeader.tsx + config/readerPreferences.ts | Main ticket identity, full badge styling and device-wide disclosure; no ticket chrome in repository mode |
| ReaderDocumentOutline.tsx + useDocumentOutline.ts + readerOutlineNavigation.ts | Source-scoped rendered headings, transient search/current section and keyboard navigation |
| ReferenceLink.tsx + SmartLink/documentDelivery.ts | Shared bilateral comparison presentation and explicit destination intent; ordinary classification/delivery preserved |
| useTicketReferenceDelivery.ts + ticketReferencePaths.ts | Resolve actual ticket files through existing source/read policy before changing a pane |
| useReaderPaneLayout.ts + ReaderPaneSwitch.tsx + reader CSS | Measured split/compact switching, full viewport bounds and persistent reading positions |
| DocumentMetadata.tsx + RelativeTimestamp.tsx | Shared in-flow source dates and explicit Created/Updated tooltip labels |
| styleguide/readerToolbars.tsx | Interactive production case sessions; ReaderToolbarCasePane renders each pane and readerToolbarCaseModel defines fixtures |
| routes.ts + ProjectRouteHandler + ProjectOverlays | Central dedicated reader URL, document-mode derivation and props-only composition |

Picker and outline helpers split rendering/keyboard concerns without creating new navigation state. Shared runtime slices were executed sequentially; the canonical tasks retain their ownership/gates.

## Source identity and project boundary

A document location includes its owning project, canonical relative file path, ticket owner when applicable, document kind, and anchor. A view-history entry also retains reading position. Resolve paths using the source document's project, never the main ticket's current project by convenience.
Cache, titles, scroll keys, fetches, hand-off, HTML sandbox context and missing-target checks share this identity.
On project transition: capture/save the old project's session; select the target project's session (or empty); invalidate old callbacks/requests before rendering target state. A pending old request may populate only its source-owned cache, never the new project's UI or snapshot.
An ordinary same-project ticket link follows its source pane: main changes main; reference changes reference while preserving main URL/document/scroll. References from another ticket remain identified by their actual ticket. Cross-project main navigation switches the session partition; it does not reinterpret the old history.
Legacy project+ticket records are dropped/ignored. The new project-keyed store caps reference history at 50 entries per project, evicting oldest; no migration or path-owner reinterpretation is allowed.

## Historical r12 failure mechanism — pre-fix source evidence

- Host restoration exits while hasSidePaneSession or sessionOriginRef is set.
- useSidePane histories/titles/scrolls carry bare paths with no source project.
- TicketSidePane cacheRef is keyed only by currentPath.
- Its default fetcher captures the current projectId; hand-off also uses the current route project.
- Thus changing the route project can leave an old history paired with a new fetch context, consistent with the user's sf-api path shown under MDT. This was the pre-fix diagnosis; current project-isolation verification is recorded in uat.md.
- The persistence helper's existing project+ticket tests pass; they do not exercise the host transition.

## Reader composition and transitions

Shared header owns main identity/actions. Both toolbars are pinned below it. Bodies scroll independently; retain scroll on disclosure, split/frame/fullscreen changes. The remembered percentage is clamped for both 340px columns plus the 9px divider. Below 689px of measured reader-body width, Main / Reference explicitly selects a full-width pane.
The badge row uses a browser/device preference with safe fallback, not backend/project configuration. A repository main document hides ticket chrome without erasing the preference.
Open beside is explicit picker intent and preserves main. Link semantics outside the viewer and ordinary ticket-key normalization remain unchanged.
Promotion must commit the right document and its source/owner/metadata/selected path together, consume the reference slot, keep scroll and append a main-history location. Repository promotion uses the dedicated reader route and entry/back/close contract below. Preserve prior main location for Back; do not rebuild a discarded split automatically.

## Locked implementation decisions — user review follow-up

### Storage and history lifetime

- DROP legacy project+ticket snapshots. Do not migrate or reinterpret their paths. First r12 load with no new-format state starts every project's reference history empty.
- Use a separate versioned, project-keyed browser store. Retain at most 50 reference entries per project, oldest first eviction; adjust the current index and prune evicted title/scroll/cache references consistently. Other projects are unaffected.
- Main history is per viewer-open lifetime only, remains available through in-session ticket/repository promotion, and is cleared when the viewer closes. Fresh/reloaded reader entry has a single main location and disabled main Back. Reference sessions alone persist across viewer close; details disclosure is a separate device preference.
- Slice order: TASK-11 -> TASK-12a -> TASK-12b -> TASK-13. Each has one editing owner and its own GREEN gate.

### Repository promotion route — decision: dedicated reader route

Use `/prj/{sourceProject}/read?doc={encodedProjectRelativePath}`, built by the central route helpers. The doc value is the owning project's canonical relative file path, encoded once. Reuse existing project resolution, read authorization and path validation; invalid/missing/unreadable targets show the reader's recoverable error without retargeting another project.

| Entry/action | URL and result |
| --- | --- |
| Promote repository reference | Push the dedicated read URL, preserve the current viewer-open main stack/scroll, consume the active reference, show document-mode H1/path/copy/hand-off without ticket metadata |
| Reader main Back in that open session | Restore the previous main location and its ticket/subdoc URL/scroll; do not resurrect the consumed reference |
| Browser Back after promotion | Native preceding ticket URL returns; integrate with the same main-location authority without double-pushing another history entry |
| Fresh direct link or reload | Reader opens document mode with this one main document, no active reference/pill and no restored main history; saved project reference records remain stored but are not auto-attached to this entry |
| Close viewer in document mode | Replace the read URL with `/prj/{sourceProject}/documents?file={encodedProjectRelativePath}`; land on the existing Documents workspace with that file selected and avoid a Back bounce into the closed reader |
| Open in Documents | Same explicit source-owned Documents destination |
| Existing Documents URL | Continue opening the Documents workspace; never infer reader mode from an ordinary /documents?file= link |

Choice rationale: current App.tsx/routes.ts already route /documents and /documents/* to the existing workspace, and buildDocumentPath is used for normal hand-off/link behavior. Reusing that exact URL for a reader would require invisible state to distinguish two surfaces or change established deep links (contrary to C6). A dedicated route makes the view explicit and shareable. State-only promotion is rejected because it leaves a stale ticket URL and cannot reload the document. Route constants/builders remain in routes.ts, the route table stays declarative in App.tsx, and lifecycle/navigation stays in the route owner and one reader controller.

### Visual references

Review images are optional local pre-development aids, excluded from Git. The picker image contains obsolete controls/order and header counts are illustrative. Implement the self-contained canonical specs/Wireloom contracts. Keep warnings while images are used locally; delete them after implementation and UAT are complete.

## Preserved constraints

- C3: one Escape layer per press, active portal menu/picker first, trace shell, visible reference hide, reader close. Restore is explicit and fullscreen is orthogonal.
- C4/C5: existing markdown pipeline, density/theme, HTML sandbox, complementary reference landmark and announcements. Source context remains correct after promotion.
- C6/C7: document delivery remains viewer-local; known-missing links remain inert.
- Retain pane error boundary, stable toast API, cancellation of stale loads, graph #trace contract and epic board destination.
- Reuse authFetch and current services; CLI/shared/backend business rules are not copied into the reader.

## Source / verification anchors

TicketViewer/index.tsx; TicketSidePane.tsx and useSidePane.ts; config/sidePaneSessions.ts; CompactTicketHeader.tsx; tests/e2e/ticket/side-doc-pane.spec.ts; config/sidePaneSessions.test.ts.
Canonical obligations and planned test paths are in architecture.trace.md/tests.trace.md. Existing runtime files are anchors, not evidence of r12 completion.

## UAT r13 — explicit ticket-reference delivery and picker correctness

Extend the existing DocumentDelivery context with an optional same-project ticket-reference intent. SmartLink retains ordinary router-link semantics and adds a sibling ghost Open beside button plus the existing Radix context-menu primitive only when the viewer provides this intent. No nested interactive controls or new global search. Cross-project links retain their established main-navigation/session-switch behavior. Resolve the ticket with dataLayer.fetchTicket and its actual filePath/subdocument tree; normalize to a project-relative path anchored at configured ticketsPath. Never synthesize a slug from a key. Ignore superseded, closed-viewer or changed-project requests; failed resolution reports an error without changing right history. All successful opens use the existing scroll-transfer/openDocument authority.

Reference ownership is derived for root ticket files as well as subdocument paths. Resolve owner metadata lazily for that source context, guard asynchronous completion, and use the same canonical relative-file helper for Main/subdocument selection. The picker remains owner-scoped after main changes.

The shared picker filters actual ancestry by row depth, expands retained ancestors during search, restores user expansion after clearing, dismisses on outside activation/Escape, and uses an accessible tree with keyboard movement and sibling Open beside buttons. A pane-role property gives correct Main pane/Beside markers. Reuse existing menu surface and hover/press/focus tokens; selected rows use tint plus an accent check.

R13 regression follow-up: root-file promotion extracts its actual ticket owner from the configured tickets area, not a slug-normalized key; HTML subdocument extensions remain intact. Current history observation records the committed URL immediately, independently of previously painted content; selection and viewport restoration wait for their matching source (see Closure history corrections and MDT-289 ownership below).

## R13 configured-path correction — 2026-11-01

Live report: ABC .tickets/ABC-008-add-takeoff-form-to-shared-website-forms.md failed in the reference. A read-only request confirmed Documents content returns 403 File is outside configured document paths; the existing CR read returns 200 with the expected actual path/title/content. Earlier r13 fixtures used docs/CRs inside documentPaths, masking this boundary.

Side-pane fetching dispatches by source ownership in sidePaneDocs.fetchReferenceDocument: ticket Main uses dataLayer.fetchTicket (verify the actual slugged filePath), ticket subdocuments use dataLayer.fetchSubDocument, repository documents retain defaultFetchContent/Documents API. Pass configured ticketsPath into this adapter. Reuse current authentication, permissions and project-qualified caches; no server route, path policy or server process change is required. Main title uses ticket metadata instead of humanizing the slug.

Picker split actions use Lucide PanelRightOpen with explicit --sz-icon dimensions; no intrinsic-size SVGs. Search suppresses the forms plugin's extra ring and keeps the shared single focus outline. Selection tint spans the whole row; pane markers are compact unbordered text. Folder chevrons show right/down for collapsed/expanded ancestry, including search-expanded folders.

## UAT r14 — toolbar ownership

ReaderPaneToolbar.tsx + reader-pane-toolbar.css own history/identity/path/trailing-actions anatomy on both sides. Reuse CopyPathButton toolbar variant and ModalCloseButton. Remove superseded per-pane header/control styling. Ticket filename labels derive from ticketReferencePaths, never Markdown H1. Reference ownership is separate from the selector and omitted for same-ticket sources. Repository identity alone receives Documents hand-off.

TicketDocumentPicker exposes onOpenOpposite in both panes. Reference resolves its actual owner/file through existing project-relative helpers and calls the delivery seam's openMainDocument. TicketViewer saves main scroll and uses existing route builders; it retains the reference rather than invoking promotion/discard. Main history continues its existing location lifecycle. Configured ticket-path read dispatch and stale resolution protection from r13 remain unchanged.

styleguide/readerToolbars.tsx supplies fixture data and mounts the production toolbar/picker through the existing standalone styleguide bundle. Only case layout is local CSS. Six cases and both themes exercise shared production states. New --state-nested-hover-bg is a foreground mix over the normal hover tier, making a nested transfer affordance visibly distinct on a hovered row. Canonical visual owner: docs/design/surfaces/reader-pane-toolbar.spec.md.

## UAT r15 baseline (visual geometry superseded by r18) — floating reference chip and scoped delivery

TicketReferenceLink + smart-link.css own the compact absolute chip. The wrapper holds only the native link in flow, with no comparison gap/width reservation. The button is centered on the line, with icon/minimal padding, inherited text sizing, and a separately enlarged 24px pseudo-element hit area. Fine-pointer reveal enables pointer events only while hovered/focused; normal native navigation stays on the link.

useReferenceChipPlacement measures the link against viewport and overflow-clipping ancestor bounds. At an inline end without room for the full target, a data attribute moves the chip over the link. ResizeObserver tracks link/surface sizing; window resize is observed; cleanup releases subscriptions. Geometry changes affect only the out-of-flow control. It never changes prose layout or writes global styles.

DocumentDelivery carries source pane. TicketViewer retains the main provider and adds a reference-scoped provider around TicketSidePane, replacing only ticket-comparison delivery with a main-navigation resolver. TicketReferenceLink uses that pane for both inline/context glyphs. Source-owned repository-link behavior stays right-local; ordinary ticket activation stays main navigation. The existing useTicketReferenceDelivery hook resolves both destinations and optionally invalidates pending left-target requests when main URL changes. openMainDocument saves main scroll/history and retains reference. No second path-resolution algorithm or backend change.

The live six-case styleguide adds sentence and line-end examples using the production TicketReferenceLink; MemoryRouter isolates example navigation from the real workspace. Fixture actions change only the intended sample pane. No real project identifiers are persisted.

R15 verification follow-up: same-project ticket-subdocument URLs are classified as DOCUMENT by the existing link processor. SmartLink recognizes their ticket route without changing classification, reuses TicketReferenceLink for their comparison control, and preserves native document activation. Repository document URLs retain their existing delivery.

R15 history regression: useTicketDocumentRealtime now receives a project-qualified owner key. When owner changes, replacing the tree is navigation and must not reconcile the predecessor's selected path as a deletion. Actual same-owner SSE/removal reconciliation remains active. This prevents a delayed owner/tree transition from resetting a valid opposite-pane visit or Back restore to Main.

## UAT r16 — metadata ownership

DocumentMetadata composes the existing RelativeTimestamp and optional sync state in a normal-flow right-aligned block; TicketViewer, TicketSidePane and MarkdownViewer reuse it. Tooltip wording changes in RelativeTimestamp itself, including non-interactive table mode. Source path keys timestamp selection to the displayed document. Main subdocument dates no longer fall back to its owner's ticket dates.

fetchReferenceDocument retains dateCreated/lastModified from existing ticket Main/subdocument responses in PaneDoc; per-project content caches therefore retain matching file metadata too. Repository dates are projected into the existing document index from its current tree response. useDocumentFileTimestamps subscribes to that project-qualified index for the exact visible file; it uses no extra per-document request and returns unknown when absent. Reference uses the displayed doc path, including retained content after failure, never the active left ticket or a pending replacement path. No backend/path-policy/server change.

## UAT r17 — measured responsive reader and one main scroll root

useReaderPaneLayout observes the actual reader body using ResizeObserver, attaching through the body callback ref when the actual surface mounts after asynchronous reader loading; ignore disconnected/zero-width observations. splitLayout is the single owner of the 340px column floors, 9px divider and 689px split floor. Percentage layout is clamped for both floors including divider; the reference cannot force main out of view.

ReaderPaneSwitch sits below the shared header and outside body scrollers. Main/Reference explicitly chooses the visible full-width pane in compact layout; opening comparison activates Reference, main navigation activates Main, and pointer/focus interaction updates the remembered active side before later resizing. The inactive column remains mounted, laid out and visibility:hidden so scroll/geometry persist while keyboard/pointer/a11y access is removed. Switch selection is independent of reference hide/discard. Use reference as main reuses the existing promotion handler.

The whole reader card is bounded to 100dvh minus gap-md at each framed edge; fullscreen uses 100dvh. Header/disclosure/switch/toolbars occupy normal flex space, main title clamps to two lines with full tooltip, body gets remaining space. Main always scrolls in subdoc-content (single, split, compact, fullscreen), eliminating outer-overlay/content scroll transfer. Reference retains its own scroll root. TableOfContents accepts the main scroll-container getter; observer/heading lookup and Top target that source only, and contained positioning stays within main. Documents view keeps default viewport ToC behavior. Production styleguide narrow cases reuse ReaderPaneSwitch.

Main reading-position snapshots use React capture on the mounted modal card, ahead of navigation handlers, so late portal mounting cannot skip listener registration. Explicit restore requests advance a restore version even when target content is already cached; the frame loop is cancelled/restarted on content readiness changes and preserves the requested offset.

## UAT r18 — labelled comparison action, existing delivery seam

TicketReferenceLink keeps its native Link and ContextMenu. Its sibling action now renders Open beside plus a pane-aware leading-left/trailing-right glyph with primary/primary-foreground styling. It remains in the source wrapper DOM for keyboard order and modal capture; no new portal, focus trap, dependency, route or resolver is introduced.

useReferenceChipPlacement observes the wrapper, actual action and clipping ancestors; resize, ancestor scroll and window scroll recompute source-relative X/Y variables, available inline width and top/bottom placement. Prefer above; clamp to clipping/viewport edges and flip below when top chrome leaves no room. Actions with offscreen sources stay attached to the source. A minimum target and a pseudo-element gap bridge preserve pointer continuity. Source-qualified delivery/context-menu and history handlers remain unchanged. The production styleguide case matrix exercises the same implementation.

Placement uses actual logical insets rather than negative horizontal transforms: a transformed button can still widen its scroll surface through the union of its original and transformed boxes. The line-end browser gate verifies that the actual action and scrollWidth remain contained.

## UAT r19 — shared outline and general reference action

ReaderDocumentOutline is composed by the optional contentsControl slot of ReaderPaneToolbar for main, reference and production styleguide. useDocumentOutline reads actual h1–h6 IDs/text/levels from that source's scroll root, observes asynchronous/live DOM changes, and derives current section from local scrolling. It preserves renderer duplicate-slug IDs and works when both panes have identical IDs. Sandboxed HTML and empty sources expose no control. The reader no longer mounts the floating TableOfContents; its separate Documents workspace owner remains unchanged.

The icon-only Popover reuses existing portaling/collision/focus rules. Search/results keyboard navigation and Escape remain local. Menu selection closes first, then applies the explicit scroll after focus restoration and host click snapshots settle; pending animation frames are cancelled on unmount. Scroll offset uses resolved scroll-padding-block-start in pixels, not parseFloat of a custom property that may be rem-based. Sources start with closed menus, not legacy ticket ToC disclosure state.

ReferenceLink owns native Link plus the shared labelled comparison action; TicketReferenceLink remains a compatibility export. Repository actions are admitted only for same-origin/same-project Documents targets and preserve known-missing/path policy. Main action uses openDocument; reference action uses openMainDocument, while the ordinary click retains current-pane document delivery. Ticket actions continue through the existing ticket resolver. Coordinate gap uses resolved columnGap pixels. Cross-mode main history navigates directly to the full target ticket subdocument URL, and commits only when reader-mode props match actual route/query, so stale props cannot abandon a restore.

## Closure history corrections

Record main visits from committed source URLs independently of the previous ticket/content still painted, so immediate Back cannot skip its source. Back/Forward always apply the target's complete URL even if an older ticket is still painted while a newer one loads. Duplicate location renders do not overwrite the current visit's saved scroll; project is part of equality even for identical repository paths. Restore waits for the matching ticket selection/content; frames carry a generation token so an older callback cannot consume a newer restore. Closing the reader clears main visits and pending restore, while the project reference store survives. Unit and browser lifecycle/rapid-navigation coverage pin these contracts.

No newly introduced module enters the frontend ts-metrics red zone after extracting picker/outline keyboard handling, styleguide case rendering/data and clipping-surface measurement helpers. SmartLink/index, TicketViewer/index and TicketSidePane were already red at HEAD and retain complexity debt; this closure does not claim a global metrics pass.

## Post-closure reference fragment navigation

useReferenceFragmentNavigation handles unmodified same-document anchors by delegation on the reference scroll root, covering both raw markdown-it heading permalinks and SmartLink fragment anchors. Prevent native fragment navigation before it can update the main route or select a global duplicate ID. Resolve renderer IDs within that scroll root, respect computed scroll-padding and apply after capture/focus snapshots settle. Unknown/malformed local targets never fall through to another pane. Cancel pending frames on displayed-source, visibility or unmount changes; existing reference scroll tracking retains the reading position. Main-pane and explicit modified/new-tab/download activation retain their existing semantics.

## Post-closure source-pane ticket following

DocumentDelivery separates followTicket (ordinary same-project reference navigation) from openTicket (explicit opposite-pane comparison). Reference followTicket reuses the existing openTicketBeside resolver/destination; its explicit openTicket still resolves through openMainDocument. SmartLink applies normal-follow interception to ticket keys and ticket-subdocument DOCUMENT routes only in reference and only for unmodified primary activation. Modified, main, cross-project and outside-reader navigation retain browser/router handling. Reuse existing ticket APIs, actual root/nested file paths, source/read policy, stale-request guards and reference history; no second resolver or navigation stack. Error wording is destination-neutral. Production styleguide fixture links follow their own sample pane; explicit actions remain opposite.

## Shared raw frontmatter rendering

The main ticket reader previously passed fetched subdocument text directly to MarkdownContent, so a closing YAML delimiter could render metadata as a setext heading. It now memoizes `extractDocumentFrontmatter` over the displayed content and renders only its body as Markdown. Both main modes, TicketSidePane and MarkdownViewer reuse DocumentFrontmatter for the extracted block. Keep extraction and content caches separate: cache raw source, derive presentation without changing file metadata, and key the native details component by source project/path. The shared component owns escaped Prism YAML presentation, while existing Documents CSS owns its appearance. Root-ticket attribute parsing, file timestamps, sandboxed HTML, source identities and fetch/SSE behavior remain with their existing owners.

## UAT r20 — runtime owners

### One configuration authority and focused editor

- Add user-scope `ui.reader.pinnedDocuments`: ordered `{path, label?}` entries. Default paths are `requirements.md`, `tasks.md`, `uat.md`; Main is built in separately. An explicit empty list means no optional pins. Unknown files in one ticket are valid global choices and are omitted there, without deleting the setting.
- Extend `domain-contracts/src/app-config/schema.ts` / validation/defaults and `config-management/selectors.ts`, `patch-schemas.ts`, `defaults.ts` consistently. Validate through the existing boundary, using safe strings, ticket-relative supported file paths and unique canonical path identity. No absolute/parent/URL paths, root-ticket Main entries or control characters. Optional blank labels mean filename fallback.
- Reuse `UserConfigStorageAdapter` and the existing owner-intent PATCH gate for one atomic list write, preserving unrelated fields. Extend the existing safe `GET /api/config/selector` UI projection as `readerOptions` for owner-capable viewers, following the current `ticketKeyOptions` pattern; non-owner sessions retain built-in defaults without probing config. No new endpoint or read-policy expansion.
- A dedicated `PinnedDocumentsSettings` child in Settings > Appearance > Ticket reader owns draft rows, labels, Add/Remove, Up/Down, preview, staged Restore defaults, Save and Cancel. It reuses `useBackendConfig`/config API rather than becoming a raw JSON field in Advanced. Exclude this selector from the generic backend dump so the editor has one UI owner.
- One frontend `readerPinnedDocuments` effective-value store loads the safe projection, retains defaults/last-good values on read failures and notifies both pane consumers after successful Save. No localStorage override, per-ticket pins or new polling. Other browsers load persisted values on their normal initial configuration read; no cross-browser live-push claim.
- Configure pinned tabs dismisses its document navigator and opens the focused Appearance group through the existing ProjectRouteHandler/ProjectOverlays settings entry. Keep reader route, sources, histories and scroll alive. Settings Close/Cancel/Escape discards only unsaved draft state and returns focus to the originating pane's All documents control.

### One pane-owned navigation model

- Compose one shared `ReaderDocumentNavigation` from the pane's source-qualified document tree, effective settings and existing navigation callbacks. Do not make tabs an open-session store or a new route authority. `readerDocumentShortcuts` is a pure model for matching/order/current-slot and deterministic width priorities; existing ticket history remains authoritative.
- Multi-document ticket sources show Main, matching ordered pins and the current file (one temporary slot when necessary), plus All documents. For a genuinely small collection that fits, remaining nonpinned files may be shown in source order after pins. Main/current are deduplicated by full source identity. A single Main source renders static identity and a current-document opposite-pane action, without a selector. Repository sources retain document-only chrome.
- Reserve fixed history/outline/copy/close controls and All documents before optional tabs. Use configured short labels first, then bounded ellipsis at standard font size; drop complete optional tabs from the tail, preserving the leading prefix. The active file is the only mandatory exception and is shown in one current slot if outside that prefix. At the narrow floor Main may move into the navigator when it is not active. A count can yield before the All documents label/action. Do not mutate saved order, wrap or horizontally scroll the rail.
- At narrow other-ticket widths, the distinct owner key can lead the secondary source-path line so fixed actions and the active file remain reachable. It stays separate, monospaced and source-correct. Measure available pane space, including density/zoom and icon slots; do not use total browser width as a substitute.
- `TicketDocumentPicker` is the shared All documents navigator. It retains source-scoped tree/search helpers, policy, pane markers and opposite actions. `useReaderNavigatorLayout` anchors the desktop picker beneath the trigger within the reader and switches to a full-height sheet when space is constrained. The Modal controller still owns focused interaction and dismissal. `ReaderDocumentNavigation` supplies overflow pins from the live shortcut layout and all pins for search aliases. Only one navigator is open. Trigger identity includes pane and owner; owner changes dismiss and invalidate stale results.
- Navigator dismissal/focus, selected-row visibility below search, keyboard movement, failures, focusable directional actions and optional Configure entry are one shared contract in `reader-document-navigator.spec.md`. The outline remains a separate source-heading tool and never gains document tabs.

### Delivery and evidence boundary

MDT-267's narrow-picker presentation is absorbed into this round's shared navigator, rather than a competing implementation. Preserve all already-delivered session/history/promotion/fragment/frontmatter/SmartLink behaviour. MDT-278 owns the broader Settings redesign; MDT-238 owns the registry. Runtime implementation follows these contracts; current proof and acceptance limits are recorded in uat.md.

## Implementation preflight — 2026-11-10

Live accessPolicy.ts and TicketKeyOptionsLoader confirm that /api/config, including /api/config/selector, is owner-only. Preserve this boundary: owner-capable readers load persisted pins; read-only sessions use defaults and never probe privileged config. The effective store resets when owner capability is lost. The earlier non-owner safe-projection assumption is superseded; no ACL change or new endpoint is permitted. Add a dedicated ReaderPinnedDocumentsLoader using the existing auth capability, and retain the existing owner write gate. User also approved drag-and-drop reorder handles, with Up/Down retained.


### R20 supporting owners and integration boundaries

- `useReaderSettingsEntry` lives in `components/routes/hooks/`; it owns the focused Appearance entry and source-control focus return. ProjectOverlays forwards props only.
- `ReaderPinnedDocumentsLoader` gates the initial effective-value read by owner capability. The store invalidates stale reads and late save delivery after capability loss. Settings owns draft edits and publishes only a successful atomic response.
- `useReaderShortcutLayout` measures the actual slot and production typography; `readerDocumentShortcuts` owns ordered-prefix fitting. Measurement nodes are contained outside layout overflow.
- `readerNavigatorContext` arbitrates one source pane; `useReaderNavigatorLayout` measures the reader/viewport intersection; `useTicketDocumentPickerTree` owns hierarchy disclosure and current ancestors. Navigator body-lock leases coexist with the parent reader and Settings.
- `useReferenceTicketDocuments` qualifies pending reads by project/owner/request generation, deduplicates in-flight reads and preserves a last-good tree on refresh failure. Pending main/reference trees never imply a Main-only ticket.
- Path validation reuses the domain subdocument classifier. Its optional interface fields explicitly include undefined to match the existing Zod output under exactOptionalPropertyTypes; no read-policy expansion.
- Native pin reorder includes both a private MIME type and a text/plain representation so the board's existing HTML5 drag backend accepts the native transaction. Only the private type enables pin-row drop handling.


### Main snapshot source isolation

Project-change traces showed transient requests combining the next project with the previous ticket key. Route metadata is qualified against the current ticket key before `useTicketRealtime` receives it. That hook owns a project/ticket-qualified snapshot, exposes only the current source in render, and merges cached body/subdocuments only within that same source. Existing request generation guards remain authoritative for async delivery. A deletion is a qualified null snapshot, not a reason to resurrect metadata. This correction preserves C3 and the current route/history authorities.

The reference body remains mounted during a same-project main-ticket transition, even while qualified main metadata is pending. The viewer's loading guard must allow that qualified reference session through; only the unqualified main document body is gated. It is keyed by the route project and waits for that project's qualified source on a project transition. This keeps its independent DOM, focus, disclosure state, cache, scroll container and reading position alive without painting another project's content.

The main and reference scroll owners disable native overflow anchoring. Width reflow must not add browser-generated offset changes on top of the reader's C2 scroll model. Keyboard fixtures establish focus before the reading offset; subsequent Open beside activation must retain that exact offset.


## UAT r21 — acceptance corrections

`useTicketDocumentNavigation.selectPath` remains the sole main selected-path authority. A same-canonical-path call returns before setting pending state or navigating. Repeating a click during the original load must leave that load pending until the existing content completion callback clears it; do not add a timer or a second fetch authority.

`usePinnedDocumentDrag` owns a local native drag transaction and tentative order; `PinnedDocumentsEditor` renders it. Use the row as the native drag image and the board's opacity-only source convention. Crossing a sibling midpoint changes the tentative order. Only drop calls the existing staged move callback; drag-end cancellation discards the preview. Keep the private MIME plus text/plain compatibility with the board HTML5 backend and do not add another drag provider. The production styleguide automatically consumes this same view.

TASK-27 native completion (2026-11-18): row `dragenter` and `dragover` both admit the hook's active private-MIME transaction. Live preview can place a different row beneath a stationary pointer; the new native target must accept entry because release may precede another `dragover`. Entry only admits the target; it never stages a move. Midpoint comparison admits the integer CSS pixel containing a fractional midpoint (floor when moving down, ceil when moving up). The existing Settings draft remains the sole staged-order/dirty owner; only a successful native drop calls its move callback. Native cancellation still clears preview without writing. No CSS/DOM reorder strategy, global backend or Apply/Cancel ownership changed. See [drag-fix evidence](drag-fix-result.md).

The compact editor keeps standard border-defined inputs, accessible names and focus tokens. One list frame/separators replaces nested row boxes; visible labels move to placeholders. No Settings-shell redesign or saved-config authority changes.

## MDT-289 — reader interaction ownership

Implemented structure and focused evidence: [MDT-289 result](../MDT-289/result.md). This records reader ownership; MDT-248 native pin/human acceptance remains separate and pending.

- `readerTargets` derives existing MainPaneLocation values from source files and committed routes and converts them through the existing path/route builders. `useMainReaderNavigation` saves outgoing scroll before history stepping/open navigation; promotion captures reference scroll, dispatches restore/navigation, then the host consumes the reference. `useReaderRouteVisits` records URL commitments before displayed-source readiness. Existing `useMainPaneHistory`, `useSidePane` and `useReaderSourceSession` retain their histories, project sessions and acquisition/persistence ordering.
- `useMainPaneViewport` owns the main scroller, captured position, destination-qualified pending restore and generation. Its companion restoration effect runs after the existing content owner. Ticket restoration requires matching route ticket/selection and settled loading; repository restoration requires the matching displayed path and settled loading. The existing 300-frame height budget and five held frames remain. Superseded, closed and changed-project work cannot apply to a departed source.
- `useReferenceDocumentResource` is the sole component-lifetime reference request/cache owner, partitioned by project. Requested path and last-good displayed project/document remain distinct. Hidden acquisition, title callbacks, cancelled-response rejection and previous-document-on-error behavior remain. A cache hit explicitly settles loading after an abandoned request. The host still keys the reference pane by route project. `useReferencePaneViewport` independently restores from the live scroll map in one frame, gated by full displayed project/path identity; it also owns reference focus/fragment integration.
- `useReaderChrome` retains navigator/Settings inert state and Escape priority, details disclosure, announcements and tucked-pill focus. `useReaderFrame` retains fullscreen/split geometry and existing split persistence. `useReaderPaneLayout` and `readerNavigatorContext` remain separate authorities. The `settingsOpen` and `onConfigureReaderPins` integration props are unchanged.
- Distinct `ReaderMainContent`/`ReaderReferenceContent`, `ReaderHeader`, `ReaderMainToolbar`, `ReaderHistoryButton` and `ReaderSplitControls` reuse the existing shared primitives and exact DOM/selectors. No extra wrapper, reader-wide controller, global target/resource store, URL/storage format, parser or runtime dependency is introduced.

## UAT r22 navigation density

ReaderMainToolbar, the mounted TicketSidePane host and the styleguide pane host own transient visits through useReaderRecentDocuments, bounded to their qualified owner/viewer lifetime. ReaderDocumentNavigation receives the recent list as presentation data; it does not own visit state. Reference owns its list above the visibility return, so hide/reveal cannot destroy it. The canonical shortcut model matches file paths and deduplicates Main/pins/recents; fitReaderShortcuts reserves the current source, packs the stable configured prefix, then fits at most two recent files. These visits neither persist nor replace either history authority.

compactPickerRows is a presentation-only projection over existing flattened canonical rows: virtual-family primary files become directly actionable rows with a separate disclosure; a subtree with one readable file becomes that canonical file with its ancestry retained; recursive counts exclude folders. The tree hook owns local disclosure/bulk operations; search uses the same projection, preserving ancestor relationships. Keyboard arrows toggle disclosure rather than activating the family's document. Existing selection and opposite delivery handlers remain authoritative.

Only single-pane main presentation moves the path into DocumentMetadata. ReaderPaneToolbar retains its copy control and source identity for split/compact comparison and pending/error cases. ReaderMainContent opts into an in-flow clickable full-path label alongside exact dates, including HTML and unknown-date sources. Documents workspace metadata is unchanged. No new API, preference or data authority. Production styleguide uses the same components.

R22 implementation guard: source transitions return one stable empty recent-list reference until the passive state synchronization completes, preventing the layout measurement effect from retriggering itself. CopyPathButton uses explicit variant class strings so Tailwind retains the toolbar/path interaction rules.

Reader shortcuts and the compact pane switch compose the shared `Tab` and `TabRow` from `frontend/src/components/ui/Tab.tsx`. `tabs.css` owns tab spacing, type and state across the app. `useReaderShortcutLayout` measures the live tab row and the same tab markup used by the reader. Reader navigation still owns fitting, selection and family menus. `DocumentMetadata` and the path variant of `CopyPathButton` own the compact source-path row. Toolbar copy controls and date tooltips retain their existing behavior.


## UAT r23 — grouped pinned document families

The shared domain-contracts readerPinnedPath parser owns admitted selectors and boundary matching for both strict configuration and frontend projection. readerPinMatches retains canonical rows and their real ancestors/order; readerDocumentShortcuts owns ordered file claims and selected-member identity. No pattern reaches file APIs, URL/history or document delivery. Existing discovery depth, format policy, storage and permissions remain unchanged.

useReaderPinCollection owns one transient collection and return focus within the existing pane navigator. ReaderDocumentNavigation preserves an external navigator controller or provides one shared fallback for its tabs and picker. Production styleguide cases share a controller across both panes. TicketDocumentPicker renders scoped members using the existing tree/search/bulk/disclosure/delivery primitives; full All documents retains the complete tree. A removed final member closes the menu; fallback focus is restored after the closed-state commit, once reader inertness has cleared.

R23 edge completion: a custom family label searches every claimed member, both within its menu and in All documents. Removing the last family from a Main-only ticket closes the menu and focuses the static source identity; All documents is restored only when it still exists.


## UAT r24 — anchored family dropdowns

A family tab opens a compact, non-modal dropdown anchored directly beneath that tab, using the existing Radix Popover interaction pattern. No backdrop, centred navigator shell, page-wide blocking, close button or footer. Show the family label and readable-file count, every matching document immediately in canonical source order, the current checkmark and a separate opposite-pane arrow on each row. Remove the redundant outer family folder; retain nested paths and disambiguate duplicate filenames visibly. Exact matching, grouping membership, pin order and saved settings are unchanged.

Small families (up to eight files) need no search field. Larger families add search and a bounded internal scroller; the dropdown grows only to its content and stays within available viewport space, flipping above or shifting at edges. Keyboard arrows/Home/End and letter navigation reach files; Tab reaches the opposite action; Escape/outside dismiss without hiding reference or closing the reader. Restore the invoking tab, or a safe live source control if it disappeared; outside clicks retain their destination focus. Opening another family or All documents closes the current dropdown.

All documents retains the roomy searchable navigator and full hierarchy. Its pinned-family shortcuts may scope that existing navigator; they do not create a second layer. No redundant root expansion is required in the tab dropdown.

ReaderFamilyMenu owns the non-modal anchored view; readerFamilyMenuItems owns display labels only; readerFamilyMenuNavigation owns keyboard movement. useReaderPinCollection owns local family visibility and source-qualified focus, observing the existing All-documents controller so the two surfaces stay exclusive. It never marks the reader inert. TicketDocumentPicker owns only the full navigator and its internal collection view. Reuse canonical member rows and existing file/arrow/hover/focus tokens, with no routing, matching, persistence or backend changes.

R24 collision detail: dot/physical family siblings can share a legacy tree-row path. Dropdown keys and displayed current-file state use the authoritative filePath, never that alias. TicketSidePane and the styleguide case adapter pass the displayed source path; delivery keeps the original canonical row. No discovery, tree construction or fetch policy changes. TASK-30 also modifies TicketSidePane.tsx and ReaderToolbarCasePane.tsx for this source identity prop.

R24 source-resolution correction: existing readerTargets.findSubdocument must prefer an exact canonical filePath-derived API path before legacy tree aliases when dot and directory siblings coexist. ReaderMainToolbar forwards its displayed source.path to the dropdown, as the reference and styleguide adapters do. TASK-30 modifies readerTargets.ts and ReaderMainToolbar.tsx; existing package builds/boundary fixtures remain valid for unchanged packages and policies, while the final frontend build and reader journeys prove this correction.

R24-PV-1 correction: shared Modal snapshots whether an interactive Radix floating layer owned an outside pointer gesture before that layer unmounts. The gesture dismisses that layer, and both document-mousedown and backdrop-click modal closures ignore the same gesture. A later backdrop gesture closes normally. Tooltips are excluded; clicks inside the reader keep their normal action. Family state remains local/non-modal with no inertness or new global store. TASK-30 creates frontend/src/components/ui/useModalLayerDismissal.ts; modifies ui/Modal.tsx and frontend/src/MODALS.md. The owning dropdown test proves right-pane Escape and first/second backdrop-click priority while preserving the reference.
