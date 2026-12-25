# MDT-300 result

Checked on `89c35b38`, the code released as v0.35.0. `a5f44344` after it changes two Playwright specs only.

## Acceptance

| ID | Evidence |
| --- | --- |
| AC-1 | `ticket-file-safety.test.ts`, `ticket-publish-identity.test.ts` |
| AC-2 | `ticket-write-concurrency.test.ts`; CLI `write-safety.spec.ts` finishes an interrupted rename |
| AC-3 | `ticket-write-concurrency.test.ts` (separate processes), `TicketController.write-conflict.test.ts` |
| AC-4, AC-5 | CLI `frontmatter-diagnostics.spec.ts` |
| AC-6 | `createMarker.test.ts`, `create.parse-tokens.test.ts` |
| AC-7 | Jest ignores the `bun:test` suites; `bun run --cwd shared test:bun` runs them (39 pass) |
| AC-8 | Commit `1933a391` names the cause of each failure; the fixtures now match MDT-197 and MDT-277 |
| AC-9 | `check:boundaries` passes; remaining exceptions carry a reason |
| AC-10 | The real registry had 22 entries before and after every suite |
| AC-11 | `ProjectService.linkedWorktree.test.ts`, CLI `linked-worktree.spec.ts` |
| AC-12 | `constants.parallelStart.test.ts` |
| AC-13 | `ProjectScanner.maxDepth.test.ts`; `docs/CONFIG_GLOBAL_SPECIFICATION.md` describes the same depth |
| AC-14 | `plugins/bb/tests/coverage.test.ts`, `plugins/tests/core.test.ts` |
| AC-15 | MCP E2E passes and runs in CI; Playwright causes are in `efaf1afc` and `831f3a5e` |
| AC-16 | `openapi:check` and `openapi:validate` pass; `openapi-generate.test.ts` |
| AC-17 | `scripts/eslint-coverage.test.ts` |
| AC-18 | `projectGitignore.test.ts` |

## Also fixed

- Slugs and project codes that would place a ticket outside its tickets directory are refused.
- Settings are written to the checkout a project is loaded from.
- A worktree of a bare repository can host a project.
- `project init` ids match the folder name, so discovery accepts them.
- The backend and MCP Docker images build again.

## Checks

| Suite | Result |
| --- | --- |
| shared | 1601 Jest and 39 bun passed |
| server | 1139 passed, 8 skipped |
| CLI | 325 passed |
| MCP | 289 unit passed; 292 E2E passed, 11 skipped |
| frontend | 1619 passed |
| domain-contracts | 314 Jest and 97 bun passed |
| plugins, cloud, scripts | 113, 117 and 219 passed |
| Lint, types, boundaries, modules, knip, OpenAPI | pass |
| Playwright | 516 passed, 9 skipped, run in four parts (`--shard=1/4` to `4/4`) on `a5f44344` |

## Known and deferred

Fixed in v0.35.1, except the macOS watcher limit and the start-up gap.

- Re-running `project init` with a new code changes the project's code while existing tickets keep the old one.
- `project delete` reports removing the registry entry but leaves it.
- `ticket rename` ignores a slug without a dash.
- On macOS, a server with more than about 512 file watchers silently misses changes in some projects (measured: 512 of 1,200 watchers received events). A single Playwright run opens about 1,000 watchers, so `reader-family-pins.spec.ts` can fail there; run the suite in parts.
- A file change made while the server is still starting to watch a project can be missed until reload.
- Existing projects get the `.gitignore` patterns for leftover ticket files only when `project init` runs again.
- MCP output escapes quotes in code fences twice.
