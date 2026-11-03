# Research: Document Search Integration into QuickSearch

## Current reconciliation — 2026-11-02

This section supersedes the June implementation recommendation below. The June material is retained as historical research, not an approved current change list. Current execution brief: [uat.md](uat.md). No product implementation or browser acceptance occurred in this analysis.

### Provenance and current behavior

| Question | Verified evidence |
|----------|-------------------|
| Source | `server/services/DocumentService.ts:76` delegates discovery to TreeService and enriches favorites. `TreeService.ts:36–58` resolves ID or code, reads config, builds a new strategy and filters to document paths/ticket exclusion. |
| Returned fields | `server/strategies/DocumentNavigationStrategy.ts:20–27` spreads base file plus metadata at the top level; `DocumentFavStateService.ts:68–77` preserves those fields. `DocumentController.ts:95–115` serializes the result directly. Runtime JSON contains `name`, relative `path`, `type`, `kind`, nullable `title`, and date strings. The narrower `server/types/tree.ts` does not remove metadata during serialization. |
| Default title | `server/commands/ExtractMetadataCommand.ts:41–52` reads the file and stat, using the first line matched by `/^#\s+(\S.*)$/m`. It does not parse YAML title, HTML title/H1 or Setext headings. A missing title is null. DocumentsLayout's displayed title falls back to name (`DocumentsLayout.tsx:719–727`). |
| Markdown edge case | Disposable runtime fixture with a fenced `# Fenced pseudo heading` followed by `# Real heading` returns `Fenced pseudo heading`. This is a demonstrated inherited metadata limitation; this round does not approve a parser rewrite. Search should reuse existing metadata rather than introduce inconsistent extraction. |
| Eligibility | `PathSelectionStrategy.ts:69–128` walks real directory/file entries, respects depth/exclusion checks, includes lowercase `.md`, `.html`, `.htm`, and skips root `index.html`. Nested `docs/site/index.html` remains eligible. Folders without supported descendants are pruned. Symlink entries, `.txt`, uppercase `.MD`, hidden/common-ignore paths and over-depth files did not enter the probe's returned tree. |
| Config nuance | `TreeBuilder.ts:49–83` globs, but PathSelectionStrategy ignores that list and walks again. Final configured-path matching in `TreeService._findMatches` is exact tree-path matching, not glob expansion. Do not assume documented glob intent is fully implemented. `shouldIgnorePath` compares configured excludes to project-relative prefixes: `excluded` excludes root `excluded/`, but did not exclude `docs/excluded/` in the probe. These are inherited boundaries to characterize, not authorization for fixes here. |
| Ticket subdocuments | ConfigRepository adds ticketsPath to excludes; strategy excludes that directory, and TreeService applies a final ticket-path filter. Probe primary ticket and its `requirements.md` subdocument were both absent. Do not union ticket-subdocument APIs into this search without an explicit scope expansion. |
| Access | `server/modules/documents/router.ts:19–36,59` calls ensureProjectVisible before discovery. `server/http/projectAccess.ts:9–27` checks current access and returns generic 404 for hidden/unavailable projects. authFetch must be used. A 404 may mean unavailable project or no document config; it must not always be presented as “not configured.” HTML preview token minting remains owner-only and search does not grant preview access. |
| Cache lifetime | ExtractMetadataCommand caches for one hour per instance; direct extractor probe retained a changed title until invalidate. However TreeService constructs DocumentNavigationStrategy on every request, and each owns a fresh FileOperationInvoker/extractor. Two requests through the same TreeService returned the new H1 and an added file. No durable document-tree cache was found in this path. |
| Cache/config caveat | FileOperationInvoker lazily fetches `http://localhost:3001/api/config/global`, with fallback to 3600 seconds and `ttl || 3600`. Probes stubbed this call; real latency may include config-call/fallback cost. Do not assume global cache clearing affects newly created strategy instances or that title cache TTL controls cross-request discovery freshness. |
| Existing live refresh | DocumentsLayout loads per project, listens to `document:file:changed` and `sse:reconnected`, and reloads the tree (`DocumentsLayout.tsx:273–417`). SSEClient maps `document-change` to the event bus (`frontend/src/services/sseClient.ts:363–383`). Quick Search currently has no document snapshot/refresh path. Config-change events that do not reach this existing lifecycle remain a watchlist; reopen must revalidate. |
| Current project | Quick Search is composed in `frontend/src/components/routes/ProjectOverlays.tsx:183–198`, under ProjectRouteHandler. It receives route project code plus selectedProject context is available in that composition. QueryParts.projectCode can name a different ticket-search target; never use it as the selected document project. No global/root Quick Search entry point is being added. |
| Grouping/keyboard | SearchScopeBar hides Documents. QuickSearchResults has a scaffolded DocumentResultRow but its callback is a no-op. QuickSearchModal's total, resultIdentity and Enter dispatcher omit documents. Group order is remote tickets → local tickets → projects → documents. MDT-136's useQuickSearchKeyboard owns native Tab boundaries, F6/Shift+F6, input arrow scroll-follow and opener restoration. June Tab-cycling advice is superseded. |
| Navigation | `frontend/src/routes.ts:106–112` owns buildDocumentPath and encoded project-relative file query. DocumentsLayout supports it and opens server-derived markdown/HTML kinds through existing viewer branches. ProjectOverlays is the wiring point; App.tsx is a route table. Concurrent MDT-248 ticket-reader work is outside this change. |

