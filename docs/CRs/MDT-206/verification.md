# MDT-206 round 10 verification

Baseline: clean `main`, HEAD `2139c5530b073b0719bd92fe8eef541e877a0e62`.
Work and isolated verification ran in the same checkout. No commit, staging,
status transition, external messages or user-server restart was performed.

## Review outcome and implemented boundaries

- Partial SSE metadata was incorrectly considered complete; detail reconciliation
  applied only refs and mapped only existing tickets. Create-then-assign could
  lose membership, and unguarded list snapshots could overwrite newer state.
- Board/list reconciliation now uses the existing unified snapshot for every
  add/change/delete. Events invalidate reads before the debounce. Caller,
  selection and request generations prevent stale deduplication and stale
  commits, including A/B/A selection. Snapshot replacement handles clears and
  deletion, preserving canonical/projected capabilities and worktree metadata.
- The actual production board update callback now goes through the selected
  project manager. Pending writes protect optimistic state; final settlement
  refetches authoritative state. Same-project metadata refreshes preserve the
  current board; selection changes clear it. Arbitrary first-echo skipping is
  removed. The awaited update path preserves Board error handling.
- The reader has authored Markdown and metadata, with no generated child list.
  Child assignment leaves the epic file byte-for-byte unchanged. A separate
  browser test changes the epic's own body through real file events, verifies
  live reader refresh, rejects an older held detail, then verifies deletion
  cannot resurrect it. Reader identity/request guards were also reviewed for navigation; a separate cross-project reader-navigation browser case was not run.
- Unified API serialization forwards worktree location. Both shared normalizers
  preserve `kind`, `readOnly` and `stale`; the API test uses the real cloud read
  model to check local-wins suppression and projection capabilities at this seam.

## Exact checks and results

### Commit preparation recheck (2026-11-04)

At HEAD `988d3d6ed4f87dea81887829bb30acdb280718b2`, the combined Chromium
command below passed **43/43**, the focused frontend command passed **57/57**,
and the focused server command passed **9/9**. Trace validation passed all
stages. The changed-files TypeScript check exited 1: the server project reports
`server/tests/api/auth-shutdown.test.ts:24` supplies a `ReadSessionState`
without required `shareIds` and `tokenProjectRefs`. That unchanged test belongs
to a later commit than the original verification baseline. Frontend, shared,
domain and root TypeScript projects passed. The original successful TypeScript
and build results below describe the earlier baseline, not this recheck.

### Browser acceptance and regression

Final combined run: **43 passed, 0 failed (Chromium, 1.3 minutes)**.

```bash
bun run test:e2e -- tests/e2e/board/live-epic-updates.spec.ts tests/e2e/board/swimlane-board.spec.ts tests/e2e/board/drag-drop.spec.ts tests/e2e/sse/late-registration.spec.ts tests/e2e/sse/updates.spec.ts tests/e2e/ticket/external-references.spec.ts --project=chromium --workers=1
```

The six new tests use production lazy watcher registration, actual file writes,
real SSE and the mounted app. They cover creation reads pending/settled/coalesced,
assignment/reassignment/removal, promotion/demotion, child counts and progress,
simultaneous status/refs, independent browser observers, reload agreement,
burst events/deletion, delayed optimistic writes plus project metadata refresh,
and the separate reader detail boundary. No manual watcher initialization or
fabricated frontend events are used by the new suite.

### Focused frontend checks

**57 passed, 0 failed**, four files.

```bash
bun test --isolate frontend/src/components/TicketViewer/TicketViewer.test.tsx frontend/src/hooks/useSSEEvents.subdocument.test.ts frontend/src/components/routes/hooks/useTicketModalRoute.test.tsx frontend/src/components/SwimlaneBoard/helpers.test.ts
```

### API and model seams

**9 passed, 0 failed**, two server suites; **7 passed, 0 failed**, one shared suite.

```bash
bun run --cwd server jest tests/api/unified-tickets-level.test.ts tests/services/cloud-sync/SSEProjectionFanout.test.ts --runInBand
bun run --cwd shared jest tests/models/MDT-205/level-normalize.test.ts --runInBand
```

The API suite's worktree fields are injected at the shared-query/REST-adapter seam;
it does not provision a live Git worktree or contact a live cloud service.
Jest logged its open-handle warning; the commands exited successfully. The
shared Jest configuration also prints its configured forced-exit notice.

