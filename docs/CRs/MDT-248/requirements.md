# Requirements: MDT-248

Implemented contract through UAT r19; closure review 2026-11-02 (retains prior contracts except explicit refinements below). [Canonical requirements projection](requirements.trace.md), [current brief](uat.md), [UX contract](ux-design.md).

## Outcome and boundary

The reader keeps one main ticket/document and at most one independent reference. Users follow references, compare internal ticket or repository documents, move back through visited locations and promote the surviving document without losing their place.
Reference histories are isolated and retained by project. This explicitly refines the old per-ticket snapshot decision. Same-project ticket navigation preserves the reference; changing projects activates that project's own session.
Global search remains the ticket-search entry. Board-order Previous/Next, document editing, arbitrary extra panes and pane deep-link sharing are out of scope. Repository promotion uses the dedicated /prj/{sourceProject}/read?doc= route specified in architecture.md, without changing Documents workspace links.

## Approved requirement identity decisions

Refined in place: BR-1.7 (ticket navigation), C1 (current divider/fullscreen geometry), C2 (reading-position invariant), Edge-5 (close/restore/discard lifetime with project partition). Added: BR-1.13 through BR-1.19, C8 and Edge-8. No prior IDs are silently deleted. BR-1.19 makes the new project-history scope explicit.

## Current requirements

