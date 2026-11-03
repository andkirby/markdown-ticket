---
code: MDT-275
creationId: 54fbf386-2569-4bf9-b3cc-0ce8c0ee6aaa
status: Proposed
dateCreated: 2026-11-03T21:01:10.540Z
type: Feature Enhancement
priority: Medium
phaseEpic: MDT-228
relatedTickets: MDT-179,MDT-105,MDT-160,MDT-183
---

# Cache document discovery metadata with incremental refresh

## 1. Description

### Requirements Scope
`full` — document-discovery performance and cache correctness outcomes; architecture requires a retained-cache PoC before implementation approval.

### Problem
Document discovery rebuilds metadata on each API call. MDT-179's repository PoC returned 236 documents after reading 433 files (~4.54 MiB); current-backend GET median was 98.8 ms, p95 179.7 ms, and first observed 906.9 ms. Frontend retention is being delivered within MDT-179. Reducing repeated backend extraction is a separate optional outcome shared by Quick Search and Documents View.

### Scope
- Bounded runtime-local metadata/tree reuse for authorized current-project document discovery.
- Incremental metadata work for observed eligible file additions/changes/deletions, with complete reconciliation after uncertain watcher coverage.
- One freshness owner reused by discovery and favorite eligibility checks; document bodies and favorites keep their existing owners.
- Reliable failure provenance across configuration, traversal and extraction before publishing a fresh result.
- Optional conditional responses covering the complete representation, including favorites.

### Non-Goals
No cross-project document search, full-text index, parser/eligibility expansion, persistent or distributed cache, document delta protocol, watcher pinning, frontend polling loop, or global cache-library migration. This ticket does not block MDT-179.

## 2. Desired Outcome

- An unchanged healthy cache hit performs no metadata body rereads.
- One observed eligible file change rereads only affected metadata; deletion/rename removes the correct old identity.
- Unknown watcher coverage, configuration/root replacement, or restart cannot falsely validate stale data.
- Access is checked before cache hits/304; private metadata is not exposed through stale cache reuse.
- Incomplete/error discovery cannot replace a valid snapshot and appear fresh.
- Memory, dirty queues and in-flight work are bounded; clear/shutdown cannot resurrect old data.

## 3. Decisions and Dependencies

Status remains Proposed. Follow the Astra-reviewed caching draft in `docs/CRs/MDT-179/caching.md`, including its three required corrections. Run the retained-cache correctness/heap PoC before settling limits or approving backend architecture. Relate to MDT-105 without requiring its broader cache unification. Preserve MDT-160 freshness and MDT-183 lazy-watcher invariants. The shared frontend reader in MDT-179 is useful context, not a mandatory blocker for specification.

## 4. Acceptance Criteria

- [ ] Real-source PoC demonstrates warm-hit and single-file reread counts with exact uncached eligibility/title/kind parity.
- [ ] Coverage/readiness/gap and retained-timestamp recovery are explicit, including configured single HTML files and zero SSE subscribers.
- [ ] Config/read/readdir failures never produce a falsely complete snapshot or false 304.
- [ ] Access/config generations, stale-data handling and on-access verification policy are enforceable.
- [ ] Clear/build, event/build, eviction, shared-request abort, restart and shutdown races are covered.
- [ ] Favorite-only changes affect the final representation validator.
- [ ] Per-process limitations and measured memory/queue limits are documented.

## 5. Verification

Use focused service/API tests and a real-repository retained-cache PoC. Compare paths/kinds/title metadata with current uncached discovery. Measure cold, warm, one-file, burst and recovery behavior plus retained heap. No cache performance or implementation acceptance is claimed by the existing uncached PoC.

## 6. References

- MDT-179: current-project document search and frontend retention.
- `docs/CRs/MDT-179/caching.md`: decision draft and independent Astra review.
- `docs/CRs/MDT-179/poc.md`: measured uncached baseline and limitations.
- MDT-105: broader Proposed backend cache unification.
- MDT-160: document SSE/cache freshness.
- MDT-183: lazy watcher lifecycle.