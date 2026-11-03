# UAT Refinement Brief

## Closure verification — 2026-11-02

The delivered reader scope through UAT r19 is complete. The user authorized moving/committing MDT-248 once closure verification passed. This is automated verification plus the prior recorded design reviews, not a new manual-user acceptance claim.

- Affected Chromium suite: **110 passed, 1 existing skip**, 12 changed browser specs, 3.3m. Command: `bun run test:e2e -- <12 changed spec files> --project chromium --workers=1 --retries=0`. The retained skip is the pre-existing MDT-094 path-traversal test in subdoc-navigation.spec.ts; this round makes no claim to fix it.
- Final placement-helper browser confirmation: **3/3 passed without retries**, covering zero-flow geometry, discoverability and reference-to-main navigation (`--grep 'ticket_reference_chip_preserves_flow|ticket_reference_action_is_discoverable|reference_ticket_link_opens_in_main'`).
- Main-history stress: **10/10 passed without retries**. Repeated main_history_restores_ticket_document and reference_ticket_link_opens_in_main five times each. Includes exact prior source URL/scroll and viewer close/reopen reset.
- Full frontend units: **1,346 passed, 0 failed**, 2,891 assertions, 129 files (`bun run fe:test`). After the final placement-helper extraction and test formatting, focused SmartLink/picker/main-history checks passed **21/21**, 55 assertions.
- Changed-file TypeScript: **2 projects, 72 files passed**. Production and live-styleguide builds passed. Scoped frontend ESLint has zero warnings; semantic-class, whitespace and knip file checks passed. Knip retains its existing unused-ignore configuration hint; builds retain dependency annotation/large-chunk warnings.
- Canonical requirements, BDD, architecture, tests and tasks validate with **zero issues** and were rendered. New picker/outline keyboard helpers, case model/pane and main-history tests are linked to their obligations/tasks. No new frontend module enters the metrics red zone; SmartLink/index, TicketViewer/index and TicketSidePane were already red at HEAD and remain inherited complexity debt.

The initial broad browser run needed two history retries. Closure corrected route-versus-painted-content visits, duplicate-render scroll overwrites, stale restore callbacks and viewer-open reset. The final 110-check run and repeated history run used no retries. Main visits follow committed URLs; restoration waits for matching ticket content.

The docs now describe the shipped compact pane switch, collision-aware picker popover, bilateral reference actions, source metadata, shared toolbar, icon-only per-pane outline, device details toggle and dedicated repository reader route. Historical task/UAT sections remain dated records. The alternate mobile picker sheet is Proposed MDT-267; dedicated wide-table navigation/inspection is Proposed MDT-268. Neither blocks the delivered requirements. Ignored local MDT-248 review PNGs were deleted; canonical specs/embedded mockups/live styleguide remain the durable record.

Validation was scoped to the frontend and affected browser journeys. No backend/MCP/cloud or full monorepo suite was run. Development servers were not restarted. Commit is authorized; pushing remains outside this closure.

## Objective

Round 19 — 2026-11-01. Apply the approved document-outline concept with icon-only Contents in both reader toolbars, and ensure ticket/repository SmartLinks offer opposite-pane actions from either side. Same MDT-248; prior evidence/history remains in tests.md and CR Section 8.

## Approved Changes

- Remove the reader's persistent floating ToC. Each main/reference toolbar has the same 32px ListTree icon before Copy, a Contents tooltip and source-specific accessible name. No visible Contents label, extra row or toolbar height.
- Open a transient searchable On this page outline with actual rendered heading IDs/levels, Top and current section. Select closes it and scrolls only that pane; URL/visit history and other source position stay unchanged. Escape/outside/focus follow the existing Popover contract.
- Observe source/live heading changes, retain duplicate-slug identity, hide empty/sandboxed outlines and keep compact/fullscreen access. Menus start closed; legacy ticket ToC expansion does not open them. The Documents workspace retains its separate ToC.
- Share the labelled comparison presentation through ReferenceLink; TicketReferenceLink remains a compatibility export. Eligible same-project repository links, as well as ticket references, point/open right from main and left from reference. Ordinary document following stays in its current pane; outside/other-project/missing policy remains.
- Preserve source/session/scroll and exact main Back to a previous ticket subdocument. No new dependency, backend API, polling, portal framework or read-policy bypass.

## Changed Requirement IDs

BR-1.23 refined; BR-1.24/BR-1.25 added. Existing BR-1.14/BR-1.21/C2/C3/C4/C6/C8/Edge-8 support history, ticket comparison, rendering, accessibility and source/policy isolation.

## Affected Downstream Trace

