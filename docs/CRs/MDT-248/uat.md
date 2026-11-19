# UAT Refinement Brief

## Objective

MDT-248 r23: grouped pinned document families, visible file counts and confirmed single-pane source-path placement. User authorizes UAT plus implementation.

## Approved Changes


## UAT r23 — grouped pinned document families

`architecture*` selects the available Architecture family: its root file, dotted companions and readable files beneath the matching directory. `architecture*.md` selects the same family restricted to Markdown. Matching is ticket-relative and case-sensitive, with a dot or slash boundary; `architecture-notes.md` is excluded. Existing discovered rows and their order remain authoritative; no filesystem glob, additional discovery depth, path resolution or permission change is introduced.

A pin with several unclaimed files is one labelled tab with a chevron and a source-scoped menu. A single match is a direct tab; zero matches omit it. First configured pin wins overlapping file membership; members claimed by a group do not duplicate as individual/recent tabs. The selected member highlights its family. All documents always retains every file. Exact pins and HTML paths remain compatible.

Menus reuse the existing navigator, search, tree grouping, primary-file activation, bulk controls, canonical copying and directional opposite-pane actions. Family menus omit ticket Main and unrelated pins. Escape/outside dismissal returns focus to the invoking tab; owner changes or disappearing groups close stale menus. Folder/family counts are muted, trailing and count readable descendants, excluding folder nodes. Keyboard, narrow layouts, live tree changes, missing roots and duplicate labels retain source identity.

Single-pane Main and subdocuments place the full copyable source path beside the timestamp in the in-flow metadata row. Comparison keeps pinned paths in each toolbar. Verify the served build as well as source because the reported screenshots show pre-r22 anatomy.

## Changed Requirement IDs

Refine BR-1.27/BR-1.28 and Edge-9; add BR-1.31. BR-1.15 placement remains authoritative.

## Affected Downstream Trace

Four scenarios; TEST-reader-r23-navigation / TEST-reader-r23-contract; OBL-reader-r23-family-pins; TASK-29. Existing reader invariants and previous acceptance gates remain.

## Execution Slices

TASK-29: one owner of shared selector validation, canonical row projection, grouped shortcut/menu UI, help/production cases, browser+contract regressions and docs/Pencil sync. No general Settings redesign or backend discovery change.

## Validation

Original config rejection and contract failures were captured RED before runtime edits. All six owning journeys and 11 existing navigation checks passed together (17/17, no retries); the contract suite passed 25/25 and frontend suite 1591/0. A combined run caught focus restoration before the closing commit; it is corrected without weakening the deletion assertions. Main path placement was also confirmed on a fresh live page. verify settings persistence and actual group membership, matching boundaries, overlaps, current/recent identity, opposite delivery, counts and Main path copying. Run existing reader/r22 regressions and build/type/lint/trace gates; freeze candidate and request independent technical review. User visual acceptance remains separate.

### Backend activation — 2026-11-19

After explicit user authorization, restarted the existing smart-server backend on port 3001, preserving its manager mode and the frontend process. Health is OK. A deliberately rejected live PATCH with architecture* and ./architecture* produced only the normalized duplicate-pin validation error, proving family-selector admission without writing preferences. The saved pin list is unchanged. Successful family save/read persistence remains covered by the isolated full-stack suite; no valid replacement list was saved to the user's configuration during activation. Receipt: .git/mdt/evidence/MDT-248/activation/20261119-r23-backend.json. Refresh the frontend to load the built UI; human visual acceptance remains pending.

## Watchlist

Patterns never become fetch/URL paths. Empty/dotted/physical mixed families must retain canonical targets and existing order. Bare family selectors admit existing readable formats; *.md filters Markdown. No wildcard-only, recursive, bracket, question, traversal or URL patterns. Preserve foreign dirty work. Report stale served assets separately from runtime correctness. Images and Pencil stay local under existing ignore policy.

Pencil: local designs/mdt-current-project-scopes.fig, page MDT-248 · Reader r23, four samples. Nine original visible pages retain their node counts.

Final proof: `.git/mdt/evidence/MDT-248/plans/20261119-r23-terminal-v3.json` binds the final source, trace and exact verification commands. Original RED evidence is retained in before/20261119T173223.936159Z-13ee6fb7.json and before/20261119T173234.407257Z-0d7b33b9.json. A styleguide diagnostic initially used the wrong /styleguide.html URL; the test now uses the existing /src/styleguide.html entrypoint. No failed run is counted as acceptance.

The first terminal run passed all six then-current r23 journeys, 25 contract checks and all builds/types/lint, but one legacy ordering check observed an empty list before discovery finished (72/73 preservation). It now polls the exact original row order. Final edge coverage adds custom-label search for all members and a Main-only deletion/focus case. A new frozen terminal plan supersedes the earlier run; no failed aggregate counts as acceptance.

Independent review passed the r23 implementation with one LOW finding, R23-PV-1: after a family menu was dismissed, the All documents trigger retained its family subtotal. A dismissal regression reproduced 4 instead of the full 10. The correction separates the complete-source trigger count from the scoped menu count; the previous broad passing proof remains historical support and the final corrected candidate is resealed.
