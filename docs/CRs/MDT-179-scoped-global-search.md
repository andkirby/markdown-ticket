---
code: MDT-179
status: Implemented
dateCreated: 2026-06-05T14:56:43.971Z
type: Feature Enhancement
priority: Medium
relatedTickets: MDT-275,MDT-136,MDT-252
phaseEpic: MDT-228
implementationDate: 2026-11-03
implementationNotes: Current-project document search and shared bounded frontend discovery implemented. 53 browser, 119 affected frontend unit and 48 document API tests passed; build, types, lint, scoped complexity, strict trace and independent review passed. Backend caching remains Proposed MDT-275.
---

# Add scoped global search

## 1. Description

### Requirements Scope
`full` — complete outcome requirements for search scope behavior.

### Problem
- Users need to find projects by natural partial names such as `task ma` or `task manager` without visually browsing the project list.
- Current quick search behavior is ticket-oriented, so project and future document results could become confusing if mixed into one undifferentiated list.
- Search is expected to expand beyond ticket key/title matching into project lookup, document lookup, and ticket content search.

### Affected Areas
- Frontend: command palette search experience, project navigation, document navigation.
- Search behavior: ticket title/key search, future ticket content search, project search, document search.
- UX documentation: search scopes, keyboard behavior, result grouping, and prefix behavior.

### Scope
- In scope:
  - A visible scoped search model for quick search.
  - Separate result groups for projects, tickets, and documents when global search is active.
  - Project search by project code, title/name, and meaningful partial word prefixes.
  - Explicit user controls for switching search scope.
  - Optional semantic prefixes for power users.
  - Rules that prevent project, ticket, and document results from appearing as one ambiguous result type.
- Out of scope:
  - Choosing a specific indexing or backend search implementation.
  - Replacing the existing project browser surface.
  - Full implementation of document content search if architecture decides it belongs in a later CR.
  - Search history, saved searches, and personalized ranking.

## 2. Desired Outcome

### Success Conditions
- Users can press the existing quick-search shortcut and search across supported entity types from one entry point.
- Users can type a natural partial project query and see matching projects as project results, not ticket results.
- Users can distinguish project results from ticket and document results before selecting anything.
- Users can narrow search scope to projects, tickets, or documents without learning hidden shortcut sequences.
- Existing project-scoped ticket search using project code syntax remains understandable and does not conflict with project lookup.
- Future document search can fit into the same scoped-search model without redesigning the command palette again.

### Constraints
- Must preserve the existing quick-search shortcut as the primary keyboard entry point.
- Must keep result types visually and semantically separate.
- Must preserve existing ticket key and project-scoped ticket search behavior unless explicitly migrated through the design workflow.
- Must provide a visible mode/scope indicator when scope changes.
- Must keep keyboard navigation predictable for grouped results.
- Must respect existing project visibility and access boundaries.

### Non-Goals
- Not adding a second primary global hotkey for project search.
- Not relying on repeated shortcut presses as the only way to change search mode.
- Not making project search depend on exact project code knowledge.
- Not exposing hidden or private project names through global search.

## 3. Open Questions

| Area | Question | Constraints |
|------|----------|-------------|
| UX | Should the default mode be global grouped search or ticket-first search with project suggestions? | Must not bury strong project matches behind ticket results. |
| UX | Which visible scope controls should be offered? | Must be discoverable without relying on hidden shortcuts. |
| Syntax | Which semantic prefixes should be supported for projects, tickets, and documents? | Prefixes must not conflict with existing project-scoped ticket search. |
| Ranking | When should project matches appear above tickets? | Natural partial name matches must make project switching efficient. |
| Documents | Should document search include title/path only first, or content from the start? | Future content search must fit the same grouped result model. |
| Tickets | Should ticket content search be merged into ticket results or presented as a separate match subtype? | Users must understand whether a match is from title/key or content. |
| Access | How should read-only and token-scoped sessions constrain global search results? | Search must reflect only projects and documents visible to the current session. |

### Known Constraints
- Quick search is the existing keyboard entry point for ticket discovery.
- Project browser already provides a visual project list with project-only filtering.
- Project-scoped ticket search already uses project code syntax.
- Access-controlled sessions must not reveal unavailable project names, documents, or tickets.