New reader_outline_is_pane_scoped and repository_smart_link_opens_in_main scenarios. OBL-reader-document-outline, OBL-repository-opposite-pane, TEST-reader-document-outline and TEST-repository-comparison-unit connect new outline/action artifacts with existing reader, source, toolbar, styleguide and E2E/unit owners. Existing responsive/reference obligations are updated for the new composition. TASK-20 is the current slice.

## Execution Slices

### TASK-20 — shared icon-only outline and opposite-pane SmartLinks

One editing owner. Own ReaderDocumentOutline/useDocumentOutline/CSS, shared ReaderPaneToolbar slot, main/reference composition and scroll-padding, production styleguide, ReferenceLink/ticket compatibility/SmartLink delivery, timing-safe scroll and cross-mode history restore, plus owner specs/selectors/tests. Direct GREEN: reader_outline_is_pane_scoped, repository_smart_link_opens_in_main, TEST-reader-document-outline, TEST-repository-comparison-unit. Supporting: full reader/subdocument navigation, focused units, build/TS/scoped lint/semantic/whitespace and all canonical stages.

## Validation

Verified on 2026-11-01:

- Combined Chromium reader/subdocument-navigation: 56 passed, 1 existing skip (1.2m). All 39 reader journeys passed; 17 subdocument-navigation checks passed and its existing path-traversal test stayed skipped. Command: `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts tests/e2e/ticket/subdoc-navigation.spec.ts --project chromium --workers=1 --retries=1`; no retries were used in the final run.
- Focused browser proof: 4/4 passed (16.3s), including duplicate IDs, live file-watcher headings, source-isolated scroll/current section, final-row visibility, keyboard/Escape, compact/no-heading controls, bilateral repository links, Back and production styleguide/chip geometry.
- Focused units: 103 passed, 0 failed (284 assertions, 11 files), including new SmartLink normal-following, both directions, other-project/outside and missing-target cases.
- Production/styleguide build, explicit frontend TypeScript, scoped zero-warning ESLint, semantic-class contract and whitespace checks passed. Canonical requirements/BDD/architecture/tests/tasks validate with zero issues and were rendered; no strict lock.
- Production screenshots inspected: both bottom table rows are unobstructed at rest, both headers show only the Contents glyph, and the compact reference popup shows its own section/current marker without changing the other pane. PNGs remain ignored/disposable; copies are in thread storage.

Timing/pixel/history corrections were tested: close/focus/click snapshots settle before source scrolling starts, rem-based spacing is read as resolved pixels, and cross-mode main history restores the complete subdocument URL rather than its ticket root.

This records the r19 focused run before closure. The 2026-11-02 closure section supersedes its ticket status and commit hold; it does not claim a manual user test pass.

## Watchlist

- Source selection uses actual rendered IDs within the owning scroll root; global IDs and a second Markdown parser are prohibited here.
- Resolve scroll-padding/label-gap to pixels before arithmetic. Portal focus restoration and host click snapshots must settle before section smooth-scroll starts; cancel pending frames on unmount.
- Main history follows committed source URLs independently of delayed ticket paint; cross-mode Back navigates to the complete ticket subdocument URL and restores after its content is ready.
- Preserve unrelated dirty work and sanitized sample vocabulary. The delivered picker is a collision-aware popover. Mobile sheet exploration is MDT-267; dedicated wide-table navigation/inspection is MDT-268. They are separate Proposed follow-ups.

## Post-closure divider junction correction — 2026-11-02

User review found that the production split reserved the full 9px resize target as a blank gutter, disconnecting the toolbar rules at the central divider. The resize target now overlaps the pane edges while only the centered 1px rule occupies flow. Keep the conservative 689px compact threshold, source state and resize behavior. The production junction matches the connected-line reference without restoring the obsolete visible Contents label.

Verified: production/styleguide build and CSS parse/whitespace passed; targeted Chromium divider and compact-switch journeys passed 2/2 without retries (11.0s). Geometry assertions pin aligned toolbar bottoms, a 1px visual separation and the centered 9px resize hit area. The existing journey also checks drag clamping, double-click reset, keyboard nudges and persisted split restoration.

## Post-closure reference heading isolation — 2026-11-02

User report: activating a heading in reference added a fragment to the main ticket URL and could scroll a matching heading in main. The new reference_heading_anchors_stay_in_own_pane reproduction failed before the fix with the main URL ending in #common-section. Native heading permalinks bypassed pane delivery and resolved duplicate IDs globally.

Reference now delegates unmodified fragment activation to its own scroll root through useReferenceFragmentNavigation. Resolve actual local IDs, preserve duplicate suffixes, respect scroll padding and apply after capture/focus snapshots. Missing local targets never fall back to main. Main URL, main reading position and visit histories remain unchanged. Main/outside permalink and explicit modified/new-tab/download handling are preserved. No development server restart. Shared-scrollbar styling is recorded in a separate commit.