| ID | Kind / route | Contract |
| --- | --- | --- |
| BR-1.1 | behavior / bdd | WHEN a repo document link inside the open ticket modal is clicked, the system shall open the document in a side pane beside the ticket within the same modal, with ticket content, selected subdocument, and scroll position unchanged. |
| BR-1.2 | behavior / bdd | WHEN a repo document link inside the side pane document is clicked, the system shall navigate the pane to that document and push it onto the pane history (forward stack truncated, consecutive duplicates not pushed). |
| BR-1.3 | behavior / bdd | WHEN the pane back or forward control is activated, the system shall navigate within the pane history and restore the target document scroll position. |
| BR-1.4 | behavior / bdd | WHEN the Escape key is pressed while the pane is visible, the system shall hide the pane and preserve the session (current document, history, scroll positions). |
| BR-1.5 | behavior / bdd | WHILE a session exists and the pane is hidden, the system shall show a reveal affordance naming the current document, and WHEN it is activated the system shall reveal the pane on that document with scroll position restored. |
| BR-1.6 | behavior / bdd | WHEN the pane close control is activated, the system shall discard the session and return the modal to single-column layout. |
| BR-1.7 | behavior / bdd | WHEN a same-project ticket or epic link is activated normally inside the viewer, open it in its source pane: main activation replaces main and preserves reference; reference activation follows within reference, pushes its history and preserves the main URL, document and scroll. Explicit Open beside targets the opposite pane. Cross-project normal navigation retains project switching and activates only the destination project's saved reference history. |
| BR-1.8 | behavior / bdd | WHEN the pane hand-off control is activated, the system shall open the Documents view on the pane current document. |
| BR-1.9 | behavior / bdd | WHILE an open comparison has less than 689px of reader-body width (two 340px columns and the 9px divider), show one full-width pane and explicit Main / Reference controls. Preserve both sources, histories and scroll; opening reference selects Reference, main navigation selects Main. Switching does not hide/discard reference. Keep Use reference as main reachable; restore both columns when space allows and retain the last interacted pane for later compact transitions. |
| BR-1.10 | behavior / bdd | WHEN the Escape key is pressed while the pane is not visible and no trace shell is open, the system shall close the ticket modal as it does today. |
| BR-1.11 | behavior / bdd | WHEN the pane history back or forward control is right-clicked, THEN the system shall show that direction's history entries as menu rows (document title over mono file path) and activating an entry shall jump the pane to it without truncating the history stack. |
| BR-1.12 | behavior / bdd | WHEN a link inside a pane document names a ticket file (root-style {ticketsPath}/{ticket key}[-slug].md or a ticket subdocument), resolve its actual ticket-owned Main/subdocument through ticket read policy instead of a repository Documents target. Ordinary same-project activation follows in its source pane; reference following preserves main URL/document/scroll and joins reference Back/Forward history. Explicit comparison remains opposite-pane. |
| C1 | constraint / tests | The whole framed reader card, including header/details/switch/toolbars, fits within 100dvh minus gap-md (16px) per vertical edge; fullscreen uses 100dvh. Bodies take remaining flex space and scroll internally. Split width min(94vw,1560px); default main clamp(420px,46%,640px), remembered percentage clamped for two 340px columns plus 9px divider. Compact switch below 689px available reader-body width. |
| C2 | constraint / tests | Opening, hiding, discarding, promoting, resizing and changing reader header state shall preserve the surviving documents' reading positions; content scrolls beneath pinned chrome and mode changes shall not reset either pane's document or history. |
| C3 | constraint / tests | All reader/settings controls are keyboard-operable with one visible focus signal. Escape dismisses only the active top layer: Settings cancels its draft and restores its reader entry point, document navigator/outline/history menus dismiss before Trace shell, visible reference hide and reader close. Dirty staged changes never save implicitly. Reuse modal focus/portal/body-lock conventions. |
| C4 | constraint / tests | Pane content shall render through the same markdown pipeline, theme tokens, and density setting as ticket prose (document prose variant). |
| C5 | constraint / tests | The pane shall be a complementary landmark labelled Document preview - {title}, with open, hide, and discard announced to assistive technology. |
| C6 | constraint / tests | Outside the ticket modal, document links shall deliver exactly as today (navigation to the Documents view); the pane delivery applies only to links hosted by the ticket modal. |
| C7 | constraint / tests | Documents known to be missing shall render flagged and non-clickable, and the pane shall never open for them. |
| Edge-1 | edge_case / tests | IF a document link is clicked while the pane is hidden, THEN the pane shall reveal on that document pushed onto the kept session history. |
| Edge-2 | edge_case / tests | IF the pane document fetch fails, THEN the system shall notify via toast and retain any previously loaded document with the session intact; with no previous document loaded, the pane shall show an inline empty error state naming the path. |
| Edge-3 | edge_case / tests | IF document navigation occurs in rapid succession, THEN history shall match the committed click order and scroll memory shall not corrupt. |
| Edge-4 | edge_case / tests | IF available reader-body width crosses 689px while comparison is open, THEN switch live between readable split columns and compact Main / Reference presentation without losing either source/session/history/scroll. |
| Edge-5 | edge_case / tests | IF the viewer closes, THEN retain only new-format project-keyed reference sessions (50 entries per project, oldest evicted) and restore them hidden on reopening the project; main-pane history resets; right-pane Close clears only the active project's reference session; first r12 load ignores all legacy project+ticket snapshots so each project starts with empty new-format history. |
| Edge-6 | edge_case / tests | IF a pane document target becomes invalid mid-session, THEN the link renders flagged and non-clickable and the current pane document is retained. |
| Edge-7 | edge_case / tests | IF the pane subtree throws during render, THEN the error shall be contained by a boundary: the pane shows an inline fallback naming the ticket as unharmed while the ticket column, modal chrome, and session keep working. |
| BR-1.13 | behavior / bdd | WHEN All documents is opened for a multi-document ticket pane, show a searchable navigator anchored beneath its trigger where space permits. Include overflowed pins, the complete hierarchy, recognisable filename/namespace labels, actual ancestry, selected/other-pane markers and a fully visible selected row below search. File selection changes only that pane. A separately labelled directional action targets the opposite pane. Preserve keyboard, empty/Clear search, outside/Escape focus and stale-source rules. Use a full-height sheet when available reader space cannot support the desktop navigator. |
| BR-1.14 | behavior / bdd | WHEN Back or Forward is activated in either pane, the system shall restore that pane's visited ticket/document location and scroll independently; main-pane history exists only for the current viewer-open lifetime and resets on close, while only reference sessions persist; these controls represent visit history, not board ordering. |
| BR-1.15 | behavior / bdd | WHILE reading in single, split or fullscreen mode, the system shall keep a compact shared identity header and aligned pane toolbars visible, place priority before the main ticket key, expose visible Copy path ghost controls for both documents, label ticket documents by filename/namespace rather than Markdown H1 or external keys, put the source path below the document label, show a separate owner key only for another ticket, keep actions and standard Close aligned trailing, and offer Documents hand-off only for repository documents and Trace Graph only when available. Both reader panes and Documents view shall reuse an in-flow document metadata block above content, showing only the exact displayed file's known Created/Updated dates with no parent-ticket fallback. Tooltip/native title says Created at or Updated at plus the full localized date/time; existing toggling and sync states remain. Repository dates reuse the existing project document index; unknown dates stay absent. UAT r20 replaces the title-triggered picker with an ordered shortcut area and All documents in the same toolbar band; other-ticket ownership may move to the secondary path line at narrow widths so fixed actions remain visible. |
| BR-1.16 | behavior / bdd | WHEN the highlighted ticket-details control is clicked or keyboard-activated, the system shall toggle the badge row immediately below the title and remember that state device-wide across tickets, projects and viewer reopen; hover or focus shows a tooltip, not another badge dropdown, and repository documents hide badges without resetting the preference. |
| BR-1.17 | behavior / bdd | WHEN the main pane is closed while two panes are visible, the right document shall become the single main document with scroll preserved; a ticket document supplies its owner's title, key, priority and metadata, while a repository document supplies its own title/path without ticket-only controls; Back shall restore the prior main reading location. |
| BR-1.18 | behavior / bdd | WHEN Fullscreen or Restore is activated, the reader shall toggle between viewport and framed layout without losing documents, selected paths, pane histories, scroll positions or the split preference; Close viewer remains distinct from pane close. |
| BR-1.19 | behavior / bdd | WHEN the reader moves between projects, the system shall preserve a separate project-keyed reference history capped at 50 entries per project, evict oldest entries beyond the cap, restore only the destination project's new-format session, and resolve entries using their owning project; legacy project+ticket snapshots are ignored and never migrated or reinterpreted. |
| C8 | constraint / tests | Every document/history/cache identity shall include its owning project and canonical relative document path, plus owning ticket when applicable; storage selection, fetch, link resolution, hand-off, copy and error fallback shall not rebase a document against the currently active left ticket's project. |
| Edge-8 | edge_case / tests | IF a fetch, cache hit, title/scroll callback or storage write completes after switching projects or promoting a document, THEN it shall not overwrite, display in, or be saved under the new project's reader context. |
| BR-1.20 | behavior / bdd | WHEN a repository reference is promoted, the reader shall push /prj/{sourceProject}/read?doc={encodedProjectRelativePath}, preserve current main visit history, and show document-only main mode; in-session browser Back returns to the prior ticket URL, Close replaces the reader URL with that source's Documents-view URL, and direct/reloaded reader URLs open one document with no active reference and no restored main history; existing Documents-view links keep their meaning. |