### Decisions Deferred
- Implementation approach is determined by `mdt:architecture`.
- Data loading and indexing strategy is determined by `mdt:architecture`.
- Exact result row components and keyboard handler changes are determined by `mdt:architecture` and `mdt:tasks`.
- Test structure and fixture strategy are determined by `mdt:tests`.

## 4. Acceptance Criteria

### Functional
- [x] Quick search exposes visible search scopes for global, tickets, projects, and documents.
- [x] Users can switch scope using visible UI controls.
- [x] Keyboard users can switch scope without using a pointer.
- [x] Native Tab reaches controls; Left/Right/Home/End select scope tabs while preserving the query (accepted MDT-136 behavior).
- [x] Global search presents projects, tickets, and documents in separate labeled groups.
- [x] Project results are visually distinct from ticket and document results.
- [x] Selecting a project result switches to that project.
- [x] Typing a partial project name such as `task ma` can match a project named `Task Manager`.
- [x] Exact ticket-key queries continue to prioritize ticket lookup.
- [x] Project-scoped ticket search remains unambiguous when a user searches tickets within a selected project scope.
- [x] Document results can be added without changing the scoped-search interaction model.
- [x] Empty states clarify the active scope and do not imply that other scopes were searched when they were not.

### Non-Functional
- [x] Search mode changes do not cause layout jumps in the command palette.
- [x] Result grouping remains readable on mobile and desktop viewports.
- [x] Keyboard focus remains inside the command palette while it is open.
- [x] Search does not reveal entities unavailable to the current access mode.

### Edge Cases
- [x] Queries that match both a project name and ticket title show separate project and ticket results.
- [x] Queries that match only hidden or inaccessible projects do not expose those project names.
- [x] Invalid project-code syntax does not block project name lookup in the project scope.
- [x] No-results states distinguish between no project matches, no ticket matches, and no document matches.
- [x] Switching scope preserves or clears the query according to a visible, predictable rule.

## 5. Verification

### How to Verify Success
- Manual: Search for a partial project name and verify a project result appears as a project result.
- Manual: Search for a term that matches both a project and a ticket and verify grouped results are not ambiguous.
- Manual: Switch between search scopes using keyboard controls.
- Manual: Verify exact ticket-key search still opens the expected ticket result.
- Manual: Verify project-scoped ticket search remains understandable after project search is added.
- Automated: Test query classification for ticket, project, document, and global modes.
- Automated: Test grouped result rendering and keyboard selection behavior.
- Automated: Test access-limited sessions do not receive inaccessible project, ticket, or document results.

## 6. Technical Debt

| ID | Description | Impact | Priority |
|----|-------------|--------|----------|
| TD-1 | **Resolved 2026-11-03** — current-project filename/default-title discovery, Documents scope/group, exact navigation and shared bounded frontend retention are implemented. Existing authorized discovery is reused; incremental backend caching remains separate Proposed MDT-275. See [UAT evidence](MDT-179/uat.md). | Deferred document slice delivered and verified. | Medium |
| TD-2 | **useQuickSearch internal clamp removed** — The `useMemo` that clamped `selectedIndex` to `filteredTickets.length - 1` was removed because the modal now manages multi-section navigation. If `useQuickSearch` is ever used outside `QuickSearchModal`, selection index may exceed ticket count. | Low risk — only used in QuickSearchModal. | Low |

## 8. Clarifications

### UAT Session 2026-11-02