Verification: the new targeted reproduction passed, then Chromium reader + SmartLink-anchor regressions passed **41/41 without retries** (1.2m). Includes pointer/Enter, duplicate headings, ordinary fragments and a heading found only in main. Focused pane/SmartLink/Markdown processor units passed **67/67**, 168 assertions. Production/styleguide build, changed-file TypeScript (2 projects, 7 files), zero-warning scoped lint, semantic/whitespace checks and new-hook metrics passed. Canonical stages validate with zero issues; requirement BR-1.24, scenario/test-plan, helper artifact/obligation and TASK-21 were synchronized and rendered. User authorized committing this correction after verification; no push.

## Post-closure source-pane ticket following — 2026-11-02

User correction: a normal same-project ticket click in reference must follow reference; only Open beside opens the opposite pane. The old BR-1.7/BR-1.12 and code routed normal ticket activation from either pane to main. Refined those contracts plus BR-1.21, preserving repository delivery, source/read policy, cross-project/outside-reader and modified-browser activation.

DocumentDelivery now has separate followTicket and explicit openTicket intents. Reference following reuses its authoritative ticket resolver and existing reference history; explicit comparison retains the main destination. Cover ticket Main and nested DOCUMENT-classified ticket routes. Live styleguide examples follow their own source pane. Owner specs, BDD, architecture/tests/tasks and canonical trace are synced through TASK-22.

Verification: two new unit cases reproduced the missing normal-follow calls before the fix. Final pane/SmartLink/resolver units passed 51/51 (127 assertions); main and Ctrl/Cmd activation remain native. Chromium reader/subdocument/document-reference suite passed 60 checks with one existing path-traversal skip, no retries (1.5m). Browser proof includes normal root/nested reference following, unchanged main URL/identity, reference Back/Forward and explicit left-directed button/context-menu comparison. Production/styleguide build, changed-file TypeScript (2 projects, 7 files), zero-warning scoped ESLint, semantic and whitespace checks passed. No server restart or push; unrelated MDT-206 changes were preserved. User authorized committing this correction after verification.

## Post-closure raw frontmatter correction — 2026-11-03

User screenshot showed a valid leading YAML block rendered as oversized prose/headings in a main ticket subdocument. The source was valid; main subdocument rendering bypassed the extractor already used by reference and Documents view. The new ticket_subdocument_frontmatter_stays_out_of_prose case first failed because main had no Frontmatter disclosure.

Main now splits frontmatter before Markdown rendering. Shared DocumentFrontmatter replaces duplicated disclosure markup in Documents/reference and is also composed in both main modes, preserving raw YAML highlighting/escaping and the existing CSS. Source-keyed details begin collapsed for a new file. Metadata stays out of prose, heading outlines and structured ticket/date values; source files and raw caches are unchanged. No backend, watcher, polling, dependency or server restart. Unrelated MDT-179/MDT-269 work was preserved.

Verification: Chromium reader + Documents Markdown rendering/live-update suites passed **45/45 without retries** (1.4m). The new case includes independent disclosures, body/outline separation, switching to a plain source, ticket promotion and repository promotion. Focused TicketViewer/TicketSidePane/MarkdownViewer/content-loader units passed **53/53**, 153 assertions. Existing tests cover raw HTML escaping, syntax highlighting and non-leading/unterminated input. Production/styleguide build, changed-file TypeScript (2 projects, 6 files), zero-warning scoped ESLint, semantic/whitespace and new-component metrics passed. Canonical requirement BR-1.26, scenario, artifacts/obligation, tests and TASK-23 validate with zero issues and were rendered. Browser screenshot inspected: collapsed Frontmatter replaces the YAML/setext block; body headings retain their normal hierarchy. Review PNG stays ignored/disposable. User authorized committing this correction after verification; no push.

## Post-closure frontmatter frame correction — 2026-11-03

Expanded Frontmatter inherited the normal prose code-block frame, producing nested rounded borders. The disclosure now owns the outer frame and header separator; its YAML block is transparent, borderless and square-cornered. Regular prose code blocks retain their styling. The surface spec records the same rule.

Verification: light/dark computed-style assertions and screenshots confirm one frame. The complete frontmatter Chromium journey passed 1/1 without retries (5.3s), using a temporary runner config with direct Vite to avoid the styleguide watcher's startup page reload; backend, ephemeral ports and fixtures remain unchanged. Production/styleguide build, CSS parse, changed-file TypeScript and whitespace checks passed. No development server restart or push.
