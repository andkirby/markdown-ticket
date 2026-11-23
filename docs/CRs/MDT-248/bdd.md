# BDD: MDT-248

Implemented contract through UAT r19; closure review 2026-11-02 (retains r12 contracts). Canonical Given/When/Then records are rendered in [bdd.trace.md](bdd.trace.md); this narrative groups the journeys.

## Retained journeys

Open/follow references, browser-style reference history, Escape hide and reveal, reference discard, Documents hand-off, compact pane switching, right-click history jumps and ticket-file routing remain acceptance contracts. Same-project ticket hops preserve the reference. Project changes use the isolation journey below.

| Scenario | Coverage |
| --- | --- |
| doc_link_opens_pane_beside_ticket | BR-1.1 |
| escape_hides_pane_pill_reveals | BR-1.4,BR-1.5 |
| escape_with_pane_hidden_closes_modal | BR-1.10 |
| handoff_opens_documents_view | BR-1.8 |
| narrow_viewport_pane_overlays | BR-1.9 |
| pane_back_forward_restores_scroll | BR-1.3 |
| pane_close_discards_session | BR-1.6 |
| pane_follow_link_stays_in_pane | BR-1.2 |
| pane_history_context_menu_jumps | BR-1.11 |
| ticket_file_ref_routes_to_ticket_view | BR-1.12 |
| ticket_link_swaps_column_pane_survives | BR-1.7 |

## UAT r12 journeys

### ticket_document_picker_opens_beside

Covers BR-1.13.
- Given Implementation is open and the searchable ticket document picker is visible.
- When The user filters for architecture and activates Open beside, then opens review beside.
- Then The main document stays unchanged; review replaces architecture on the right and Back can return to architecture.

### main_history_restores_ticket_document

Covers BR-1.14.
- Given The main pane visited A/requirements, B/Main and C/architecture while a reference stayed open.
- When Main Back is activated twice and then Forward.
- Then The saved main locations and reading positions return in order; right history is unchanged.

### compact_headers_preserve_document_identity

Covers BR-1.15.
- Given Main shows ticket B and reference shows A/architecture or a repository document.
- When Both panes are scrolled and Copy path is used on each.
- Then Both toolbars stay visible; each copy and provenance names its actual source; priority stays before B's key and Trace targets B only when available.

### ticket_details_preference_survives_navigation

Covers BR-1.16.
- Given Ticket details are collapsed.
- When The details control is activated, another ticket/project opened, and the viewer closed and reopened.
- Then Details remain expanded; a repository document omits ticket badges without clearing the preference and returning to a ticket restores the expanded row.

### close_main_promotes_ticket_document

Covers BR-1.17.
- Given Main is A/implementation and reference is B/architecture with a saved scroll offset.
- When Close left pane is activated.
- Then B/architecture fills the reader, header and metadata belong to B, its scroll survives, and main Back returns to A/implementation.

### close_main_promotes_repository_document

Covers BR-1.17.
- Given A ticket and a repository document are displayed side by side.
- When The main pane is closed.
- Then The repository document fills the reader with its own title/path, copy and hand-off; ticket badges and Trace disappear and Back can return to the prior main ticket.

### reader_fullscreen_restores_layout

Covers BR-1.18.
- Given Two documents have independent histories and scroll positions.
- When Fullscreen and then Restore are activated.
- Then The reader frame changes but both documents, histories, scroll positions and split preference survive.

### project_switch_restores_own_reference_history

Covers BR-1.7, BR-1.19.
- Given Project A has a two-document reference history and project B has its own distinct history, including an identically named path.
- When The user switches A to B and back, then closes/reopens the viewer.
- Then Each project exposes only its own history/content/title/scroll and reopens hidden; no A path is requested with B's project identity.


## Verification boundary

Current executable baseline: tests/e2e/ticket/side-doc-pane.spec.ts and existing pane/store units. New journeys are specifications pending implementation, not passing test claims. tests.md defines equal-path project collisions, asynchronous isolation, mobile access, preference fallback and promotion failures. Retain source-based links, flagged targets, HTML sandbox and graph-shell regressions.

## Locked review follow-up acceptance

- Main history is per viewer-open only. Extend main_history_restores_ticket_document with close/reopen: main Back resets while reference history persists and restores hidden.
- legacy_history_is_ignored_and_capped: Given valid legacy project+ticket records and no new-format project store, When r12 initializes and 51 distinct references are visited in project A, Then old paths never appear, A retains only the newest 50 with consistent index/scroll/title keys and project B is unchanged. Covers BR-1.19.
- repository_reader_route_entry_and_exit: Given a ticket plus a repository reference, When it is promoted, Then push the source /read?doc= URL and keep main history; browser Back restores the prior ticket URL, Close replaces with source /documents?file=, direct/reloaded read links open one main document with no active reference and disabled main Back, and ordinary Documents links still open the workspace. Covers BR-1.17 and BR-1.20.

