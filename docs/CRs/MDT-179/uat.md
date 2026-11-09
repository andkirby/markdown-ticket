# UAT Refinement Brief

## Objective

2026-11-09: searching SMFL from MDT or another current project must show Smart Flyer in All without changing tabs or enabling All projects. User authorized UAT and implementation. Original implementation: BB thread thr_2wmf75r7un. Prior document-discovery acceptance is recorded in CR Section 8 and Git history.

## Approved Changes

All and Projects match the same authorized visible project list by code prefix and partial name. All projects controls ticket location only. Preserve explicit @CODE routing and existing ticket/document boundaries.

## Changed Requirement IDs

BR-3.1 and BR-3.2 refined in place; Edge-1 reconciles the ticket-only toggle; no requirement removed. C4/C5/C7 remain preservation constraints.

## Affected Downstream Trace

all_visible_projects_discoverable; OBL-visible-project-discovery; TEST-visible-project-discovery; TASK-9. Existing modal/keyboard artifacts and ART-search-uat-test own delivery and proof.

## Execution Slices

TASK-9 removes the current-project prefilter in QuickSearchModal and clarifies the toggle tooltip. Direct files: QuickSearchModal.tsx, its keyboard harness, quick-search/uat.spec.ts and existing surface docs. GREEN targets: all_visible_projects_discoverable and TEST-visible-project-discovery. One slice suffices because matching and navigation already exist.

## Validation

Requirements were relocked; all five strict stages passed with zero issues. Source was frozen during browser acceptance.

- Focused modal regression: 1 failing test before the source edit; 10/10 passed afterward. The fixture explicitly starts in MDT and finds SMFL.
- Focused browser regression: 1 failed before the source edit; 1 passed afterward, exercising SMFL/code prefix/name, All/Projects parity, ticket opt-in and click/Enter navigation.
- Full browser command: `bun run test:e2e -- tests/e2e/scoped-search.spec.ts tests/e2e/quick-search` — 62 passed, zero failed. Two legacy ticket-only empty-state assertions were preserved with Tickets explicitly selected. Their preservation pre-check failed 2/2 before that adjustment and passed 2/2 afterward.
- Affected units: `bun test --isolate frontend/src/components/QuickSearch frontend/src/hooks/__tests__/useProjectSearch.test.ts frontend/src/hooks/useQuickSearch.test.ts` — 89 passed, zero failed.
- `bun run validate:ts`, `bun run build`, scoped frontend ESLint with zero warnings, contracted semantic classes and `git diff --check` passed. E2E files are intentionally ignored by the repo ESLint configuration; their static check is TypeScript, and their runtime check is Playwright.
- Browser evidence: `.git/mdt/evidence/MDT-179/runs/20261109T082214.535429Z-0801cd89.json`, browser command exit 0 / 62 passed. That aggregate run is marked blocked because its later lint invocation included ignored E2E files with zero warnings required. Corrected frontend lint passed separately; this is not a failed browser run.
- Original implementation evidence: `.git/mdt/evidence/MDT-179/runs/20261109T081806.148195Z-ee9914db.json` preserves product RED→GREEN and the initial 60/62 broad result. Follow-up evidence retains the two ticket-empty assertion failures and their scope correction. These are sequential evidence rounds, not a single cumulative implementation audit.
- Final static snapshot proof and read-only completion review are stored under `.git/mdt/evidence/MDT-179/` as `smfl-20261109-final-run.json` and `smfl-20261109-review.json`. The review result is recorded in that local artifact; prior immutable runs retain their original verdicts.
- Independent completion review passed with no blocking issues. Subsequent documentation closure corrected stale hidden-Documents text and recorded the existing reason for current-project document scope; product and test source stayed unchanged.

## Watchlist

Use only the supplied visible-project list; no broader project fetch. Preserve @CODE suppression, remote ticket opt-in, current-project documents and selection offsets. Freeze source while browser acceptance runs. No user server restart or deployment requested. The user subsequently authorized committing this work and any needed durable documentation updates.
