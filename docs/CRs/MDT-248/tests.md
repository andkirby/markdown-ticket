# Tests: MDT-248

## Closure evidence — 2026-11-02

Current results: affected Chromium 110 passed/1 existing skip without retries; repeated history journeys 10/10; full frontend units 1,346/1,346; final focused SmartLink/picker/history units 21/21; changed-file TypeScript, production/styleguide build, scoped ESLint/semantic/knip and canonical all-stage trace checks passed. See [uat.md](uat.md) for commands, scope, inherited warnings/skip/complexity debt and final placement-helper browser confirmation. Historical evidence below retains its original dates and does not imply current gaps. Mobile picker sheet and wide-table enhancements are separate MDT-267/MDT-268 follow-ups.

## Historical verification intent — UAT r19 (prior reader regressions retained)

Canonical coverage: [tests.trace.md](tests.trace.md). Target UX: [ux-design.md](ux-design.md). The plan below defines coverage; current pass/fail evidence is recorded in the closure section and [uat.md](uat.md).

### Project isolation — first blocking slice

- Project A: visit two references, scroll each, step Back, then switch to B. B must have its own history/index/titles/scroll, or no session if never used.
- A -> B -> A restores A's session without losing B's. Close/reopen restores only the matching project, hidden with its reveal affordance.
- Same relative filename in both projects must render distinct content. Cache, fetch URL, hand-off, copy and link source context must all use the document's owner.
- Delay A's response until B is active; A must neither render in B nor overwrite B's persistence, title or scroll. Repeat with a cache hit and with a failed request.
- Seed valid legacy project+ticket snapshots: first r12 use must ignore all of them, initialize new-format histories empty, and never migrate/reinterpret their paths. Visit 51 distinct references in one project: exactly 50 remain, the oldest is evicted and index/scroll/title keys remain valid; another project's history is unchanged.
- Existing per-ticket store tests alone do not establish isolation of live reader state.

### Navigation and header

- Filter nested document paths; Main remains reachable; keyboard/touch actions and no-results state work.
- Document name navigates its pane; Open beside leaves main intact, replaces right and extends only its history. Verify same-doc dedupe.
- Main Back/Forward restores visited tickets/subdocs/scroll independently within one viewer-open lifetime. Close/reopen clears main Back/Forward; reference history still restores hidden. Reference Back/Forward and jump menus remain independent.
- Same-ticket, different-ticket and repository provenance remains correct after main navigation and promotion. Copy actual main/subdoc paths on both sides.
- Details toggle: click/Enter/Space; tooltip on focus; no hover dropdown; expanded state survives tickets/projects/reopen and unavailable storage degrades safely. Repository mode does not reset the preference.
- Fullscreen/Restore preserves both document locations, histories, scroll and split preference. Header/toolbars remain pinned; compact pane switching and the reader-centred navigator/sheet preserve all state (MDT-267 absorbed in r20).

### Promotion and dedicated reader route

- Close main with same-ticket and other-ticket references. The selected file fills the reader; title, key-template priority, metadata and Trace availability all use the new owner.
- Promote a repository reference. Keep title/path/copy/hand-off; no stale ticket identity, badges or Trace.
- Promotion pushes /prj/{sourceProject}/read?doc={encodedProjectRelativePath}; main Back and browser Back restore the prior ticket URL without double-pushing. Existing /documents?file= URLs must still open the workspace. Fresh/reloaded /read links open document mode with no active reference and disabled main Back. Close uses replace to the source Documents-view URL; missing/invalid/denied targets fail without stale ticket chrome.
- Main Back returns to the previous main location. No duplicate hidden reference/pill after promotion; other projects remain unchanged.
- Failed/removed target and stale responses cannot pair a new header with old content or old metadata. Surviving scroll and focus are preserved.

### Baseline regressions retained

Open/follow document links, hide/reveal/discard, source-based link normalization, flagged missing links, sandboxed HTML, density/theme parity, error containment, toast stability, split keyboard/drag persistence, trace #trace behavior, epic destination and delivery outside the viewer.

## Evidence collected 2026-10-31

Command: bun test --isolate ./frontend/src/config/sidePaneSessions.test.ts ./frontend/src/components/TicketViewer/TicketSidePane.test.tsx

Result: 31 pass, 0 fail, 82 assertions. Link-config/document-index fetches emitted ECONNREFUSED warnings because their localhost service was unavailable. These are existing component/store tests, not a live reproduction or new-project-isolation proof. No browser, full E2E suite or real-user acceptance pass was performed for r12.

