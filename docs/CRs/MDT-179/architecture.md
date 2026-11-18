# Architecture: MDT-179 document discovery

2026-11-03: implementation authorized. Frontend retention is the first delivery. Optional incremental backend discovery is Proposed MDT-275 under epic MDT-228 and does not block this ticket.

## Owners

| Concern | Owner |
|---|---|
| Eligibility, access, metadata extraction and kind | Existing GET /api/documents and DocumentService/TreeService, unchanged |
| Common discovery representation | frontend/src/types/document.ts; FileTree reexports its existing public types |
| Retained reader | frontend/src/services/documents/DocumentTreeReader.ts |
| React lifecycle and event integration | frontend/src/components/DocumentsView/DocumentTreeProvider.tsx + frontend/src/hooks/useDocumentTree.ts, provider inside AuthSessionProvider |
| Pure local matching and palette state | frontend/src/hooks/useDocumentSearch.ts |
| Rendering and selection | QuickSearchModal, QuickSearchResults, DocumentResultRow, existing keyboard hook |
| Exact document routing | ProjectOverlays → buildDocumentPath; App remains provider/route composition |
| Documents View | DocumentsLayout consumes the same reader; viewer refresh/deletion fallback and favorites remain its concerns |

## Retained reader

One application-scoped reader owns full existing GET acquisition, immutable snapshots, per-project single-flight requests and a coalesced trailing refresh when invalidated during acquisition. No consumer owns a shared AbortController. Dispose/eviction abort shared work; stale responses cannot publish after invalidation or disposal. Load failures clear selectable rows and remain retryable, never verified empty trees. A 404 is unavailable/unconfigured, not proof of configuration absence. No new server success/failure semantics or 304 handling.

Use one existing common type, not a parallel reduced tree. Matching walks file nodes only, deduplicates relative paths, uses case-insensitive literal AND terms over filename plus existing nullable title (normalized to undefined once at the reader boundary), sorts filename-prefix matches first then stable name/path and caps at ten. Paths disambiguate but do not match independently. No body fetch, parser, index, backend endpoint or favorite/content cache is added.

Bound retained inactive entries to five projects and 2 MiB serialized data (UTF-8). Active oversized responses remain usable without truncation but are released on unsubscribe. Active consumers can temporarily exceed retention budgets. These are chosen implementation limits, not benchmark-derived facts.

## Freshness and access

Freshness age is 60 seconds, checked on access, not by polling. Within that window owner/local sessions may reuse a tree. Read-only activation always performs an authorized GET before retained rows reappear. AuthSessionProvider owns an explicit access generation advanced on credential/lock/access transitions, including same-mode share changes. The reader is replaced on that generation/mode change; unavailable/unknown access never acquires or exposes rows.

Document events invalidate the matching project; project config/visibility events invalidate/remove their project; disconnect/error hides retained rows, reconnect refreshes active consumers. Browser focus triggers revalidation, covering return from background. Inactive projects refresh on next access. An event during a request forces one trailing acquisition rather than publishing pre-event data. No cross-project request is caused by ticket syntax. Disposal prevents publication from old requests.

Remote revocation is not instantaneous. Owner/local cached display may lag an undetected remote change for the remainder of the 60-second on-access window; continuously open idle views have no bounded silent-miss recovery without an event/focus/access trigger. Read-only activation requires network authorization and does not promise offline private reuse. Existing watcher coverage can miss events (including configured single HTML files); bounded-age on-access GET is recovery, not guaranteed event-only freshness. Backend completeness, watcher coverage and validators belong to MDT-275.

## Location and UX decisions

All projects broadens tickets only; project discovery uses all visible projects in All and Projects. All/Documents labels the documents group with the current project. With no current project, Documents explains selection is needed and makes no request. Explicit ticket keys and @CODE suppress document matches; Documents explains its filename/title current-project boundary. Preserve MDT-136 query reset, highlights, native Tab/roving tabs, footer and rounded constrained modal.

