# UAT Refinement Brief

## Objective

MDT-248 r22, 2026-11-19: improve frequent-document navigation and single-pane density while preserving source ownership and stable user-wide pins. User authorized UAT plus implementation.

## Approved Changes

- Keep saved pins in configured order; supplement with up to two transient unpinned recent files, which yield before pins.
- Move the single-pane path to the same in-flow row as the exact-file timestamp; path activation copies it. Retain split identity, toolbar copy and unknown-date path visibility.
- Open a family primary document directly; separate disclosure reveals companions. Flatten singleton subtrees without changing canonical targets.
- Add Expand all/Collapse all icons beside search and muted recursive readable-file counts; search retains canonical ancestry.
- Update the existing Pencil file after the specs and production styleguide cases with sanitized ABC/JRP examples.

## Changed Requirement IDs

Refine BR-1.13/BR-1.15/BR-1.28; add BR-1.30. No requirement removal or strict lock requested.

## Affected Downstream Trace

Four r22 scenarios, OBL-reader-r22-navigation-density, TEST-reader-r22-navigation and TASK-28. All current stage documents and projections remain synchronized.

## Execution Slices

TASK-28: one sequential owner of existing navigation/tree/metadata components, small presentation/recent helpers, r22 browser regression, shared styles, surface specs and production cases. Direct GREEN targets are the four r22 scenarios and TEST-reader-r22-navigation. See tasks.md for exact mutations and preservation commands.

## Validation

Pre-implementation live visual check on the requested real ticket confirms Main, Reqs, BDD, Arch, UAT and Tasks in saved order. Saved user.toml and backend projection agree; fresh-browser missing-pins regression was not reproduced. Screenshot lives outside the repository. Native r21 technical evidence remains in drag-fix-result.md; its user visual acceptance is separate. R22 owning browser checks and all 18 focused legacy-navigation/copy-hover checks pass. The runtime candidate passed 3 r22 browser checks, 69 reader/subdocument preservation checks and 1591 frontend tests, with TypeScript/build/lint green. Live 420px inspection then exposed long-path min-content overflow; the path flex item is now explicitly shrinkable, with a long-filename browser regression. The final focused run passes all 3 r22 checks, including 420px geometry; all package builds and the frontend dependency gate also pass. Frontend 1591/0, changed TypeScript and production/styleguide build passed during implementation. The frozen final candidate is verified through the terminal MDT evidence plan; human acceptance remains pending. Initial aggregate failures identified stale r12 assertions and a source-transition allocation loop; both were corrected without weakening content, URL, scroll or rejection checks. Copy variants use explicit class strings so the CSS build retains hover/focus styles.

## Watchlist

Keep unrelated board/ideas/STYLING work untouched. No live server restart, configuration rewrite, real project sample data in fixtures, new URL/history authority or push. Keep current pending-load and last-good source behavior. Recents never consume persisted pin order.

### Verification retention

The frozen runtime result before the final long-path refinement is `.git/mdt/evidence/MDT-248/runs/20261119T155716.582820Z-203c6a63.json`; its original plan predates the final trace-ownership closure, so it is historical supporting evidence, not the current terminal proof. The final candidate is resealed after documentation/trace sync and checked again. No failed run is counted as acceptance. A known pre-existing skipped traversal test is explicitly excluded by name; no skips or retries are accepted in the reader gates.

Pencil: `designs/mdt-current-project-scopes.fig`, page `MDT-248 · Reader r22`, four artboards: single, navigator, split and narrow. All eight original visible design-page node counts are unchanged. Screenshot exports remain outside the repository. The live app was inspected with the saved five-pin list, direct family rows/counts, singleton ancestry and both path/toolbar copy hover states.

The last isolated browser run uses the normal ephemeral-port wrapper with a retained Playwright configuration that starts Vite directly after the styleguide build. This prevents a development styleguide watcher from reloading the page mid-gesture; backend policy, fixture isolation, assertions and zero-retry/zero-skip rules are unchanged. The retained configuration and immutable terminal proof live under .git/mdt/evidence/MDT-248/.

### Completion review R22-PV-1

The first independent r22 review found that reference hide/reveal unmounted navigation and discarded its locally owned recents. BR-1.30 requires viewer/owner lifetime. The correction lifts visits to each stable pane host, leaving navigation presentation-only, and adds a reference hide/owner/viewer regression. The exact regression was observed RED before the correction, then GREEN; all four owning browser checks now pass without retries. All prior runtime results remain supporting evidence. The corrected frozen candidate is governed by the new terminal plan `.git/mdt/evidence/MDT-248/plans/20261119-r22-terminal-v2.json` and its independent re-review, including the previously reported R22-PV-1. Human visual acceptance remains separate.

The first corrected-candidate aggregate run reported 68/69 preservation checks: the details-preference journey attempted to reopen a board card while the sibling viewer was present. Its focused diagnostic run passed. The journey now waits for the sibling's displayed ticket title before dismissal and asserts the board URL after Escape, in addition to the existing hidden-viewer and persisted-preference assertions. These stronger source/route barriers replace no assertion and add no delay, retry or skip. This test synchronization requires a fresh frozen terminal proof; the failed aggregate remains recorded as non-acceptance evidence.
