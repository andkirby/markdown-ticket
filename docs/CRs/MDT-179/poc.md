# Proof of Concept: Current-project document-search performance

**CR:** MDT-179

**Date:** 2026-11-02
**Scope:** real repository measurement; throwaway spike only. No product implementation, server restart, commit or ticket closure.

## Question

Can Quick Search reuse this repository's existing document discovery tree and match filenames/default titles in the browser without a new index or backend search endpoint?

## Hypothesis

One asynchronous current-project tree request followed by in-memory matching is practical for this checkout. Matching should stay well below a keystroke's frame budget; acquisition must be measured separately so a slow initial request does not block input.

Exploratory investigation budgets were p95 matching below 10ms and p95 acquisition below 250ms. These are PoC comparison thresholds, not user-approved requirements or a production SLA. Acquisition with the real metadata-config fetch did **not** consistently meet the 250ms target; client matching easily met its target.

## Experiment

**Spike:** `poc/repo-document-performance/`, already ignored by the repository's `**/poc/` rule.

| File | Purpose |
|------|---------|
| `poc/repo-document-performance/run.mjs` | Disposable real-source/HTTP/Chromium benchmark; actual checkout config and files. |
| `poc/repo-document-performance/README.md` | Run instructions only. |
| [poc-performance-results.json](poc-performance-results.json) | Durable raw samples, corpus/config fingerprints, environment and source hashes recorded after execution. |

Run from the repository root:

```bash
bun docs/CRs/MDT-179/poc/repo-document-performance/run.mjs
```

Bun 1.3.14, macOS 15.7.9, Apple M1 Pro; Chromium 156. Source commit at start: `f248dacc16c0bdde85382a9030d59bce3c2e5c12`. The checkout contains unrelated concurrent work. Actual `.mdt-config.toml` paths/exclusions and `maxDepth=5` were used; ticket directories stayed excluded. No repository documents/configuration were edited for fixtures.

Measurements:

1. Real TreeService on the current checkout, 40 sequential requests with the real existing localhost metadata-config fetch.
2. Same service, 40 requests with only that config response stubbed, separating its latency from tree construction. File discovery and extraction remain real.
3. One separate instrumented request counts file reads/bytes/stats; timed source requests are uninstrumented.
4. Real DocumentService with favorite-state read/reconciliation, and a disposable loopback Express document router/controller/service with the real visibility guard. Static one-project catalog and injected owner context isolate the route; this lane does not measure full authentication or registered-project discovery.
5. Forty read-only GETs to the existing backend's `/api/documents?projectId=MDT`, including its real catalog/config/favorite behavior. No credentials were read or supplied, and no server was restarted. The existing backend accepted these requests.
6. Chromium parses the real route response, flattens/prepares metadata and runs 10,000 searches across nine queries. Disposable matching uses case-insensitive AND terms over filename/title, bounded stable ranking and ten results. It does not implement production components.

“First observed” means the first request in this experiment, **not** a verified disk/OS-cache-cold request. OS caches were not flushed. Sequential phases and unrelated machine activity make small phase-to-phase differences noncausal. Percentiles use nearest rank; 40 requests are a local sample, not an availability/SLO study.

## Findings

### Corpus and I/O

| Measure | Result |
|---------|--------|
| Discovered documents | 236 unique files in 27 folders |
| File kinds | 232 Markdown, 4 HTML |
| Nonempty default titles | 223; 13 retain filename fallback |
| Serialized source tree | 59,400 bytes; hypothetical gzip 9,203 bytes |
| Existing backend response | 59,742 decoded bytes, including its favorite enrichment |
| Metadata reads per instrumented request | 433 files; 4,758,454 bytes (~4.54 MiB), plus configuration read |
| Files read but absent from returned set | 197 |

The current strategy extracts metadata while walking and only then applies configured document-path filtering. This means eligible-result count understates acquisition I/O. The actual and controlled source phases and isolated HTTP phase each retained one stable corpus fingerprint during the final run. An earlier 15-sample diagnostic had two HTTP snapshots, so the final run records changed paths explicitly; none changed in that lane.

The metadata-config endpoint returned HTTP 200 for all 40 actual-source requests. Its median was about 6.4ms, p95 30.1ms, maximum 93.3ms. No configuration values or credentials are included in the evidence.

### Acquisition results

All times in milliseconds; each row has 40 requests.

| Lane | Median | p95 | Maximum / first observed |
|------|-------:|----:|--------------------------|
| TreeService, real config fetch | 121.5 | 272.5 | 649.8 maximum and first observed |
| TreeService, controlled config fetch | 129.0 | 227.9 | 274.1 maximum; 111.2 first observed |
| DocumentService, controlled config fetch | 127.5 | 211.6 | 318.7 maximum |
| Isolated real document route, controlled config fetch | 113.9 | 158.4 | 201.2 maximum |
| Existing running backend, read-only GET | 98.8 | 179.7 | 906.9 maximum and first observed |