### Latency and freshness characterization

**Real-repository follow-up:** the user requested a PoC on this checkout. [poc.md](poc.md) is now the performance decision evidence: 236 files, existing-backend GET median 98.8ms / p95 179.7ms / first observed 906.9ms over 40 requests, and Chromium filename/title matching p95 0.1ms over 10,000 queries. Existing source acquisition read 433 files (~4.54MiB), including 197 outside the returned set. Reuse the existing tree with asynchronous acquisition, snapshot reuse and single-flight/coalesced refresh; no new index is justified here. See the raw samples for real versus controlled config-fetch conditions and limits. Earlier synthetic timings below are historical characterization, not the current repository's latency estimate.

Disposable source probes under `/tmp/mdt179-analysis/` created and removed their own temporary projects. No real project/config was edited and no user server was contacted or restarted.

- Small fixture tree: 14.61ms for nine returned files; a second request observed updated H1 and a new file.
- Synthetic 200 eligible documents (~2KB each) plus 40 files outside configured `docs`: first request 29.53ms, second 15.18ms, **240 metadata file reads each time**. Final filtering happens after walking/metadata extraction, so returned-file count understates I/O. These are local source measurements with stubbed config fetch, not HTTP/browser latency, a large-repo benchmark, or an SLA.
- A client snapshot avoids rediscovery per keystroke but must be project/access scoped, discarded on close/change and refreshed through the existing open/event/reconnect lifecycle. Requests can be slow/race; stale results must not enter counts or navigation.
- Existing API tests passed: `bun run --cwd server jest --runInBand --runTestsByPath tests/api/documents.test.ts tests/api/public-sharing.test.ts` — **57 tests, 2 suites**, exit 0; existing open-handle warning. This does not prove the complete document GET access matrix or new UI behavior.

### Recommendation and decisions

Use the existing authorized current-project tree, flatten eligible files, and match filename/default title in memory. Carry nullable title and kind to presentation. No per-result body fetch, new extractor/index, cross-project scan or mandatory new backend endpoint is justified by current evidence. The shared unified endpoint still has no document contribution (`shared/services/search/SearchService.ts:168`); the historical SearchController stub described below moved and no longer exists in that form.

All projects must preserve ticket/project behavior. Proposed document defaults are a visibly current-project-only group, no document request without a current project, and no retargeting from another-project key/@CODE. These are proposals, not user-approved presentation facts; see Edge-1/Edge-2 and uat.md. Existing-tree reuse leaves ticket subdocuments excluded. Path-only matching, new metadata parsing and content search are outside the approved filename/default-title outcome.

Alternatives: a shared DocumentsLayout snapshot saves acquisition only when that view is mounted and needs a new state/lifecycle owner; a current-project backend search can reduce payload on measured large projects but does not eliminate the current cold walk; cross-project indexing/full-text search is deferred. Choose larger architecture only from measured need.

---

## Historical research — 2026-06-07

**CR**: MDT-179
**Date**: 2026-06-07
**Status**: Research complete, awaiting implementation decision

---

## 1. Problem Statement