### TypeScript, builds, lint and trace

- `bun run validate:ts`: **18 files, 5 projects, 0 failed**.
- `bun run build:all`: **passed** (domain contracts, shared, server, MCP, cloud,
  frontend and styleguide). Nonfatal output includes Rollup annotation/chunk
  warnings and an unresolved-at-build-time `/logo_hash.webp` reference.
- The following targeted lint command passed with no diagnostics. E2E files are
  excluded by repository ESLint configuration and are covered by TypeScript and
  Playwright instead.

```bash
bunx eslint frontend/src/hooks/useTicketReconciliation.ts frontend/src/hooks/useProjectManager.ts frontend/src/hooks/useSSEEvents.ts frontend/src/hooks/useTicketOperations.ts frontend/src/services/dataLayer.ts frontend/src/components/TicketViewer/useTicketRealtime.ts frontend/src/components/TicketViewer/index.tsx frontend/src/components/routes/ProjectOverlays.tsx frontend/src/components/routes/ProjectRouteHandler.tsx domain-contracts/src/ticket/view.ts domain-contracts/src/ticket/entity.ts shared/models/Ticket.ts shared/tests/models/MDT-205/level-normalize.test.ts server/services/TicketService.ts server/tests/api/unified-tickets-level.test.ts
spec-trace validate MDT-206 --stage all --format json
spec-trace render all MDT-206
git diff --check
```

Trace requirements, BDD, architecture, tests and tasks validate without issues;
all projections were regenerated. No strict requirements lock was used.

From `frontend/`, `ts-metrics --red src` still exits 2 for existing repository
red files. Baseline snapshots from HEAD independently confirm dataLayer CC/CoC
**33/52 → 33/52**, and reader **234/431 → 218/372**. The project manager is
**21/48**, below the red threshold. New reconciliation and reader hooks are
below the red thresholds. This is scoped evidence, not a repository-wide metrics pass.

## Earlier failures and their disposition

Earlier results are retained rather than reclassified as acceptance passes:

- The first pre-fix create/assign test failed on lane placement while an older
  creation read was held (**1 failed; 2 not run** with max-failures=1).
- An initial broader run had **29 passed / 5 failed**. Three reader tests needed
  the existing collapsed details disclosure opened before badge/geometry checks.
  The remote request-dedup test needed explicit All projects search; local queries
  no longer issue that request. A delayed-read waiter timed out during a source
  hot reload and subsequently passed with frozen runtime source.
- A later run had **40 passed / 3 failed**: the observer expanded before its lanes
  loaded; a ticket-empty assertion was obscured by Documents in the All scope;
  and the remote dedup test still used local scope. The corrected affected run
  passed **11/11**, preserving the original stale-response/ref assertions.
- The stronger metadata-refresh test then exposed a real mutation-path gap.
  A combined run had **42 passed / 1 failed**. The board's independent PATCH path
  bypassed the new write barrier. After wiring the selected-manager callback,
  the exact failing case passed **1/1**. Initial attempts at this added fixture
  also exposed test setup issues (registry transport is not the UI refresh seam;
  the edit fixture's placeholder repository URL required a valid form value).

The Codex implementation thread retains the logs in its `mdt206/` thread-storage
directory. The final combined log and a source-digest manifest identify the verified state.

## Acceptance boundary

Ticket status is **Implemented**; round 10 has scoped implementation and test
evidence. User acceptance has not been recorded. The full repository suite, other browser
engines, live cloud service and full Git-worktree watcher journey were not run.
The canonical/projected/worktree metadata claims above are limited to their
stated API/model seams. The approved lane journey and reader regression boundary
are covered by the browser command above.

### Separate existing registry transport gap

The extra registry-change fixture exposed an existing boundary mismatch:
`PathWatcherService.handleRegistryEvent` emits `source: file_watcher`, while
`frontend/src/services/sseSchema.ts` accepts only main/worktree sources and has
no project-updated discriminator. A direct parser probe rejected both emitted
project-created/project-updated examples. This was not changed in this lane fix.
Backend late registration is covered and green; browser selection and UI-triggered
metadata refresh are covered separately. External registry notification delivery
to the browser project list remains an unresolved, separate gap. Probe output is
in `mdt206-registry-transport-probe.log` beside the other logs.