## UAT evidence and carryover

The history-leak screenshot and source analysis are captured in uat.md/tests.md. Existing baseline assertions do not prove the new scope or transitions. C3–C7, Edge-1–Edge-4 and Edge-6–Edge-7 remain current: keyboard/layering, rendering parity, landmarks, delivery isolation, missing links, failures and stale/rapid navigation must remain protected.

## Locked review follow-up

BR-1.14 now explicitly limits main history to one viewer-open lifetime. BR-1.19/Edge-5 lock DROP legacy snapshots and 50 entries per project with oldest eviction. Added BR-1.20 for repository promotion URL/deep-link/Back/Close behavior. Only reference sessions persist across viewer close; details disclosure is an independent device preference.

## UAT r13 — reference entry and document dropdown

BR-1.7 now makes ordinary same-project ticket-link activation source-pane local: main follows main, reference follows reference. Add BR-1.21 for explicit comparison intent. Refine BR-1.13 without changing its identity: filtering must reveal matching descendants and only their real ancestors, both pickers label their own current document correctly, arrows navigate/expand/collapse the tree, Escape closes only the picker, and outside activation dismisses it. File paths disambiguate repeated names.

| ID | Kind / route | Contract |
| --- | --- | --- |
| BR-1.21 | behavior / bdd | Offer same-project ticket-reference comparison as a labelled absolute zero-flow Open beside button above the whole hovered/focused link, with solid primary fill/contrasting foreground, standard control sizing, pointer bridge and touch access; clamp to source edges and flip below when needed. Main points/opens right, reference points/opens left, matching the context menu; preserve the source pane and main Back history. Resolve actual Main/subdocuments via ticket APIs, including ticketsPath outside documentPaths. Ordinary same-project ticket activation follows its source pane; native modified activation, repository policy, cross-project/outside-reader and stale/missing protections remain. |

R13 configured-path correction (same BR-1.21 intent): ticket Main/subdocuments must remain readable beside main when ticketsPath is outside documentPaths (including .tickets). The Documents workspace keeps its configured-path policy. Picker Open beside has a visible standard split glyph; search has one focus signal and source markers use compact text rather than outlined uppercase badges.

## UAT r14 — symmetric production toolbar

Refine BR-1.15 in place: one shared toolbar component for both sides; filename/namespace labels rather than Markdown H1 or external keys; a separate owner key only for another ticket; source path below the label; visible ghost Copy path on both panes; trailing aligned standard close; Documents hand-off only for repository sources.