MDT-179 implemented scoped global search with four scope tabs (All / Tickets / Projects / Documents), but the **Documents** scope returns zero results. The infrastructure is scaffolded — `DocumentResultRow`, `SearchScope` enum, `QuickSearchResults` grouping — but no actual document search logic or data flow exists.

The DocumentsView already has a working client-side search that filters a document tree by name, title, and path. This research investigates how to bridge that capability into the QuickSearch modal.

---

## 2. Current State Audit

### 2.1 What Exists

| Artifact | Location | Status |
|----------|----------|--------|
| `SearchScope.DOCUMENTS` enum value | `domain-contracts/src/search/types.ts` | ✅ Defined |
| `DocumentResultItemSchema` (Zod) | `domain-contracts/src/search/schema.ts` | ✅ Defined |
| `DocumentResultRow` component | `frontend/src/components/QuickSearch/DocumentResultRow.tsx` | ✅ Renders doc items |
| `QuickSearchResults` documents section | `frontend/src/components/QuickSearch/QuickSearchResults.tsx` | ✅ Groups + renders |
| `SearchScopeBar` "Documents" tab | `frontend/src/components/QuickSearch/SearchScopeBar.tsx` | ✅ Visible |
| `QuickSearchModal` scope filtering | `frontend/src/components/QuickSearch/QuickSearchModal.tsx` | ✅ Filters by scope |
| Backend `SearchController.searchDocuments` | `server/controllers/SearchController.ts` | ⬜ Stub — empty |
| `useDocumentSearch` hook | `frontend/src/hooks/useDocumentSearch.ts` | ❌ Does not exist |
| `QuickSearchModal` → document data flow | `QuickSearchModal.tsx` | ❌ Passes `[]` |
| `onSelectDocument` callback | `App.tsx` → `QuickSearchModal` | ❌ Not wired |

### 2.2 What's Missing (the gap)

1. **No `useDocumentSearch` hook** — the modal has no way to fetch or filter documents.
2. **Backend stub** — `SearchController.search()` skips documents entirely (`// Document search will be implemented when document content search is added`).
3. **No `documentResults` wiring** — `QuickSearchModal` passes `documentResults={}` (empty default) to `QuickSearchResults`.
4. **No document selection handler** — `App.tsx` does not pass `onSelectDocument` to the modal.
5. **No keyboard Enter dispatch for documents** — the `handleKeyDown` Enter handler checks projects and tickets but not documents.
6. **No `totalSelectableResults` offset for documents** — the flat index calculation excludes documents.

---

## 3. How DocumentsView Search Works (Reference Model)

The existing DocumentsView (`frontend/src/components/DocumentsView/DocumentsLayout.tsx`) performs **pure client-side filtering** on an already-loaded document tree.

### 3.1 Data Loading

```text
GET /api/documents?projectId=XYZ → TreeNode[] (nested tree)
```

The backend `DocumentController.getDocuments()` calls `DocumentService.discoverDocuments()`, which uses `TreeService.getDocumentTree()` to scan configured document paths and return a nested `TreeNode[]`.

### 3.2 TreeNode Structure

```typescript
// server/types/tree.ts
interface TreeNode {
  name: string       // filename or folder name
  path: string       // relative path from project root
  type: 'file' | 'folder'
  children?: TreeNode[]
  favorite?: boolean
  favoritedAt?: string
}
```

The frontend extends this with optional metadata:

```typescript
// frontend/src/components/DocumentsView/FileTree.tsx
interface DocumentFile {
  name: string
  path: string
  type: 'file' | 'folder'
  title?: string           // from YAML frontmatter
  children?: DocumentFile[]
  dateCreated?: Date | string
  lastModified?: Date | string
  favorite?: boolean
  favoritedAt?: string
}
```

### 3.3 Search Algorithm

```typescript
// Simplified from DocumentsLayout.tsx filteredFiles
const searchTerms = query.toLowerCase().trim().split(/\s+/)

// AND logic: every term must match at least one field
const matchesSearch = searchTerms.every(term =>
  fileName.includes(term) ||
  fileTitle.includes(term) ||
  filePath.includes(term)
)
```

Key characteristics:
- **AND logic** across whitespace-delimited terms
- **Three match fields**: `name`, `title`, `path` (all case-insensitive `includes`)
- **Folder propagation**: folders appear if they have matching children
- **No scoring**: simple boolean match (first-match display order)
- **No backend round-trip**: filters the already-loaded tree in memory

