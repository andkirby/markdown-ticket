# MDT-179 UAT — current-project document discovery

## Current round — 2026-11-03

User authorized ticket organization, UAT refinement and implementation with maintainability first. MDT-179 implements filename/default-title discovery and shared frontend retention. Proposed MDT-275 separates optional incremental backend caching; both are grouped under MDT-228. No backend cache, full-text search or cross-project documents are added.

## Accepted refinement

- Enable Documents in All/Documents using the existing eligible tree and access rules; filename fallback, literal case-insensitive AND matching and ten stable results. Paths disambiguate; ticket subdocuments and body/path-only matches stay excluded.
- All projects keeps its ticket/project semantics. Documents remains current-project labeled. Explicit ticket keys/@CODE suppress documents; Documents explains the boundary. No current project means no request and explanatory state. Edge-1/2 are resolved defaults under the authorized implementation round.
- Click/Enter route the exact relative document path and close. Existing highlights, native Tab/roving tabs, scroll following, footer and modal corners stay in place.
- One reader serves Quick Search, Documents View and the existing SmartLink index projection. Warm safe-context returns reuse acquisition; pending consumers coalesce. The legacy code-based index resolves known codes to stable IDs; acquisition and cache keys remain IDs. Retain five inactive projects/2 MiB serialized data; active oversized responses remain usable. No persistence or polling.
- Revalidate on document/project/access/network/focus events and after 60 seconds on access. Protected reactivation hides expired rows; read-only always needs authorized GET. File-only metadata refresh keeps the existing viewer mounted, preserving deletion fallback. Idle views have no guaranteed silent-event-loss detection without a trigger; remote revocation is not instantaneous.

## Canonical trace

BR-7.1–7.4 and C7–C9 from preparation are retained; BR-7.5/C10 add shared retention. Edge-1/2 are resolved and routed to tests. Added retained_document_tree, OBL-retained-document-tree, OBL-search-harness and TASK-8 while preserving all prior IDs. Requirements are locked. Latest strict validation passes requirements, BDD, architecture, tests and tasks with zero issues.

## Evidence and iteration

- Repository PoC: 236 documents/~60 KB; existing uncached GET median 98.8 ms/p95 179.7 ms; local matching p95 0.1 ms. See poc.md/raw samples. These are acquisition/matching measurements, not measured backend-cache gains.
- Initial immutable RED evidence: .git/mdt/evidence/MDT-179/before/20261103T210932.793877Z-2fcfb197.json (missing reader); 20261103T211047.915620Z-bad313ac.json (Documents integration). Architecture refinement RED: 20261103T211557.491472Z-d5fba769.json found the independent SmartLink GET. Original and revised sealed plans remain in thread scratch; final closure plan binds the current completed snapshot.
- UAT found and corrected duplicate discovery ownership, filename-tab fallback remounting, protected-reopen test synchronization and mismatched project ID/code identity, atomic palette-open reset and empty status spacing. Abandoned pending entries have focused RED→GREEN evidence in /tmp/mdt179-pending-red.log and the reader tests.
- Recorded pre-final runs: 52 browser acceptance/regression tests passed; 115 affected frontend unit tests passed. A held-first-save favorite race was reproduced and corrected with immutable RED→GREEN proof (.git/mdt/evidence/MDT-179/runs/20261103T214650.659036Z-f9bebf02.json). The first independent review then identified a HIGH cold-alias collision issue. The identity boundary was revised to stable-ID acquisition with explicit code-only legacy resolution, strengthened loader-reference/in-flight tests and removed-project retirement; 119 affected unit tests pass. The final deterministic proof and second independent review passed below; these earlier runs alone do not establish final completion.

## Final verification

All final verification commands exited 0 with no approved skips:

| Check | Result |
|---|---|
| Browser acceptance + scoped search, MDT-136, Documents and SmartLink regression | 53 passed |
| Affected frontend units (nine files) | 119 passed |
| Existing document API suite | 48 passed |
| Changed TypeScript + frontend build | Passed |
| Scoped ESLint, zero warnings | Passed |
| New/changed feature complexity gate | Passed; existing unrelated red-zone files were not expanded into this slice |
| Strict canonical requirements/BDD/architecture/tests/tasks validation | All five stages passed, zero issues |
| Independent completion review, round 2 | PASS; PV-1 stable-ID acquisition correction verified |

Local immutable proof: `.git/mdt/evidence/MDT-179/runs/20261103T220901.307374Z-69b3291b.json`, evidence digest `66cba491e739587c309fd7978754231917b70c727ac5545b46875e3f44df7d7e`. The final sealed plan and validated completion envelope are beside it in the local evidence store. Earlier proof/review rounds remain historical evidence; closure annotations and commits follow the accepted review snapshot.

The first review's HIGH alias collision finding was corrected by separating stable-ID acquisition from code-only legacy lookup. Regression tests assert the actual loader reference and distinct trees, including preloaded code-like IDs, in-flight isolation and project removal. No backend lookup-policy change or backend cache is included.

No user server was restarted; browser tests use the isolated ephemeral-port wrapper. Warm browser checks observed no extra discovery request for typing, palette reopen, safe project return or transition into Documents View. The recorded repository PoC remains an uncached acquisition baseline, not a backend-cache gain claim.

## History

2026-11-02: analysis-only same-ticket UAT preparation, discovery/access investigation, strict lock initially unavailable, then user-authorized real-repository PoC. The later caching review received Astra's CONFIRM WITH REQUIRED CHANGES design verdict; caching.md preserves the reviewed SHA, required corrections and alternatives. Those historical restrictions/recommendations were superseded by the user's 2026-11-03 implementation authorization for the smaller frontend delivery. Backend acceptance remains separate in MDT-275.

Repository artifact policy: canonical `.trace/MDT-179/` state and authored workflow notes are committed. The five rendered `*.trace.md` views and local `.tasks-status.yaml` are retained on disk and removed from legacy Git tracking, following docs/MDT_WORKING_STATE_FILES.md. Historical research proposals remain prose, not false completed-task checkboxes.