Add BR-1.22: both pickers have a separately labelled opposite-pane action. ArrowRightToLine sends main selection right; ArrowLeftToLine sends reference selection left while retaining the reference/session and main visit history. Both share visible ghost hover/press/focus; transfer hover differs from an already hovered row. A production-backed styleguide case matrix covers single, same-ticket, other-ticket, repository, long names and narrow layouts. Ordinary file selection remains in its own pane.

## UAT r15 baseline — floating, pane-aware ticket-reference action (visual geometry superseded by r18)

Refine BR-1.21 in place. The explicit Open {ticket} beside action floats absolutely relative to the inline ticket link, consuming no sentence width at rest, hover, focus or touch. Its visual chip hugs the inherited text line, uses icon plus minimal padding, and retains a minimum 24px invisible hit target. Link-ending a wrapped line must not create horizontal overflow or reflow text; inset-overlay the link when space is unavailable. Hover/focus reveals it on fine pointers; touch retains an explicit reachable action.

The source pane determines the comparison destination and icon: main opens right with ArrowRightToLine; reference opens left with ArrowLeftToLine while retaining the right document/session/scroll and main Back history. Both inline and context-menu actions use the same icon and unchanged Open {ticket} beside label. Keep authoritative Main/subdocument resolution, path policy, normal link navigation, missing/stale protection, and outside-reader/cross-project behavior. BR-1.22 supplies the matching picker convention.

## UAT r16 — source-owned shared document metadata

Refine BR-1.15 in place: both reader panes use the same standard metadata block above content as Documents view. Right-align it in normal document flow so it cannot overlap headings. Show only the displayed file's known Created/Updated dates; ticket subdocuments never fall back to parent-ticket dates, and changing main cannot replace reference metadata. Unknown metadata stays hidden. Tooltip/native title explicitly says Updated at or Created at followed by the full localized date/time; toggling updates both meaning and value. Repository metadata reuses the existing project document index; do not add per-document metadata requests. Existing sync-state behavior stays in the shared block.

## UAT r17 — compact comparison and viewport bounds

Refine BR-1.9, C1 and Edge-4 in place; add BR-1.23 (behavior / bdd): the complete reader stays inside the browser viewport in single/split/compact/fullscreen states, including wrapped title and expanded details. Global Close and active-pane controls remain reachable. Content scrolls under pinned chrome; main ToC is confined to main and Top scrolls only main. C2 keeps the same preservation intent, now implemented with one stable internal main scroller in every mode. Main / Reference switching is presentation only; Escape/hide, reference discard and promotion retain separate meanings. Mobile picker sheet and dedicated table-navigation enhancements remain pending.

## UAT r18 — discoverable bilateral comparison action

Refine BR-1.21 in place: replace the barely visible inline ghost arrow with a floating, labelled Open beside button above the hovered/focused ticket link. Use solid primary background plus primary-foreground icon/text in both themes; minimum 24px target, clear hover/press/focus feedback and a pointer bridge. Main points/opens right; reference points/opens left. Keep the action out of text flow, clamp to source edges and flip below when needed. Touch remains reachable. Native links, context menu, authoritative source resolution, opposite-pane delivery and history/scroll/path-policy behavior retain their existing contracts.

## Current UAT r19 — per-document outline and repository comparison

Refine BR-1.23: retain whole-card viewport bounds and reachable chrome, replace the main-only floating ToC with source-owned toolbar section navigation. Top/heading selection affects only its own scroll root; no persistent outline overlay may cover the last content row.

Add BR-1.24 (behavior / bdd): each main/reference toolbar exposes an icon-only Contents control when the rendered document has headings. It opens a searchable source-scoped outline with Top, hierarchy and current section; selecting closes it and scrolls only that pane without changing URL/history. Escape/outside dismiss, focus returns to trigger, live/source changes reconcile heading identity, and compact/fullscreen retain access. Hide empty/HTML outlines. Keep existing toolbar height and ignore legacy ticket ToC expansion for these transient menus.

Add BR-1.25 (behavior / bdd): eligible same-project repository-document SmartLinks offer the same labelled opposite-pane action and context menu as ticket links. Main points/opens right; reference points/opens left through the existing main route authority, preserving source document/session/scroll and main Back to the prior ticket subdocument. Native document following remains in its current pane. Outside-reader, other-project, external and known-missing targets gain no comparison action; existing document read policy remains.

## Post-closure reference fragment correction