---

## 4. How Project Search Works (Existing Pattern)

`useProjectSearch` (`frontend/src/hooks/useProjectSearch.ts`) provides the closest parallel pattern:

```typescript
// Hook signature
useProjectSearch({ projects: Project[], query: string, maxResults?: number })
  → { matches: ScoredProject[], isEmpty: boolean }
```

Architecture:
1. **Input**: takes `projects[]` already loaded by the parent (`App.tsx`)
2. **Matching**: pure function `matchProjects()` — scores by code prefix and name word-prefix
3. **Output**: `ScoredProject[]` sorted by score
4. **Integration**: `QuickSearchModal` calls the hook, passes results to `QuickSearchResults`

This is a **client-side-only** approach with no backend involvement.

---

## 5. Approaches

### Approach A: Client-Side Document Search (Recommended)

Mirror the `useProjectSearch` pattern: load documents for the current project, filter client-side.

#### Data Flow

```text
QuickSearchModal
  │
  ├── useDocumentSearch({ projectId, projects, query })
  │     ├── Load: GET /api/documents?projectId=X  (one project)
  │     ├── Flatten TreeNode[] → flat file list (skip folders)
  │     ├── Score: match by name / title / path (AND logic)
  │     └── Return: ScoredDocument[] (max 10)
  │
  ├── QuickSearchResults(documentResults=[...])
  │     └── Renders "Documents" group with DocumentResultRow items
  │
  └── Enter handler → onSelectDocument(projectId, path)
        └── navigate(/prj/CODE/documents?file=PATH)
```

#### Required Changes

| # | File | Change |
|---|------|--------|
| 1 | `frontend/src/hooks/useDocumentSearch.ts` | **New file** — hook + `matchDocuments()` + `flattenTree()` pure functions |
| 2 | `frontend/src/hooks/__tests__/useDocumentSearch.test.ts` | **New file** — unit tests |
| 3 | `frontend/src/components/QuickSearch/QuickSearchModal.tsx` | Add `useDocumentSearch` hook, wire `documentResults`, add Enter dispatch for documents, add offset to `totalSelectableResults` |
| 4 | `frontend/src/App.tsx` | Add `onSelectDocument` callback → navigate to document |
| 5 | `frontend/src/components/QuickSearch/QuickSearchModalProps` | Add `onSelectDocument` prop |
| 6 | `frontend/src/components/QuickSearch/DocumentResultRow.tsx` | No change needed (already renders `DocumentResultItem`) |

**Estimated complexity**: Small (1 new hook, 3 integration edits)

#### Scoring Design

```text
Priority: exact name > name prefix > title match > path segment match > substring
```

| Match type | Score |
|------------|-------|
| Exact filename match (no extension) | 100 |
| Filename prefix match | 90 |
| Title word-prefix match | 80 |
| Title substring match | 60 |
| Path segment prefix match | 50 |
| Name substring match | 40 |
| Path substring match | 20 |

#### Cross-Project Consideration

For `scope === 'global'`, the hook should:
1. Search current-project documents (already loaded via `GET /api/documents?projectId=X`)
2. **Not** load documents for all projects (would be too expensive)
3. Cross-project document search is deferred to the backend approach (Approach B)

For `scope === 'documents'` (documents-only scope), the same behavior — current project only.

#### Caching

- Cache the `GET /api/documents` response per `projectId` for the modal's lifetime
- Invalidate on modal close (documents may change between searches)
- Alternative: reuse the `createSearchCache()` from `useCrossProjectSearch` with a short TTL

#### Pros / Cons

| Pros | Cons |
|------|------|
| Consistent with project search pattern | Current-project only (no cross-project doc search) |
| No backend changes | Must load full document tree per query |
| Fast for single project | Tree may be large for projects with many docs |
| Low implementation risk | Does not search document content (title/path only) |

---

### Approach B: Backend Document Search via Unified Endpoint

Implement the `SearchController.searchDocuments()` stub to search documents server-side.

#### Data Flow

