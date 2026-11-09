# Tests: MDT-179

## Cache contract

frontend/src/services/documents/DocumentTreeReader.test.ts: ten deterministic tests for warm reuse/expiry, shared requests, stable-ID/code namespace separation, explicit legacy-code resolution and removed-project retirement, invalidation in flight, failures/retry, retained/active/oversized bounds, abandoned pending bounds/abort, eviction and disposal. Colocated Bun tests follow frontend/src/AGENTS.md; tests/ remains Playwright-only.

## Preserved unit harness

Existing QuickSearch keyboard tests mount the auth/reader owners. Scope assertions now cover all four approved entity scopes. Existing row fixtures carry file kind/type and preserve the project badge/name assertions. No assertion is removed or replaced with a weaker stand-in. Existing query, highlight, external link and SmartLink index tests remain active.

## Browser acceptance

Seven MDT-179 cases in tests/e2e/quick-search/documents.spec.ts cover real discovered filename/title/untitled/HTML files, body/path-only and ticket-area exclusion, current-project/All projects/explicit syntax, exact click/Enter paths, responsive footer, no per-keystroke request, shared Documents View reuse, retained project return, isolated error/retry, live add/edit/delete, protected revalidation and focus recovery.

Acceptance command also includes MDT-136 UAT, scoped-search, Documents navigation/live-updates/favorites/filename-tabs and inline-code SmartLink regression. Existing backend document API tests characterize the reused endpoint; no backend source is changed.

## Verification contract

Final exact commands and content bindings are sealed with mdt-verify. Earlier immutable pre-state evidence establishes cache/browser RED before implementation; a second architecture round records the independent SmartLink discovery owner found by UAT. Abandoned pending-entry bounds also have a focused observed RED→GREEN. Final closure plan binds the reviewed implemented snapshot after those refinements; its commands use not-run pre-state and require all green with zero skips. See uat.md for actual outcomes and evidence pointers.

Favorite preservation: hold the first PUT while a second user intent is made; require immediate two-item UI intent, only one in-flight PUT, cumulative second save and persisted state after reload. Existing six-favorite regression remains unchanged.

### Favorite preservation

The existing favorites regression reloads only after its final full-state PUT is confirmed, rather than treating an optimistic count as persistence evidence. Preserve every existing six-favorite, navigation and reload assertion; add a successful final-response assertion. This is asynchronous test readiness, not a weaker persisted-state expectation. Browser reload while writes are still pending is outside this acceptance claim.

## Identity regression

Independent review found the former cold alias choice could turn an unambiguous stable-ID request into an ambiguous code request. Acquisition must retain the selected ID. Replace tests that assumed IDs/codes were interchangeable with stronger loader-reference assertions and distinct per-project trees, covering a code equal to another ID, preloaded code-like IDs, in-flight isolation and removed-project retirement. Legacy adapter tests explicitly resolve codes using visible project metadata. No backend lookup-policy change is part of this fix.

## UAT 2026-11-09

TEST-visible-project-discovery covers BR-3.1/3.2/2.3/4.4 and C4/C5. Add regression assertions to the existing modal keyboard harness and a real full-stack case in tests/e2e/quick-search/uat.spec.ts: other-project code/prefix/name matching with ticket location off, scope parity, toggle independence, local-versus-remote tickets, and click/Enter navigation. Run focused RED before product edits, then all scoped-search/quick-search browser tests, affected modal/project/query units, changed types, frontend build and scoped lint with source frozen during acceptance.

Acceptance backtrack: the first broad run passed 60/62; two legacy ticket empty-state assertions assumed All had no Documents status group. Preserve their assertions and select Tickets for their terminal no-match checks in quick-search/modal.spec.ts and quick-search/external-references.spec.ts. This reconciles ticket-only test intent with the accepted grouped document state; no product empty-state behavior is changed.