BR-1.24 also covers unmodified reference heading-permalink and same-document fragment activation: only its source scrolls; main URL/hash and visit histories remain unchanged. Unknown fragments cannot target a matching heading in main. This closes the native-browser duplicate-ID escape without changing main-pane permalink behavior.

## Source-pane ticket following — user correction

BR-1.7/BR-1.12/BR-1.21 distinguish ordinary following from explicit comparison. Same-project ticket Main/subdocument clicks in reference update only reference and its history. Open beside and its context-menu equivalent target the opposite pane. Main ordinary links retain main navigation; repository delivery and cross-project/modified/outside-reader behavior retain their existing policy. This supersedes earlier statements that every ticket click changes main.

## Raw frontmatter parity — BR-1.26

Leading delimited YAML in ticket subdocuments and repository Markdown is extracted before prose and displayed in one collapsed Frontmatter disclosure, shared across main/reference/Documents and preserved through promotion. A new source starts collapsed; expansion is pane-local. Raw metadata must not become headings, outline entries, links or derived ticket/date fields. Keep the existing absent/empty/non-leading/unterminated extraction policy, root-ticket attribute pipeline and HTML sandbox behavior.

## UAT r20 — approved pinned document navigation, 2026-11-09

Approved target, pending implementation and user acceptance. BR-1.13, BR-1.15, BR-1.22 and C3 are refined in place; add BR-1.27–BR-1.29, C9, Edge-9 and Edge-10. No IDs are removed. The current toolbar/navigator contract supersedes title-trigger-only and always-show-a-picker rules from earlier rounds. Settings-wide redesign is separate MDT-278; the metadata registry remains MDT-238.

| ID | Kind / route | Contract |
| --- | --- | --- |
| BR-1.27 | behavior / bdd | WHEN an owner opens Settings > Board & reading > Pinned ticket documents, allow adding/removing/reordering ticket-relative pinned document paths and optional short labels, previewing the ordered shortcuts, staging Restore defaults and saving or cancelling the list. Persist the whole validated list atomically to user-scope ui.reader.pinnedDocuments across projects and browsers; default to requirements.md, tasks.md, uat.md, with Main built in separately. Save success updates both open pane toolbars without source/history/scroll changes. Invalid input or failed/denied saves retain the draft and last saved reader configuration; Cancel/Close/Escape discards unsaved changes. Non-owner sessions retain built-in defaults and never probe owner-only configuration endpoints; owner-capable sessions load saved settings through the existing gated UI projection. |
| BR-1.28 | behavior / bdd | WHEN a ticket pane renders document shortcuts, resolve configured paths against its own ticket and retain configured order, omitting absent files without placeholders. Keep Main first when space permits; keep the selected document and All documents reachable. Use an optional configured short label or ellipsize bounded labels without reducing standard font size; then remove complete trailing optional tabs until the leading prefix fits. A selected document outside that prefix gets one temporary current slot, not a growing open-tab list. Hidden tabs remain in the navigator. Resizing, zoom, density and saved-setting changes recompute from available pane width without wrapping, horizontal navigation scrolling, reordered preferences or navigation side effects. |
| BR-1.29 | behavior / bdd | WHEN a ticket has only its Main document, show static source identity without document tabs, selector chevron, document count or All documents navigator; retain useful history, copy, outline and explicit comparison access. WHEN reading a repository document, retain document-only presentation with no invented ticket or pinned ticket-document controls. Multi-document main/reference panes use the same navigation model, including after promotion. |
| C9 | constraint / tests | Pinned document configuration has one authority: user-scope ui.reader.pinnedDocuments in CONFIG_DIR/user.toml, owner-editable through the existing configuration PATCH allowlist and readable by owner-capable sessions through the existing owner-gated UI projection; non-owner sessions use built-in defaults without probing it. Reuse contract validation/defaults and atomic user storage; preserve unrelated fields. No per-ticket pins, browser override, global config.toml duplication, new endpoint, registry rewrite, permission expansion or general Settings redesign is introduced. |
| Edge-9 | edge_case / tests | IF pin configuration is absent, unreadable or invalid, use the documented defaults safely; an explicitly saved empty list means no optional pins, not reset-to-default. Reject duplicate canonical paths, root Main entries, absolute/traversal/URL paths and control characters. Well-formed paths absent in the current ticket remain valid global choices. Failed saves keep last-known good reader state and recoverable form errors. |
| Edge-10 | edge_case / tests | IF labels are long, the selected tab is a hidden trailing pin, panes differ in owner or width, or reader geometry changes while a navigator/settings form is open, preserve source ownership and mandatory controls. Keep the selected tab as the sole temporary exception to leading-prefix removal; move an other-ticket owner key onto the source-path line when necessary. No clipped actions, navigation reordering, hidden active source, draft leakage or late result from an old owner is allowed. |

