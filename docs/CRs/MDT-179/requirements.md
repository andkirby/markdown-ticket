# Requirements: MDT-179 current UAT round

2026-11-03: user authorized ticket organization, UAT refinement and implementation, prioritizing maintainable architecture. Existing requirement IDs/history are preserved in canonical spec-trace and requirements.trace.md.

## Document discovery

BR-7.1–7.4: search eligible current-project filenames and existing default-title/H1 metadata with filename fallback; no body/path-only search. Reuse existing discovery/access/kind and exclusions, including ticket subdocuments. Refresh stale discovery, isolate document failures and do not select loading/error rows. BR-2.5: exact same click/Enter destination in Documents View.

## Retained discovery

BR-7.5: Quick Search and Documents View share discovery. Loaded trees survive palette closure/project switching and safe warm returns avoid full load. Concurrent refreshes coalesce.

C10: retain at most five inactive project snapshots and 2 MiB serialized data; no persistence/polling/backend caching. Revalidate after 60 seconds on access and on relevant events/focus. Access generation changes retire old snapshots/requests. Read-only activation requires authorized GET before redisplay. See architecture.md for the accepted detection window and active oversized-entry policy.

## Location policy

Edge-1 resolved: All projects preserves ticket/project behavior and documents remain visibly current-project only. No project means no request plus an explanatory Documents state.

Edge-2 resolved: explicit full ticket keys/@CODE preserve ticket routing and suppress documents. Documents explains current-project filename/title search. No implicit retargeting.

C1–C9 preserve constrained modal, responsive readability, focus/keyboard, visibility policy, existing ticket/project behavior, metadata-only matching and existing discovery/viewer boundaries. All canonical stages must pass strict validation against the updated locked baseline. Backend incremental caching is Proposed MDT-275 under MDT-228; ticket body full-text remains MDT-211.