## UAT r13 journeys

### ticket_reference_opens_beside

Covers BR-1.21 and BR-1.7. Given ticket A contains references to B and C in the same project, when the separately labelled Open B beside action is activated, then A's URL/document/scroll stay unchanged and B's actual Main file opens on the right. Its picker selects B's subdocuments and returns to B/Main; it never lists A's documents. Open C beside replaces right and Back restores B. Context menu, keyboard and touch reach the same action. A normal link click still navigates main. Cross-project links and links outside the reader retain existing navigation; missing/stale resolution retains the previous reference with an error.

### document_picker_search_and_keyboard

Covers BR-1.13. Given collapsed nested folders with repeated leaf names, when the user searches by name or real relative file path, then matching descendants and only their actual ancestors appear. Clearing search restores expansion. Arrow keys move/expand/collapse; Enter selects the focused file; Open beside remains separately focusable. Escape dismisses just the picker and restores trigger focus; outside pointer activation dismisses without swallowing the target. The reference picker marks its selected row Beside, with Main pane reserved for matching main identity.

### ticket_reference_outside_document_paths

Covers BR-1.21, BR-1.13 and BR-1.15. Given tickets live in .tickets and repository documentPaths contains only docs/site, when Main is opened beside and the right picker selects pre-flight then Main, then actual ticket/subdocument content and the real ticket title render without error; paths and pane ownership remain correct. The Documents API still denies .tickets, the split glyph has a nonzero standard size, search shows one focus outline and pane markers have no border/uppercase styling.

## UAT r14 scenarios

- pane_toolbar_identity_and_actions (BR-1.15, BR-1.22): given single/same-ticket/other-ticket sources, when opening and copying them, then both use filename labels, path below, visible ghost copy, conditional owner key, repository-only hand-off, aligned close and visible nested transfer hover.
- reference_picker_opens_in_main (BR-1.22, BR-1.14): given another ticket in reference, when its picker sends a source left, then main navigates to that owner/file, reference stays intact, and main Back restores the prior location.
- toolbar_styleguide_cases (BR-1.15, BR-1.22): given the live styleguide, when interacting with cases in both themes, then the actual production components support local selection/history and narrow layouts without control overflow.

## UAT r15 scenarios

- ticket_reference_chip_preserves_flow (BR-1.21): given live production component cases for main/reference and line-end links, when comparing hidden, revealed, focused and removed chip geometry, then sentence positions/wrapping stay equal, the chip occupies no inline width, matches the text line, has a 24px hit area, stays within narrow content and is reachable without hover on touch. Both themes share the component.
- reference_ticket_link_opens_in_main (BR-1.21, BR-1.14): given a ticket link inside the reference, when its inline or context-menu comparison action is activated, then both show ArrowLeftToLine, main visits the resolved ticket/subdocument, reference source/session/scroll remain, and main Back restores the previous source. Main links retain ArrowRightToLine and right-side delivery.

## UAT r16 scenario

- document_metadata_follows_displayed_source (BR-1.15): given a ticket with its document beside it, when the user inspects/toggles timestamps and navigates the reference to a repository document, then the shared metadata block shows the exact displayed source's dates with Updated at / Created at labels. Main navigation/reopen does not rebase reference dates. Unknown file metadata produces no invented date; Documents view uses the same presentation.

## UAT r17 — compact navigation and bounded reader

- Refine narrow_viewport_pane_overlays in place: given an open comparison, two columns remain visible when the measured reader body fits two 340px columns plus 9px divider; below 689px explicit Main / Reference controls select a full-width pane. Main remains reachable, global Close remains visible, and switching preserves the session. Escape hides reference with pill; reveal returns to reference.
- compact_reader_switch_preserves_both_documents: main ticket architecture and another ticket requirements remain independently scrollable through compact switches and widening; divider respects both floors; main ToC stays within main and Top leaves reference scroll intact. Use reference as main promotes with correct identity/URL; main Back restores prior subdocument.
- reader_height_stays_within_viewport: single/split/compact card and bodies fit at short/narrow viewport sizes (1200x500, 600x480, 360x480), including a long title, details disclosure and fullscreen/restore; Close stays reachable.

## UAT r18 — visible Open beside action

Refine ticket_reference_chip_preserves_flow: the labelled high-contrast button appears above the whole hovered/focused link and reserves no sentence width. It remains hovered while the pointer crosses to it; minimum target and line-end clamping stay intact, including touch reachability.