## Implementation preflight — 2026-11-10

- BR-1.27 includes drag-and-drop handles plus keyboard Up/Down.
- BR-1.27/C9 preserve the actual owner-only config read boundary: saved pins load only in owner-capable sessions; read-only sessions keep built-in defaults and make no privileged config requests. This corrects the draft safe non-owner projection assumption.


## UAT r21 — reader acceptance corrections

Refine BR-1.27 and BR-1.28 in place. Pin dragging shows the whole row under the pointer, dims its tentative source position and previews sibling placement before drop. Drop stages the new order; Escape/outside cancellation restores the prior draft without a write. Up/Down remains available. Replace visible field labels with Document path / Short label (optional) placeholders while retaining accessible names. Use one grouped list boundary, standard bordered inputs and shared focus/hover tokens rather than nested row boxes.

Activating the already selected canonical file is idempotent in either pane, including during the original pending load. It must not create another pending state, request, URL/history entry or reading-position reset. C2/C3/C8 and the existing content-load authority still apply.

## UAT r22 navigation density

Refine BR-1.13 (direct family activation, singleton flattening, recursive counts and bulk controls), BR-1.15 (single-pane source path/date row), BR-1.28 (recent-before-pin overflow priority); add BR-1.30 (at most two local recent unpinned shortcuts). Canonical requirement text is in the generated requirements projection. Saved pins remain one owner-wide user configuration; visits never rewrite them.


## UAT r23 — grouped pinned document families

Refine BR-1.27/BR-1.28 and Edge-9; add BR-1.31. A bounded stem* selector covers available root, dotted and directory files at dot/slash boundaries; stem*.md restricts them to Markdown. Matching is case-sensitive and uses discovered canonical rows only. First configured pin claims overlaps. Zero matches hide, one opens directly, several open one source-owned menu; selected members highlight their family and never duplicate as recent tabs. Exact pins remain compatible. Menus retain readable-descendant counts, grouping/order, canonical selection, bilateral delivery and keyboard/focus. Main path/date placement retains BR-1.15's r22 rule.

R23 edge completion: a custom family label searches every claimed member, both within its menu and in All documents. Removing the last family from a Main-only ticket closes the menu and focuses the static source identity; All documents is restored only when it still exists.


## UAT r24 — anchored family dropdowns

A family tab opens a compact, non-modal dropdown anchored directly beneath that tab, using the existing Radix Popover interaction pattern. No backdrop, centred navigator shell, page-wide blocking, close button or footer. Show the family label and readable-file count, every matching document immediately in canonical source order, the current checkmark and a separate opposite-pane arrow on each row. Remove the redundant outer family folder; retain nested paths and disambiguate duplicate filenames visibly. Exact matching, grouping membership, pin order and saved settings are unchanged.

Small families (up to eight files) need no search field. Larger families add search and a bounded internal scroller; the dropdown grows only to its content and stays within available viewport space, flipping above or shifting at edges. Keyboard arrows/Home/End and letter navigation reach files; Tab reaches the opposite action; Escape/outside dismiss without hiding reference or closing the reader. Restore the invoking tab, or a safe live source control if it disappeared; outside clicks retain their destination focus. Opening another family or All documents closes the current dropdown.

All documents retains the roomy searchable navigator and full hierarchy. Its pinned-family shortcuts may scope that existing navigator; they do not create a second layer. No redundant root expansion is required in the tab dropdown.

## Reader chrome refinement

Refine BR-1.15. Use the same tab component and appearance as Documents. In the single-pane metadata row, the muted source path and copy icon stay visually unchanged on hover and show no copy tooltip. Copy stays available by pointer and keyboard, with visible focus and copied feedback. The date keeps its own tooltip.

Refine BR-1.13. Anchor All documents to its trigger where the reader has enough room and keep the sheet fallback. Put Close beside search and retain the source in the dialog's accessible name. Show an icon-led strip only for configured shortcuts hidden from the toolbar, while keeping search aliases for all configured pins.

Refine BR-1.30. Use recency to choose which unpinned files appear in a crowded toolbar. Keep the visible tabs in document order when a user revisits a file.