- Same-ticket preparation for TD-1: find current-project documents by filename and their existing default title/H1 metadata. The user explicitly deferred cross-project document search. No new ticket or document-body search; MDT-211 ticket-body full-text remains separate.
- Existing discovery/access/viewer boundaries are reused. Ticket subdocuments remain excluded by the proposed tree reuse; including them needs an explicit later expansion. Historical research was reconciled against current code and disposable runtime probes.
- Refined in place: BR-1.4/BR-5.2 reconcile with accepted MDT-136 native Tab/roving tabs; BR-2.1/BR-2.5/BR-4.3/BR-4.4 complete document grouping/selection/entity filtering/query preservation. Added BR-7.1–BR-7.4, C7–C9 and clarification-routed Edge-1/Edge-2. Earlier trace IDs are preserved.
- Proposed defaults, not user-approved facts: documents stay visibly current-project only when All projects broadens other entities; no current project yields an explanation; explicit other-project key/@CODE never expands document search. Exact mixed-scope and special-query presentation remains in the current brief's Open Decisions.
- Updated requirements, BDD, architecture, tests, tasks and research; wrote `uat.md` as the current-round brief. Canonical stages are synced in order and rendered. Strict mode was attempted on the original state but found no baseline; no new lock is created while presentation cases remain unapproved. See the brief for exact validation results.
- Analysis evidence: 57 existing server tests passed; source probes verified metadata serialization, eligibility, cache lifetime/freshness and bounded synthetic timings. No product code, UI/browser UAT, commit, server restart or ticket closure is part of this assignment. Existing `Implemented` status records the earlier shipped scoped-search work, not acceptance of this document slice.
- Follow-up explicitly requested by the user: disposable real-repository performance PoC. [poc.md](MDT-179/poc.md) records 236 eligible documents, 40 existing-backend read-only GETs (98.8ms median, 179.7ms p95, 906.9ms first observed), and 10,000 Chromium filename/title searches (0.1ms p95). This supports existing-tree/in-memory matching with asynchronous acquisition and coalesced refresh. No product code or requirement semantics changed; proposed UX decisions remain open.
- Caching review requested by the user: [caching.md](MDT-179/caching.md) records approved loaded-tree intent, recommended retained per-project/frontend/backend design, rejected timestamp-only/polling/watcher-pinning options, edge cases, maintenance costs and pending validation. Detailed architecture remains draft; no unapproved cache obligations or expanded product tasks were persisted.

### UAT implementation round 2026-11-03

- User authorized organizing tickets, refining UAT and implementing with maintainable architecture first. Current-project filename/default-title document search and shared frontend retention are the delivery. Optional backend incremental caching is a separate Proposed [MDT-275](MDT-275-document-discovery-cache.md) under MDT-228.
- Edge-1/2 are resolved: current-project document labels even with All projects; no-project explanation; explicit ticket keys/@CODE suppress document matches without retargeting. Existing ticket/project behavior is preserved.
- BR-7.5/C10, retained_document_tree, retained-reader/harness obligations and TASK-8 extend canonical trace. Earlier IDs/history are preserved; requirements baseline is locked and strict stages pass. See [current UAT](MDT-179/uat.md) for executed evidence, corrections and final review status.
- Final acceptance: 53 browser tests, 119 affected frontend unit tests and 48 document API tests passed; build, types, lint, scoped complexity and all five strict trace stages passed. Independent review round 2 passed after correcting the stable-ID/code collision finding. Local proof and reviewed limitations are recorded in the UAT brief.


### UAT Session 2026-11-09

- User reported SMFL missing in All while visible in Projects and authorized UAT plus implementation. Original implementation thread: thr_2wmf75r7un.
- Refine BR-3.1/BR-3.2 and reconcile Edge-1 in place: All and Projects discover the same authorized visible projects independently of ticket location. Preserve explicit @CODE, ticket and document boundaries.
- Updated requirements, BDD, architecture, tests, tasks and surface docs; replaced uat.md with the current-round brief. Sync and relock requirements for strict drift validation. TASK-9 is the focused implementation slice; prior completed tasks remain historical delivery.
- Verification: focused unit/browser RED→GREEN, 62 browser tests and 89 affected unit tests passed; changed types, frontend build, frontend ESLint, semantic classes and strict trace passed. Two legacy ticket-empty tests now explicitly select Tickets; assertions are preserved. The user clarified that the starting project was MDT; the unit regression uses MDT explicitly. No commit or server restart.

> Requirements trace projection: [requirements.trace.md](./MDT-179/requirements.trace.md)
>
> Requirements notes: [requirements.md](./MDT-179/requirements.md)
>
> Assessment: [assess.md](./MDT-179/assess.md)
>
> BDD trace projection: [bdd.trace.md](./MDT-179/bdd.trace.md)
>
> BDD notes: [bdd.md](./MDT-179/bdd.md)
>
> Architecture trace projection: [architecture.trace.md](./MDT-179/architecture.trace.md)
>
> Architecture notes: [architecture.md](./MDT-179/architecture.md)
>
> Tests trace: [tests.trace.md](./MDT-179/tests.trace.md)
>
> Tests notes: [tests.md](./MDT-179/tests.md)
>
> Tasks trace: [tasks.trace.md](./MDT-179/tasks.trace.md)
>
> Tasks: [tasks.md](./MDT-179/tasks.md)