Visible ordering remains remote tickets → local tickets → projects → documents. Counts, offsets, identity, scrolling and Enter use exactly those visible rows. Document loading/error/unavailable contributes zero selection targets while ticket/project results stay usable. Click/Enter both route the exact current-project relative path and close the palette.

## Alternatives and evidence

The repository PoC returned 236 documents (~60 KB), with local matching p95 0.1 ms and existing backend GET median 98.8 ms/p95 179.7 ms. It measures uncached acquisition, not cache gains. Shared frontend reuse is proportionate; incremental backend metadata caching requires separate evidence and lifecycle work (MDT-275). Persistent storage, polling, wire deltas, watcher pinning and a general cache framework are deferred/rejected in caching.md.

## UAT architecture correction

Runtime browser evidence found documentExistenceCache (SmartLink timestamps/existence) making an independent discovery GET. Its existing imperative API becomes a compatibility projection over the same reader, bound by the provider and cleared/rebound on access generation; it retains no independent network or freshness policy. Derived indexes use weak snapshot keys and subscriptions release project entries. Test seeding stays test-only. Provider and hook are separate files to satisfy Fast Refresh and keep composition distinct from acquisition. DocumentSearchState owns document status copy rather than growing nested modal branches.

## Identity and refresh preservation

All cache keys and HTTP acquisition references are stable project IDs supplied by the selected Project object. IDs and codes are separate namespaces and must never be merged or selected by whichever cache entry loaded first. A code may equal a different project's ID.

The current visible project list supplies a code-to-ID registry solely for the legacy SmartLink existence/timestamp API, whose callers pass project codes. That adapter resolves a code explicitly, then subscribes/reads the stable-ID entry. Unknown codes return no signal and issue no request until the registry is available. Registry changes rebind adapter subscriptions; removed projects retire their cached rows and pending work. Registering metadata never migrates or relabels an existing stable-ID tree. The backend discovery API/eligibility remains unchanged.

Age uses the browser monotonic clock. On reactivation, expired owner/local entries and every read-only entry remain hidden until authorized acquisition settles. Healthy warm owner/local entries display immediately. During an ordinary document-file event only, Documents View can keep the last authorized tree/viewer mounted while refreshing metadata; search accepts rows only in ready state. Project/access/network invalidation clears retained display. This preserves filename-tab deletion fallback and avoids remounting a deleted viewer before fallback selection.

The palette resets query/scope in a layout effect on open/project change, before the first interactive frame. Document status wrappers are omitted when ready matches exist, keeping group headers adjacent to their rows. Project-code registry updates never merge stable-ID entries or redirect their in-flight requests.

## Favorite write consistency

DocumentsLayout composes `useDocumentFavorites` as its favorite command owner. It serializes the existing full-state PUTs and keeps the latest pending intent separate from discovery snapshots. An older save response cannot replace a newer optimistic choice; only the latest intent reconciles or rolls back. Project/access changes and unmount retire the previous UI intent; admitted requests keep their captured project identity. Pure metadata projection remains in `documentFavorites`; discovery remains the sole inventory owner. This is preservation of the existing favorite outcome, not a second metadata cache or a new favorite API. Current shared GET responses retain existing favorite enrichment.

## UAT 2026-11-09: project discovery boundary

QuickSearchModal passes the existing authorized projects prop directly to useProjectSearch in both All and Projects; it must not prefilter this list by currentProjectCode or allProjects. Existing matcher, group ordering and selection offsets remain the owners. The All projects toggle controls ticket location only. Explicit @CODE still suppresses project groups. No new fetch, endpoint, project registry or visibility policy is added.

Cross-project document search remains deferred under the 2026-11-02 UAT scope recorded in the CR. The delivered document search reuses the selected project's discovery tree; the All projects toggle does not acquire other projects' document trees. Expanding document location requires a later scope refinement.

UAT preservation artifacts: quick-search/modal.spec.ts and quick-search/external-references.spec.ts retain their ticket-only no-match assertions with Tickets selected, independently of All’s accepted Documents status group.