Add ticket_reference_action_is_discoverable: in both production styleguide pane directions and light/dark themes, Open beside text/icon has at least 4.5:1 contrast, pointer travel keeps it available, and a clipped top edge flips the action below within the body. Existing reference_ticket_link_opens_in_main proves actual opposite delivery, mirrored context-menu direction and preservation.

## UAT r19 — source-owned Contents and repository comparison

reader_outline_is_pane_scoped: both toolbar icons are unlabelled visually but accessible by source. Main/reference outlines use actual source headings, disambiguate duplicate IDs and leave document bottom rows clear. Selecting reference Final section leaves main position/URL unchanged; keyboard selection of the second same-named main heading leaves reference unchanged. Escape closes only the outline; compact switching retains access; a heading-free main hides its icon.

repository_smart_link_opens_in_main: a document link in the right pane offers a labelled left action; it opens the linked repository document as main while retaining right source/position. Main offers right action; normal right document activation still follows in right. Main Back restores its former ticket subdocument. Existing ticket comparison gates retain their left/right direction and histories.

## Closure lifecycle and pending-navigation regression

Main visits follow the committed URL even while an earlier ticket/document is painted. Immediate Back returns to the complete previous source URL; restore waits for its content and preserves the saved offset across duplicate renders. Close/reopen resets Main Back/Forward while retaining only the owning project's reference session. Canonical scenario: main_history_restores_ticket_document; unit model gate: TEST-main-history-unit.

## Reference heading/fragment isolation

reference_heading_anchors_stay_in_own_pane covers pointer and Enter activation with matching IDs in both panes, renderer duplicate suffixes, ordinary fragment links and a target found only in main. Reference resolves locally and keeps main URL/scroll plus reference visit history unchanged.

## Source-pane ticket following

reference_ticket_following_stays_in_reference covers ordinary Main/nested ticket activation within reference, own Back/Forward restoration and a subsequent explicit Open beside/context-menu transfer to main. ticket_file_ref_routes_to_ticket_view now means ticket-owned reading in its source pane, preserving actual file classification/read policy. ticket_link_swaps_column_pane_survives remains the ordinary main-pane case. Historical either-pane-to-main semantics are superseded.

## Raw frontmatter remains outside prose

ticket_subdocument_frontmatter_stays_out_of_prose reproduces the main-pane missing disclosure, then checks source-local raw YAML, independent expansion, exclusion from prose/outline, ticket and repository promotion, and disappearance on a plain source. Existing Documents-view unit coverage retains escaping/highlighting and non-leading/unterminated behavior.

## UAT r20 — pinned navigation and its focused settings editor

Approved acceptance targets; no runtime pass is claimed. Earlier title-dropdown steps are superseded by All documents and the shortcut rail.

### reader_pinned_documents_settings

- Covers: BR-1.27
- Given An owner opens Settings > Appearance > Ticket reader with the default pins.
- When They add review.md, enter a short label, reorder entries and Save, then reopen another project/browser.
- Then The saved order/labels apply to each ticket's existing files; both open panes update without document/history/scroll changes; Main remains built in.

### reader_pinned_documents_save_failure

- Covers: BR-1.27
- Given Saved pins are active and Settings has a staged edit.
- When The owner enters duplicate/traversal paths or a Save is denied/fails, then retries or cancels.
- Then Field/error feedback preserves the draft and last-good reader configuration; successful retry commits atomically; Cancel/Close/Escape discards the draft; a non-owner cannot PATCH.

### reader_shortcuts_keep_order_on_overflow

- Covers: BR-1.28
- Given A pane has ordered pins and long labels, with a late pin or unpinned file selected.
- When The divider/window, density or zoom reduces available toolbar width and later widens it.
- Then Labels use saved short labels or ellipsis at standard font size; complete trailing optional tabs disappear first, leading pins keep order, current and All documents remain reachable, and no source/history/scroll changes occur.

### reader_navigator_preserves_pane_scope

- Covers: BR-1.13, BR-1.22, BR-1.14
- Given Main and reference show same-ticket, different-ticket or repository sources.
- When All documents is opened in a ticket pane, searched, and a file or separate opposite-pane action is activated.
- Then The owner/pane heading and paths identify the source; name selection stays local, the arrow opens opposite, no third pane is created and independent Back/Forward restore their own source/scroll.

### reader_single_document_has_no_switcher

