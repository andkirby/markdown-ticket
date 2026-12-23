# MDT-299 F-S1 result: resolve the current project without a search-path crawl

```yaml
status: COMPLETE_WITH_DEVIATIONS
plan: plan.md
baseline: 87a73a89
```

`resolveCurrentProject` no longer crawls the discovery search paths when the
project is registered, when the scan cannot reach its path, or when no reachable
project contains the working directory. Results and registry writes are the same
as before in every characterized case. Each removed crawl saves about 20 ms per
command on the measured machine.

## Deviations

1. **An unregistered project inside discovery range still crawls.** The scan
   drops a project whose code or id was found earlier in the same scan. That
   depends on scan order, so path and depth alone cannot decide it. Skipping the
   crawl here would change `outOfDiscoveryRange` and auto-registration for
   shadowed clones and worktrees.
2. **The gain is below the expected "up to about 160 ms".** See Timing.
3. **"A linked worktree is never registered" is not true of the baseline.** No
   linked-worktree check exists in the code. An unregistered linked worktree that
   is out of range, or shadowed by its canonical checkout, is registered under
   the canonical id and replaces the canonical path. This refactor preserves that
   behavior. The identity spec now states that the check is not implemented.
   Committing in a linked worktree is enough to trigger it: the
   `block-mdt-incomplete-tasks` pre-commit hook runs the installed
   `mdt-cli project current` when Markdown files are staged. The commit of this
   work changed the real `markdown-ticket.toml` path that way. Committing with
   `CONFIG_DIR` set to a temporary directory avoids it.

## Acceptance

| ID | Result | Evidence |
| --- | --- | --- |
| INV-1 same data and context | Pass | 28 characterization cases pass before and after; `ProjectService.resolve.test.ts` passes; isolated CLI runs in 6 locations give the same output with both builds, apart from ticket timestamps |
| INV-2 MDT-147 registration | Pass | Registry snapshots in the characterization suite; same registry files in the isolated CLI runs |
| INV-3 fresh reads | Pass | Characterization "fresh reads" cases |
| INV-4 `getAllProjects` unchanged | Pass, with the cache effect below | Existing project and discovery suites; characterization `getAllProjects` case |
| AC-1 no crawl in a registered project | Pass | `ProjectService.resolveNoCrawl.test.ts`: 5 failed and 1 passed before, 6 passed after |
| AC-2 before/after medians | Recorded | Timing |

## Crawls per command

Run in a registered, in-range project:

| Command | Before | After |
| --- | --- | --- |
| `project current` | 1 | 0 |
| `ticket list` | 2 | 1 |
| `ticket get 1` | 2 | 1 |
| `ticket list --json` | 2 | 2 |
| `ticket get SUML-001` | 2 | 2 |
| `ticket get SUML-001 --json` | 2 | 2 |

The remaining crawls start in `TicketService`, which has its own
`ProjectService` instance, and in the CLI's `getProjectByCodeOrId` lookup. A full
ticket key does not call `resolveCurrentProject`. Removing these crawls is
outside this track.

## Timing

Median of 25 warm runs per build, alternating the two builds, read-only against
the real configuration. Load average was about 20, from other work on the machine.

| Command | Before (ms) | After (ms) | Change (ms) |
| --- | --- | --- | --- |
| `project current` | 84.7 | 65.7 | −19.0 |
| `ticket list` | 194.4 | 174.2 | −20.1 |
| `ticket get 1` | 210.9 | 189.9 | −21.0 |
| `ticket list --json` | 188.5 | 194.0 | +5.5 |
| `ticket get SUML-001` | 208.2 | 213.4 | +5.2 |

The last two commands lose no crawl, so their +5 ms indicates the noise level
of this measurement; a small real cost was not ruled out. Called in-process, the
resolver went from about 40.6 ms to 2 ms.

## Checks

| Check | Baseline | After |
| --- | --- | --- |
| `shared` Jest, `services/project` | — | 206 passed, 16 suites |
| `shared` Jest, full | 8 failed of 1,379 (5 intended red tests, 3 in `test-lib` integration) | 3 failed of 1,394 (the same `test-lib` tests) |
| `shared` release-discovery suites | 3 fail to compile | Same |
| `cli` `bun test` | 281 passed | 281 passed |
| `mcp-server` Jest | 277 passed | 277 passed |
| `server` Jest, full | Not run; known failures from the brief | 6 failed, 1,106 passed, 8 skipped of 1,120 |
| ESLint on changed code, `validate:ts`, `build:shared` | — | Pass |

Four of the six server failures are the known DevLogBatch and Phase23 tests. The
fifth, `toml-standardization`, matched a scratch build folder of this work and
passes now that the folder is removed. The sixth, a time limit in
`ticket-namespace`, fails intermittently while other suites run (512 ms against a
100 ms limit) and passed in two runs on its own (41 and 43 ms).

Not run: `test:e2e`, `check:boundaries`.

## Side effects of skipping the crawl

- A lookup without a crawl does not fill the project cache. The next
  `getAllProjects()` on the same instance crawls. In the MCP server, startup
  detection therefore moves its crawl to the first call that lists projects.
- A crawl reads every config it finds and can migrate legacy ones. Commands that
  skip the crawl no longer migrate configs of unrelated projects. No legacy
  config was found in the real search paths.

## Drift found, not changed

- `discovery.maxDepth` is not read; the scan depth is always the search path plus
  two levels.
- `docs/CONFIG_GLOBAL_SPECIFICATION.md` line 61 describes discovery as one level deep.

## Documentation

`docs/architecture/project-identity-and-worktrees.md` now has a "Lookup source"
section and the implementation status of the linked-worktree checks.