Initial spec-trace all-stage check: requirements, BDD, architecture and tests passed; tasks had six existing closure gaps from prior UAT additions. This round repairs those links without claiming the corresponding runtime was reverified.

## Execution gates

TASK-12a closes navigation/copy through TEST-reader-navigation-truth and the picker/main-history scenarios. TASK-12b separately closes header/details/fullscreen through TEST-reader-navigation-header and its three scenarios. TASK-13 adds repository_reader_route_entry_and_exit and verifies against canonical designs; optional local images are cleaned up after implementation and UAT are complete.

## UAT r13 verification

- ticket_reference_opens_beside: same-project ticket A -> B/Main without changing A URL/scroll; explicit icon, keyboard/touch and context-menu access; B's right picker selects a nested subdocument and returns to B/Main; replacement/history; normal ticket navigation unchanged.
- document_picker_search_and_keyboard: collapsed nested search, actual file-path matching, repeated names without unrelated ancestors, pane-correct markers, arrow navigation, selection, Escape focus and outside dismissal.
- Guard missing-ticket/path and delayed resolution after project change/viewer close/replacement. Keep existing reference/history/promotion and link-classification regression tests.
- Commands/results for this round are recorded in uat.md after execution; this plan does not claim acceptance.

## Evidence collected 2026-11-01 — UAT r13

- 31 Chromium regression checks passed; final focused entry run passed 3 checks (two overlap the regression run). Exact E2E commands and durations are in uat.md.
- 49 unit/component tests passed, 154 assertions, covering picker, reference resolver, side pane, project isolation and SmartLink. Existing isolated localhost config/index warnings remain; no service was restarted.
- Production build, standalone styleguide build, targeted ESLint and scoped whitespace checks passed. All canonical spec-trace stages report zero issues.
- Browser checks cover explicit ticket-reference comparison, actual slug/path resolution, right-owner Main/subdocuments, context menu, keyboard/outside/Escape dismissal, replacement/history, root/subdocument promotion, normal ticket navigation, namespace aliases, narrow overlay, fullscreen and preload regressions.
- Final human acceptance and the complete E2E suite remain unverified; no ticket closure is implied.

### R13 reported-gap regression — configured .tickets

A dedicated fixture uses ticketsPath=.tickets and documentPaths=[docs/site]. The test first asserts Documents API 403, then verifies real Main content/title, right subdocument/Main switching, zero load error, visible 16px split SVG, one search focus outline and unbordered mixed-case pane markers. This catches the source-routing failure missed by docs/CRs fixtures.

Focused run after correction: 5 Chromium checks passed (14.3s): ticket_reference_outside_document_paths, ticket_reference_opens_beside (ticket and repository main), document_picker_search_and_keyboard and ticket_document_picker_opens_beside. Build and targeted lint passed.

## UAT r14 verification scope

TEST-reader-toolbar: pane_toolbar_identity_and_actions, reference_picker_opens_in_main and toolbar_styleguide_cases in side-doc-pane.spec.ts. Verify both copy paths and hover fill, filename/namespace identity despite mismatched H1/Jira title, conditional owner key, path below label, repository-only hand-off, right-edge close, opposite icon directions, nested hover, retained reference and main Back. Live six-case styleguide uses real production components, supports history/selection and has no toolbar overflow at 320px in light/dark. Retain r13 .tickets read-policy regression, independent navigation/promotion/history, narrow overlay and existing component tests. Automated results do not imply human acceptance.

R14 result (2026-11-01): full side-doc-pane.spec.ts Chromium run 31/31 passed (1.1m); focused unit/component run 57/57 passed with 178 assertions. Production/styleguide build, TypeScript, scoped ESLint, semantic-class and whitespace checks passed; all trace stages have zero issues. Successful toolbar and light/dark matrix screenshots inspected. Test artifacts remain ignored. Main-open metadata race was fixed by reusing the existing reference resolver and rejecting empty path normalization. Full-suite/human acceptance is not claimed. See current uat.md for commands and limitations.

## UAT r15 verification scope

TEST-reader-reference-chip covers zero-flow geometry (including complete chip removal), reveal/focus, compact visual size, enlarged minimum target, clipped line-end placement/no horizontal overflow, light/dark production styleguide cases, and coarse-pointer reachability. reference_ticket_link_opens_in_main proves both inline and context-menu left glyph/delivery, retained right source/scroll and main Back. SmartLink unit coverage proves pane context, native href and outside-reader/cross-project exclusion; resolver coverage rejects a superseded main navigation. Re-run full reader Chromium journeys, focused units, build/TypeScript, scoped lint/semantic/whitespace and all-stage trace validation.