- Covers: BR-1.29, BR-1.22
- Given A ticket has only Main, or a repository reference is promoted.
- When The reader opens or the source changes live between one and several ticket documents.
- Then Only multi-document ticket sources expose shortcuts/All documents; single Main retains static identity and explicit current-document comparison; repository mode has no ticket navigation; histories/copy/outline remain useful.

### reader_navigator_adapts_to_available_space

- Covers: BR-1.13, BR-1.28
- Given A selected file is deep in a bulky hierarchy and reader space is narrow or short.
- When All documents is opened, searched with the keyboard, cleared, selected or dismissed with Escape.
- Then The responsive navigator uses available space, keeps search/selected row/actions visible, exposes hidden pins, restores focus correctly and never closes the reference/viewer behind it.

### reader_pinned_settings_returns_to_reader

- Covers: BR-1.27, BR-1.14
- Given Both panes have reading positions and the owner opens Configure pinned tabs from one navigator.
- When They edit and save or cancel, then close Settings.
- Then Settings opens the focused Appearance section without a nested navigator stack; saved values update both panes, cancellation does not; closing restores the originating pane entry and both source/scroll/history states.

### reader_pinned_documents_drag_reorder

- Given three staged pin rows.
- When the owner drags the last before the first, uses Up/Down and saves.
- Then preview and persisted order match; edited values stay with their rows, and keyboard reorder remains available.


## UAT r21 — acceptance corrections

### reader_current_shortcut_is_idempotent

- Given a selected ticket subdocument, loaded or awaiting its original response.
- When its active shortcut or current navigator row is activated repeatedly with pointer/keyboard.
- Then the original response completes normally, with no stuck pending cover, duplicate request, URL/history change or scroll reset; the opposite pane is unchanged.

### reader_pinned_documents_drag_reorder (refined)

- Given three staged rows, including edited labels.
- When a row is dragged across siblings and held before release.
- Then the whole row follows the pointer and its dimmed insertion position is visible before drop. Drop stages the order without saving; cancelled drag restores the prior draft. Up/Down, edits and later Save preserve the same row identities.

## UAT r22

- reader_recent_tabs_supplement_pins: configured pins stay in order. Up to two recently visited unpinned files follow in document order, and revisiting one leaves its tab in place. Resize removes recents first and keeps the current file reachable. Changing owner or project clears the recent list.
- reader_navigator_document_families: activate primary file names directly; disclose companions separately; flatten one-readable-file subtrees with ancestry; use muted recursive file counts, Expand all/Collapse all and filtered canonical results in either pane.
- reader_single_pane_metadata_row: one navigation line; full-path copy and exact-file timestamp share an in-flow row. Unknown dates keep the path. Split comparison retains pinned source paths and independent scroll.

- reader_reference_recents_survive_hide: visit two unpinned reference sources, return to a pin, hide/reveal and retain the exact recent order; owner changes and viewer reopen reset recents independently of reference history.


## UAT r23 — grouped pinned document families

- reader_family_pin_menu: root+dotted+directory members share one counted menu in either pane; current-file selection is idempotent and opposite actions retain canonical delivery. Production styleguide uses the same controller and exactly one dialog per sample.
- reader_family_pin_edges: first-pin overlap precedence, dot/slash boundaries, zero/one matches, missing roots, selected family, narrow access and live deletion. Counts update; removing the final member closes the menu and restores focus to All documents.
- reader_main_path_metadata: ticket Main's complete path is copied beside the date in content, outside the single-pane navigation line.
- reader_family_pin_settings: bounded selectors round-trip through the existing staged owner editor; unsupported patterns fail without replacing saved settings.


## UAT r24 — anchored family dropdowns

A family tab opens a compact, non-modal dropdown anchored directly beneath that tab, using the existing Radix Popover interaction pattern. No backdrop, centred navigator shell, page-wide blocking, close button or footer. Show the family label and readable-file count, every matching document immediately in canonical source order, the current checkmark and a separate opposite-pane arrow on each row. Remove the redundant outer family folder; retain nested paths and disambiguate duplicate filenames visibly. Exact matching, grouping membership, pin order and saved settings are unchanged.

Small families (up to eight files) need no search field. Larger families add search and a bounded internal scroller; the dropdown grows only to its content and stays within available viewport space, flipping above or shifting at edges. Keyboard arrows/Home/End and letter navigation reach files; Tab reaches the opposite action; Escape/outside dismiss without hiding reference or closing the reader. Restore the invoking tab, or a safe live source control if it disappeared; outside clicks retain their destination focus. Opening another family or All documents closes the current dropdown.

All documents retains the roomy searchable navigator and full hierarchy. Its pinned-family shortcuts may scope that existing navigator; they do not create a second layer. No redundant root expansion is required in the tab dropdown.