```text
QuickSearchModal
  │
  ├── useUnifiedSearch({ query, scope: 'documents' })
  │     └── POST /api/search { query, scope: 'documents' }
  │           └── SearchController.searchDocuments()
  │                 ├── For each project: TreeService.getDocumentTree()
  │                 ├── Flatten + filter by name/title/path
  │                 └── Return DocumentResultItem[]
  │
  ├── QuickSearchResults(documentResults=[...])
  └── Enter handler → onSelectDocument(projectId, path)
```

#### Required Changes

| # | File | Change |
|---|------|--------|
| 1 | `server/controllers/SearchController.ts` | Implement `searchDocuments()` — iterate projects, call `TreeService.getDocumentTree()`, flatten, filter |
| 2 | `server/tests/api/search.test.ts` | Add document search integration tests |
| 3 | `frontend/src/hooks/useDocumentSearch.ts` | **New file** — calls `POST /api/search` with `scope: 'documents'` |
| 4 | `frontend/src/hooks/__tests__/useDocumentSearch.test.ts` | **New file** — unit tests |
| 5 | `frontend/src/components/QuickSearch/QuickSearchModal.tsx` | Wire `useDocumentSearch` + Enter dispatch |
| 6 | `frontend/src/App.tsx` | Add `onSelectDocument` callback |
| 7 | `frontend/src/services/dataLayer.ts` | Add `searchDocuments()` method |

**Estimated complexity**: Medium (backend + frontend changes, I/O-heavy search)

#### Performance Concerns

The backend must call `TreeService.getDocumentTree()` for **each visible project**, which:
- Reads the filesystem for each project's configured document paths
- Builds and filters a tree
- Is I/O-bound and could be slow for many projects

Mitigations:
- Cache document trees per project (in-memory, TTL-based)
- Limit to current project by default, cross-project only on explicit request
- Async parallel scanning with `Promise.all()` and timeout

#### Pros / Cons

| Pros | Cons |
|------|------|
| Cross-project document search | Backend changes required |
| Server-side caching opportunities | I/O-heavy, needs perf analysis |
| Consistent with `POST /api/search` architecture | More integration test surface |
| Scales to content search later | Higher implementation risk |

---

### Approach C: Hybrid — Client-Side Now, Backend Later

Implement Approach A immediately for current-project document search, then migrate to Approach B when cross-project or content search is needed.

The `SearchController` stub already exists and is correctly commented — it serves as the migration point.

---

## 6. Recommendation

**Approach C (Hybrid)** is recommended:

1. **Ship Approach A now** — unblocks the Documents scope tab with current-project search
2. **Defer Approach B** — when cross-project document search or content search is needed, implement the backend endpoint
3. **Keep the backend stub** — `SearchController.searchDocuments()` placeholder is already correctly positioned

### Rationale

| Factor | Approach A | Approach B | Approach C |
|--------|-----------|-----------|-----------|
| Implementation speed | Fast | Medium | Fast (phased) |
| Risk | Low | Medium | Low |
| Feature coverage | Current-project only | Cross-project | Phased |
| Backend changes | None | Required | Deferred |
| Consistency with project search | ✅ Same pattern | ❌ Different pattern | ✅ Starts same |
| Future-proof | Needs refactor for cross-project | Ready for content search | Migrates cleanly |

---

## 7. Historical Implementation Proposals (Approach A; superseded)

These research proposals are retained for history, not as unfinished delivery tasks. Current architecture, executable tasks and verified outcomes are in [architecture.md](architecture.md), [tasks.md](tasks.md) and [uat.md](uat.md).

### Phase 1: Hook + Pure Functions

- Create `frontend/src/hooks/useDocumentSearch.ts`
  - `flattenTree(nodes: TreeNode[]): FlatDocument[]` — recurse tree, return file-only nodes
  - `scoreDocument(query: string, doc: FlatDocument): number` — score by name/title/path
  - `matchDocuments(options): ScoredDocument[]` — AND logic, sorted by score
  - `useDocumentSearch({ projectId, query, maxResults? }): UseDocumentSearchResult`
  - Fetch `GET /api/documents?projectId=X` with caching (ref-based, not state-triggered)
  - Return `{ matches, isEmpty, loading }`

### Phase 2: Unit Tests

- Create `frontend/src/hooks/__tests__/useDocumentSearch.test.ts`
  - `flattenTree` — nested tree → flat list, skips folders
  - `scoreDocument` — exact name > prefix > title > path > substring
  - `matchDocuments` — AND logic, maxResults, empty query returns empty
  - Hook — fetches on mount, filters on query change