Use raw samples for exact first-request values; the larger first-request delays show why loading must be asynchronous. Controlled versus real-fetch phases are not paired experiments, so their medians cannot establish the exact cost of removing the config fetch. The existing backend was already running with uncontrolled process/cache state.

JSON parsing of the existing backend response had a 0.42ms median and 0.90ms p95 in the Bun client. Loopback response timings include transfer to the local client; they do not measure LAN/WAN latency or the complete browser application. Payload gzip sizes are computed estimates, not a claim that either endpoint enabled compression.

### Browser matching results

| Operation | Samples | Median | p95 | Maximum |
|-----------|--------:|-------:|----:|--------:|
| Flatten + lowercase preparation | 100 | below 0.1ms timer resolution | 0.3ms | 1.4ms |
| Filter + rank + top ten | 10,000 | below 0.1ms timer resolution | 0.1ms | 0.2ms |
| Plain top-ten DOM replacement + layout | 500 | 0.2ms | 0.2ms | 3.2ms |

Queries included `readme`, `architecture`, `config`, `document search`, `quick search`, `mdt`, `security`, `guide`, and a no-match token. Both filename/default-title matching and an empty result were exercised against the actual tree. The UI spike renders plain text rows only; these numbers do **not** include React, production SearchHighlight, palette rendering, input-to-paint latency or browser UAT.

### What worked

- Existing discovery supplied enough filename/title/kind/path metadata; no new extraction or index was needed to search the real eligible set.
- In-memory matching was far below the exploratory budget. Metadata preparation and payload parsing were small compared with acquisition.
- Repeated discovery remained fast enough to support asynchronous loading here, but it reread the metadata on every request. No per-keystroke or per-uncoalesced-event discovery is justified.
- The real running backend returned the same 236-file count throughout its 40 read-only requests.

### Limits

- The first observed live request approached one second; do not promise instant first results or a 250ms initial-load SLA.
- Results apply to this configured 236-document tree and current hardware, not arbitrary large projects, low-end devices, filesystem/network storage or cross-project search.
- Existing parser/discovery limits remain: first regex ATX H1, including fenced examples; ticket-subdocument exclusion; supported extensions and configured-path filtering. This PoC does not fix them.
- The initial synthetic measurements are superseded for this checkout's performance decision; they remain useful only as earlier characterization.

## Decision

**Answer: yes for the current repository's document-search approach, with asynchronous acquisition.** Reuse the current-project document tree and match filename/default title in memory. These measurements do not justify adding a search endpoint, persistent index or separate extractor for 236 documents.

The acquisition target was only partially met: actual-source p95 was 272.5ms and the first observed backend request was 906.9ms. Show loading without blocking typing, navigation or other entity results. Keep one project/access-scoped snapshot through query changes, single-flight/coalesce refresh requests, and reject stale responses. Refresh on the agreed open/event/reconnect lifecycle rather than scanning on every keystroke or each event in a burst.

A backend optimization that filters to configured document paths before metadata extraction could eliminate the 197 unnecessary reads observed here. That is an **unimplemented candidate**, not a measured speedup or an approved expansion of this UI round. Consider it only if a tighter first-result target or larger projects make acquisition a demonstrated problem.

## Impact on Architecture

| Aspect | Implication |
|--------|-------------|
| Source | Existing authorized selected-project document tree remains the recommendation. |
| Query execution | In-memory filename/default-title matching; no content search, cross-project fan-out or path-only matching. |
| Lifecycle | Separate acquisition from keystrokes; snapshot ownership, single-flight refresh, cancellation/stale-response rejection and isolated loading states are required. |
| Performance claims | Preserve first-request and tail latency in acceptance planning. Full production React/input-to-paint behavior still needs later E2E/UAT. |
| Open product choices | All projects/no-project and explicit-key/@CODE presentation remain the earlier proposed defaults; this PoC does not approve them. |

## Cleanup

- PoC code remains throwaway and Git-ignored; no production implementation was copied from it.
- Ephemeral HTTP listener and headless Chromium were closed. The user's backend was only read and remains running.
- Primary findings and raw performance evidence are outside the ignored spike directory for review. No dependencies were installed or source/config files changed for the experiment.

## Next Steps

Use these measurements when implementing the existing MDT-179 UAT plan. Resolve its remaining presentation choices, implement the bounded source/selection path, then measure real palette input-to-paint and complete browser acceptance. This PoC does not close the document-search slice.