R15 supporting lifecycle gate: useTicketDocumentRealtime.test.tsx verifies that a new owner's tree cannot remove the previous owner's still-settling selection, while real same-owner removals still reconcile. Repeat the new left-ticket journey and main-history/reference regressions; the full reader spec must pass after this guard.

R15 closure (2026-11-01): final full reader Chromium run 33/33 passed (1.0m); seven-file focused unit/component run 72/72 passed with 208 assertions. Build/TypeScript/scoped lint/semantic/whitespace and all-stage trace checks pass. Final light/dark chip screenshots inspected. Earlier run failures led to the owner-transition guard and accurate source-link hover interaction after context-menu dismissal; see current UAT brief for evidence and limitations. This does not close outstanding mobile/ToC/table-navigation work or human acceptance.

## UAT r16 verification scope

TEST-reader-document-metadata: browser dates from actual ticket subdocument stat and repository stat, labelled Updated/Created tooltip toggle, shared placement/source identity and reference persistence across main navigation. Supporting tests cover shared RelativeTimestamp Radix/native labels, Documents viewer/sync-state parity and project-qualified index metadata. Run full reader journeys and applicable unit/build/lint/TS/trace gates; retain earlier reader gaps and human acceptance status.

R16 closure (2026-11-01): full reader Chromium 34/34 passed (1.2m); 99/99 focused unit/component tests, 272 assertions across 11 files; production/styleguide build, frontend TypeScript, scoped lint/semantic/whitespace and all trace stages pass. Inspected shared metadata presentation in the production styleguide. Metadata uses exact file/project sources; unknown dates remain hidden. No full-suite/human acceptance or ticket closure claimed.

## UAT r17 — responsive comparison and reader bounds

Direct GREEN targets: narrow_viewport_pane_overlays (refined), compact_reader_switch_preserves_both_documents and reader_height_stays_within_viewport; TEST-reader-responsive-layout covers C1/C2/C3 plus promotion/fullscreen/history invariants. Exercise real production components at short/narrow sizes, actual source paths, independent scroll regions and ToC containment/Top. Full reader regression and focused unit suites remain required. R16 evidence above remains historical; latest run results are recorded after completion.

TASK-18 implementation/focused verification complete: Chromium 53 passed, 1 existing skip (36/36 reader journeys plus 17/18 subdocument-navigation checks, 1.2m); 99/99 units (272 assertions), build/TS/scoped lint/semantic/whitespace and all-stage trace validation pass. Complete-card and compact-state screenshots inspected. Portal/body lifecycle and cached-content history restore regressions are corrected. No commit/push; human acceptance remains pending. Mobile picker sheet and dedicated table-navigation enhancements remain separate open work.

## UAT r18 — labelled action contrast and bilateral reachability

Direct GREEN targets: ticket_reference_chip_preserves_flow (refined), ticket_reference_action_is_discoverable, reference_ticket_link_opens_in_main and TEST-reader-reference-chip. Verify no prose reflow, above-link geometry, whole-link hover/focus, mouse travel across the gap, light/dark contrast >=4.5:1, edge clamping/flipping, touch reachability and actual main-right/reference-left delivery with histories preserved. Full reader regression, existing focused units, build/TS/lint/semantic/whitespace and canonical validation remain supporting gates. R17 evidence above remains historical; r18 results follow verification.

TASK-19 implementation/focused verification complete: final reader Chromium 37/37 (1.0m, retries enabled but none used), focused units 99/99 (272 assertions), production/styleguide build, frontend TypeScript, scoped lint/semantic/whitespace and all-stage trace validation pass. Production light/dark screenshots inspected for both directions. Actual inset positioning fixes the scrollable-overflow union caused by negative transforms; pointer-step, Tab, touch, contrast and clipping checks pass. Earlier full attempt's picker timeout coincided with startup styleguide page reload; the complete fresh run is green. No commit/push or human acceptance; earlier separate gaps remain pending.

## UAT r19 — icon-only per-pane outline and document hand-off