### Phase 3: Modal Integration

- Edit `frontend/src/components/QuickSearch/QuickSearchModal.tsx`
  - Add `useDocumentSearch` hook call
  - Pass `documentResults` to `QuickSearchResults`
  - Add document offset to `totalSelectableResults`
  - Add document Enter handler (before/after project check)
  - Add `onSelectDocument` prop to interface
  - Scope filtering: only show documents when scope is `global` or `documents`

### Phase 4: App Wiring

- Edit `frontend/src/App.tsx`
  - Add `onSelectDocument` callback to `QuickSearchModal`
  - Navigate to `/prj/${code}/documents?file=${encodedPath}`

### Phase 5: Verify

- Cmd+K → type doc name → Documents group appears
- Scope "Documents" tab → only document results
- Enter on document → navigates to document view
- Empty state shows "No results found in documents"
- Arrow keys navigate across all groups (tickets → projects → documents)

---

## 8. Open Questions for Implementation

| # | Question | Options | Default |
|---|----------|---------|---------|
| 1 | Should document search load on modal open or on first query? | Eager (preload) vs Lazy (on query) | Lazy — avoid unnecessary API calls |
| 2 | Should the Documents scope search across all projects or current only? | Current only vs All projects | Current only (consistent with ticket default) |
| 3 | Should the `DocumentResultItem` interface match `domain-contracts` schema exactly? | Yes (reuse) vs Local (simpler) | Reuse `DocumentResultItem` from schema |
| 4 | Should document results appear in "global" scope alongside tickets and projects? | Yes vs No (documents scope only) | Yes — global shows all entity types |
| 5 | Should the document tree be cached across modal open/close cycles? | Yes (session cache) vs No (fresh each open) | Fresh each open (stale data risk is low, simplicity wins) |

---

## 9. Architecture Diagram

```text
┌─────────────────────────────────────────────────────────┐
│                      QuickSearchModal                    │
│                                                         │
│  ┌──────────┐  ┌──────────────┐  ┌──────────────────┐  │
│  │ Tickets  │  │   Projects   │  │    Documents     │  │
│  │ useQuick │  │ useProject   │  │ useDocument      │  │
│  │ Search   │  │ Search       │  │ Search           │  │
│  │ (local)  │  │ (local)      │  │ (fetch + local)  │  │
│  └────┬─────┘  └──────┬───────┘  └────────┬─────────┘  │
│       │               │                    │             │
│       └───────────────┼────────────────────┘             │
│                       ▼                                  │
│            ┌─────────────────────┐                      │
│            │  QuickSearchResults │                      │
│            │  ┌───────────────┐  │                      │
│            │  │ Tickets group │  │                      │
│            │  ├───────────────┤  │                      │
│            │  │ Projects group│  │                      │
│            │  ├───────────────┤  │                      │
│            │  │ Documents grp │  │  ← NEW               │
│            │  └───────────────┘  │                      │
│            └─────────────────────┘                      │
│                       │                                  │
│                       ▼                                  │
│            ┌─────────────────────┐                      │
│            │   Selection Router   │                      │
│            │  ticket → navigate   │                      │
│            │  project → navigate  │                      │
│            │  document → navigate │ ← NEW                │
│            └─────────────────────┘                      │
└─────────────────────────────────────────────────────────┘

Data Sources:
  Tickets:   useQuickSearch (local filter on tickets[] prop)
  Projects:  useProjectSearch (local filter on projects[] prop)
  Documents: useDocumentSearch (fetch GET /api/documents → local filter) ← NEW
```

---

## 10. Future Extensions

These are explicitly **out of scope** for the initial implementation but documented for traceability:

| Extension | Description | Depends On |
|-----------|-------------|------------|
| Cross-project document search | Search documents across all projects | Backend `SearchController.searchDocuments()` |
| Document content search | Full-text search inside markdown files | Backend indexing (e.g., ripgrep, SQLite FTS) |
| Recent documents | Show recently opened documents when query is empty | `documentNavigation` localStorage |
| Pinned/favorite documents | Show favorited documents in quick search | `DocumentFavStateService` |
| Document preview | Inline preview of matched document on hover | New component |
