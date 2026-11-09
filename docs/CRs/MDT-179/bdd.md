# BDD: MDT-179 current UAT round

Canonical scenarios and preserved IDs are rendered in bdd.trace.md.

- Filename and existing title match case-insensitive literal AND terms; missing title uses filename. Body-only and path-only terms do not match.
- All projects never broadens documents. Explicit full ticket-key/@CODE queries suppress document rows; Documents explains its scope. No selected project makes no document request.
- Documents and other groups share the visible selection sequence. Click/Enter open the exact relative path and close; native Tab, roving scope tabs and scroll follow remain accepted.
- Document failure/unavailable state does not suppress ticket/project results. Retry recovers; failed/loading rows cannot activate.
- Relevant file/config/access events and reconnect refresh; project switching cannot display a late response from the previous project.

## Retained document tree

Given authorized discovery has loaded, reopening or switching away/back within the safe freshness window reuses it. Documents View and the palette share acquisition. Expiry/invalidation revalidates; events arriving mid-load cannot publish stale data. Read-only activation revalidates before redisplay; generation changes retire old snapshots. Retention eviction/disposal cannot revive old responses.

## UAT 2026-11-09

Given another visible project Smart Flyer (SMFL), when All is selected with All projects off, SMFL, smf and smart fl return that project. Projects and All preserve the query and show the same matching project. Toggling ticket location does not remove it; remote tickets appear only with the toggle on. Click and Enter open SMFL and close the palette. Explicit @CODE queries retain ticket-only routing.