Direct GREEN: reader_outline_is_pane_scoped, repository_smart_link_opens_in_main and TEST-reader-document-outline. Supporting: mirrored ticket comparison, main/reference history, compact/fullscreen bounds, production styleguide, full reader/subdocument-navigation Chromium and focused units. Verify real rendered duplicate heading IDs, independent source scroll/current section, unobstructed final table row, keyboard/search/Escape, no empty outline and exact Back to prior subdocument. New SmartLink unit cases cover both repository directions, normal following, outside/other-project and known-missing isolation. Final evidence follows verification.

TASK-20 implementation/focused verification complete: final combined Chromium 56 passed, 1 existing skip (39/39 reader and 17/18 subdocument-navigation; 1.2m, no retries used), 103/103 focused unit/component checks (284 assertions), production/styleguide build, frontend TypeScript, scoped lint/semantic/whitespace and all-stage trace validation pass. Both-bottom-rows and compact reference-outline screenshots inspected. Shared icon-only Contents, DOM/source/live heading scope, conditional popup and bilateral ticket/repository actions are implemented. No commit/push or human acceptance; earlier separate gaps remain pending.

## Post-closure reference fragment regression

The new reference_heading_anchors_stay_in_own_pane journey first reproduced the exact main URL pollution (#common-section), then passed with source-local handling. It checks matching IDs across panes, duplicate heading suffixes, click/Enter, ordinary fragments, missing local targets, correct scroll padding and unchanged main URL/scroll/reference history. Current execution evidence is appended in uat.md.

## Source-pane ticket following regression

Ordinary same-project reference ticket Main/subdocument activation now invokes its normal-follow authority, independent from Open beside. Unit coverage includes both route forms, separate action handlers and native main/Ctrl/Cmd behavior. Browser coverage follows a root ticket from repository prose, restores own Back/Forward, follows a nested ticket document from reference, then uses button/context menu to open it in main while retaining reference. Earlier identity/promotion fixtures now use the explicit opposite-pane action when they intentionally change main from reference. Final reader/subdocument/document-link run: 60 passed, 1 existing path-traversal skip, zero retries.

## Main/subdocument frontmatter regression

The new browser case starts from raw leading YAML with status/date/ticket fields. The main reader must show a collapsed raw disclosure and only document-body headings in prose/outline. Open the same source beside, expand independently, promote ticket/repository references and switch to a plain document. Existing MarkdownViewer/TicketSidePane units check raw escaping/highlighting and absent/non-leading/unterminated cases. Final evidence: 45 browser checks and 53 focused units passed, with build/TypeScript/lint/semantic and canonical trace gates green. See uat.md for exact scope.

## UAT r20 — verification contract

- Configuration contract: defaults versus explicit empty pins, canonical path uniqueness and invalid paths/labels, atomic whole-list save, unrelated-field preservation, owner gate and owner-gated `readerOptions` reads and no read-only config probes. Extend domain config schema/selector/patch/default tests and `server/tests/services/config/adapters/StorageAdapters.test.ts` / `server/tests/api/selector.test.ts` plus the existing configuration route tests.
- Settings editor: add/remove/Up/Down, optional labels, defaults preview, Save/Cancel/Close/Escape, permission/read-only states, failed save/retry and same-reader return. Keep other Settings controls and their storage behaviour unchanged.
- Pure shortcut model: owner-qualified file matching, source-order small collections, omitted absent pins, long/duplicate label disambiguation, zero optional pins, late selected pin/unpinned current slot and leading-prefix overflow. Cover label shortening before removal, no font-size reduction and stable output around width thresholds.
- Browser proof in `tests/e2e/ticket/reader-document-navigation.spec.ts`: settings-to-reader round trip and persisted order/labels across project/reopen; normal and denied/invalid save; single/same-ticket/different-ticket/repository sources; 340px pane width, short/narrow readers, density/zoom, divider/fullscreen/compact transitions and long labels. Assert no rail wrapping/horizontal overflow, fixed action visibility, only trailing optional pins removed, current/All documents access and owner identity.
- Navigator proof: entry from an actually visible All documents control; readable collection, full hierarchy and namespace labels, no repeated ticket prefix on every simple row, selected row entirely below sticky search, matching real ancestors, no matches/Clear, keyboard/touch opposite actions and one-layer Escape/focus. Existing global search is not copied into this surface.
- Regression: both visit histories and source scroll survive settings changes and geometry; active-source removal/fetch errors, stale project callbacks, promotion, root files outside documentPaths, fragment isolation, raw frontmatter, details and icon-only outline remain protected.
- Production styleguide uses actual new navigation/editor components for default/empty/long-label/overflow/one-document/config-error, both themes and density states, and narrow/short/fullscreen/split compositions. Generated PNGs are illustrative and remain ignored, not implementation truth.
- Run new focused RED reproductions during implementation; then relevant browser suites, focused config/editor/model units, affected server/domain checks, build/shared build, changed-file TS, scoped lint/semantic/CSS checks and canonical trace validation. Current executed results and remaining human acceptance are recorded in uat.md.


R20 source-isolation closure: `useTicketRealtime.test.ts` protects render-time owner identity and equal-key cached-content isolation. The existing A/B/A browser history journey additionally asserts that no HTTP request combines one project's route with another project's ticket key. Visual final-state checks alone missed the transient requests; retain both assertions.

R20 reference lifetime closure: delay the next main ticket's metadata response while focus remains in an expanded reference Frontmatter disclosure. Assert that the original reference scroll node stays connected, the disclosure remains open and focus stays on its summary during the pending request. After the response, assert the new main title and retained reference state. Use a controlled response gate rather than a timing delay. This reproduced the loading-guard unmount before its correction (PV-1).


## UAT r21 — acceptance corrections

- New navigation-owner units: selecting the loaded current path leaves pending null and the URL identity unchanged; repeating a pending selection preserves the original completion lifecycle.
- Pin editor units: whole-row drag image, preview order before drop, no saved/draft write before release, cancellation restores order, normal drop and keyboard moves retain values. Placeholders replace visible labels without removing accessible field names.
- Browser: hold an actual pointer drag before mouse-up, assert tentative order and dimmed source, then drop/save. Cancel another drag without changing the draft. Verify both production Settings and the production-component styleguide in light/dark and narrow layouts.
- Browser: reselect active main/reference shortcuts and current navigator row after scrolling; no pending cover, source/history/URL/scroll changes or duplicate fetch. Pending reactivation is covered at the navigation-owner unit boundary. Retain all r20 reader regressions.
- R20 historical proof: 50 reader browser checks, 1,388 frontend units, 67 domain + 38 server config + 4 owner-policy tests passed. All builds, changed TS, scoped lint, trace and independent review passed. Immutable local run 20261110T194239.475570Z-45fb1945 and envelope 20261110-r20-pv1-abd62477 retain the pre-r21 evidence; this does not verify r21.

Historical r21 partial execution (2026-11-11): 15 navigation and 10 editor units passed; build/styleguide, changed TS, scoped lint and trace passed. The active-file browser case passed; native held-drag verification was then blocked by startup/page-load timeouts. This snapshot does not replace current evidence.

R21 TASK-27 continuation (2026-11-18): [drag-fix-result.md](drag-fix-result.md) records the freshly reproduced two native failures and their event/geometry causes. The original 10 editor-owner tests plus five supplementary `PinnedDocumentsEditor.test.tsx` cases pass (15 total). Supplementary tests protect native entry admission after held preview, midpoint-pixel eligibility, stable row/edited-field identity, staging only on drop and foreign-drag rejection under the existing TEST-reader-pins-editor intent. The final same regressions run against ceca1786 production copies fail exactly entry admission/downward-midpoint/upward-midpoint while the two preservation cases pass.

Real Chromium checks retain all prior assertions: held full-row preview/dimming, disabled Apply before release, staged order after release, Cancel/reopen, Escape cancellation and unchanged persisted configuration. The dragTo/Apply case retains order, labels, persistence/reload, source/focus and scroll assertions. Three repeated focused runs pass all six cases; full reader navigation/reference + Settings workspace journeys pass 61/61. Bounded setup now waits for actual main/reference paragraph content before drag/scroll measurements; no timing sleep or assertion weakening. User visual acceptance and root final shared gates remain separate.


Root integrated confirmation (2026-11-18): full frontend 1,591/0 (3,711 assertions, 165 files), independent Reader + Settings browser 61/61, all builds/types/full frontend lint/dependency scan and standard trace validation pass. [Final review/evidence](drag-fix-result.md#root-review-and-integrated-verification--2026-11-18). This resolves the two native drag failures recorded during the earlier shared refactor baseline; user visual acceptance remains separate.

## UAT r22 verification

TEST-reader-r22-navigation maps the three current scenarios to tests/e2e/ticket/reader-navigation-r22.spec.ts. Prove fixed pins plus capped local recents and overflow priority, both-pane family/singleton canonical selection and opposite delivery, recursive counts/bulk/search/keyboard, single-pane path/date copy (unknown dates included) and comparison-mode identity/scroll. Existing reader, subdocument navigation, settings and production-styleguide journeys remain preservation coverage. No assertion is removed to make a regression green; old toolbar-path expectations may change only for the approved single-pane relocation.

R22 fixture correction: physical singleton coverage uses snapshots/only.md because existing discovery reads physical folder files one level deep. The earlier snapshots/final/only.md fixture was outside that read policy. This increment does not expand backend discovery; canonical singleton selection, ancestry, filtering and bilateral transfer assertions remain.

R22 preservation also repairs stale r12 subdoc-navigation assertions to the approved r20 All documents/current-identity and Main-only contracts. Singleton checks now retain canonical ancestry instead of requiring a redundant folder; SSE checks reopen the collection to inspect actual refreshed rows. No meaningful navigation, content, URL, rejection or scroll assertions are removed.

R22 live geometry caught metadata overflow at 420px (354px row versus 391px scroll width). The long-path source now has a zero minimum inline size; the browser regression selects an explicit long filename before narrowing, checks no horizontal overflow and retains the full canonical path for copying.

Completion review R22-PV-1 requires reference recent-list state above visibility-dependent content. A dedicated real-browser journey verifies retained order after Escape/reveal and separate resets after owner change and viewer reopen.


## UAT r23 — grouped pinned document families

TEST-reader-r23-navigation has seven Playwright journeys under four scenario IDs: mixed namespace/directory membership and bilateral delivery; boundary/overlap/zero/one/missing-root cases and narrow geometry; Main metadata/path copy; real staged settings/API round-trip and rejected patterns; SSE deletion/count/focus lifecycle; executable styleguide groups in both panes with one dialog per case. TEST-reader-r23-contract extends the existing domain tests for valid selector persistence and rejected glob/traversal forms. Existing reader/r22 and unit suites remain preservation gates. Do not weaken assertions or count failed/infrastructure runs as acceptance.

The additional Main-only deletion journey locks the static identity focus fallback. Custom-label search is checked in the scoped and full collection. The legacy default-order assertion now polls for the complete unchanged row order after asynchronous tree discovery; its original immediate snapshot failed at an empty loading list. No order, content or rejection assertion is removed.


## UAT r24 — anchored family dropdowns

A family tab opens a compact, non-modal dropdown anchored directly beneath that tab, using the existing Radix Popover interaction pattern. No backdrop, centred navigator shell, page-wide blocking, close button or footer. Show the family label and readable-file count, every matching document immediately in canonical source order, the current checkmark and a separate opposite-pane arrow on each row. Remove the redundant outer family folder; retain nested paths and disambiguate duplicate filenames visibly. Exact matching, grouping membership, pin order and saved settings are unchanged.

Small families (up to eight files) need no search field. Larger families add search and a bounded internal scroller; the dropdown grows only to its content and stays within available viewport space, flipping above or shifting at edges. Keyboard arrows/Home/End and letter navigation reach files; Tab reaches the opposite action; Escape/outside dismiss without hiding reference or closing the reader. Restore the invoking tab, or a safe live source control if it disappeared; outside clicks retain their destination focus. Opening another family or All documents closes the current dropdown.

All documents retains the roomy searchable navigator and full hierarchy. Its pinned-family shortcuts may scope that existing navigator; they do not create a second layer. No redundant root expansion is required in the tab dropdown.

TEST-reader-r24-dropdown proves anchor geometry, content-sized bounds, no backdrop/inert reader, immediate rows/counts/current state, outside/Escape/same-trigger dismissal and focus, both-pane actions, large-family search/scroll, clipping/narrow geometry, source/deletion lifetime and production styleguide. Preserve all r23 family tests with only presentation expectations changed to this approved dropdown contract.

R24-PV-1 correction: shared Modal snapshots whether an interactive Radix floating layer owned an outside pointer gesture before that layer unmounts. The gesture dismisses that layer, and both document-mousedown and backdrop-click modal closures ignore the same gesture. A later backdrop gesture closes normally. Tooltips are excluded; clicks inside the reader keep their normal action. Family state remains local/non-modal with no inertness or new global store. TASK-30 creates frontend/src/components/ui/useModalLayerDismissal.ts; modifies ui/Modal.tsx and frontend/src/MODALS.md. The owning dropdown test proves right-pane Escape and first/second backdrop-click priority while preserving the reference.
