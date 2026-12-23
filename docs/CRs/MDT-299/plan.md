# MDT-299 F-S1 plan: resolve the current project without a search-path crawl

```yaml
status: READY
target: ProjectService.resolveCurrentProject (shared/services/ProjectService.ts)
baseline: 87a73a89 (clean worktree)
mode: execute (controlled-refactor + mdt-refactor)
```

Scope and acceptance owner: [MDT-299 ticket](../MDT-299-post-mdt-298-review-findings.md), finding F-S1 and the F-S1 acceptance line.

## Problem

`resolveCurrentProject` calls `getAllProjects(true)`. That bypasses the project cache and runs `ProjectScanner.scanForDiscoveryConfigs` over every `discovery.searchPaths` entry, three directory levels deep. Every CLI command that resolves the current project pays for this. Profiles put the crawl at about 27–33% of `ticket list` time.

## What the crawl decides (read from current code)

`resolveCurrentProject` selects from `getAllProjects(true)`: the registry entries, then the scan results that are not already registered by raw path or id, then the first entry per id. A detected project is matched by real path; otherwise the cwd is matched against project paths, longest first.

The scan applies these rules (`ProjectScanner.scanDirectoryForConfigs`):

| Rule | Depends on other projects? |
| --- | --- |
| Depth: the search path itself plus two levels below (literal `3`; `discovery.maxDepth` is not read) | No |
| Skips entries starting with `.` and `node_modules` | No |
| Follows only real directories (`Dirent.isDirectory()`; symlinked directories below a search path are not entered); the search path itself may be a symlink | No |
| Stops below a directory whose valid config has an `id` that does not match the directory name | No |
| Skips a config with a mismatched `id` | No |
| Skips a config whose `code` was already found earlier in the scan, and does not descend below it | **Yes** — scan order |
| Drops a discovered entry whose `id` is registered or found earlier | **Yes** — scan order |

The two order-dependent rules cannot be decided for one path without scanning. This matters in practice: a linked worktree or clone with the canonical project's code is shadowed, so today it falls back to MDT-147 registration (`outOfDiscoveryRange: true`).

## Design

Resolution keeps its selection code and changes only where its project list comes from:

1. Read the registry and keep the first entry per id: the same prefix `getAllProjects(true)` starts with.
2. Use that prefix without scanning when no scanned entry can change the selection:
   - detected config: the prefix already contains the detected path (registry entries come first), or the scanner's path rules prove the scan cannot reach the path;
   - no detected config: no real-path ancestor of the cwd holds a config that the scan could reach.
3. Otherwise call `getAllProjects(true)` as today. This is the case of an unregistered project inside discovery range, where only the full scan can apply the duplicate-code rule.
4. With `autoDiscover = false`, call `getAllProjects(true)` as today; it does not scan in that case.

The path rules move into `ProjectScanner` (`mayDiscover`, `mayDiscoverContaining`) next to the crawl they mirror, sharing the depth constant and the directory filter with it. `ProjectDiscoveryService` exposes them through optional `IProjectDiscoveryService` methods. When an injected discovery service lacks them, the resolver assumes the scan may match and scans, as today. The real-path helper moves from `ProjectService` into a small project-path module used by both files.

Alternatives rejected: caching the scan across processes breaks fresh reads; reconstructing the discovered `Project` without scanning cannot apply the order-dependent rules; changing `getProjectByCodeOrId` or TicketService would change other callers (out of scope).

## Invariants (inherited and refactor-specific)

| ID | Invariant | Evidence |
| --- | --- | --- |
| INV-1 | Same `data` and `context` (including `outOfDiscoveryRange`) for registered, in-range unregistered, out-of-range, linked-worktree and not-found cases | `ProjectService.resolveCharacterization.test.ts` (28 cases), `ProjectService.resolve.test.ts` |
| INV-2 | MDT-147: out-of-range projects are registered, in-range ones are not; the same registry files are written | Characterization registry snapshots |
| INV-3 | Fresh reads: registry, local-config and global-config changes before a call are visible, even with a primed 30 s cache | Characterization "fresh reads" |
| INV-4 | `getAllProjects` unchanged for other callers | Existing project/discovery suites; characterization `getAllProjects` case |
| AC-1 | A command inside a registered project resolves without a crawl | `ProjectService.resolveNoCrawl.test.ts` (red before, green after) |
| AC-2 | Before/after medians of ≥10 warm runs of `ticket list` and `ticket get` | `result.md` |

Linked worktree: the [identity spec](../../architecture/project-identity-and-worktrees.md) says a linked worktree is never registered. Current code has no linked-worktree check; the characterization shows a worktree outside discovery range, or shadowed by its canonical checkout, is registered under the canonical id. This refactor preserves that behavior and reports it; fixing it is a behavior change.

## Baseline (before production edits)

- New characterization suite: 28/28 pass on unchanged code. New no-crawl suite: 5 fail (each records one `scanForDiscoveryConfigs` call), 1 pass (in-range fallback).
- `shared` Jest: 1,379 tests, 8 failed = the 5 new red no-crawl tests + 3 `test-lib/__tests__/integration.test.ts` (backend server discovery); 3 release-discovery suites fail to compile (known).
- `cli` `bun test` (after `bun run build:cli`): 281 pass, 0 fail. `mcp-server` Jest (after `bun run build:mcp`): 277 pass.
- Registry: 22 `.toml` files in `~/.config/markdown-ticket/projects/`.

## Mutation intent

- Modify: `shared/services/ProjectService.ts`, `shared/services/project/ProjectScanner.ts`, `shared/services/project/ProjectDiscoveryService.ts`, `shared/services/project/types.ts`, `docs/architecture/project-identity-and-worktrees.md`.
- Create: `shared/services/project/projectPath.ts`; the two test files above; this plan and `result.md`.
- Delete: none. Scratch only under `/tmp/mdt299/` and the ignored `shared/_dist-before/` (removed before finishing).

## Verification

`shared` Jest (full and project suites), `cli` `bun test`, `mcp-server` Jest, `bun run validate:ts`, ESLint on changed files, `bun run build:shared`, isolated manual CLI runs with a temp `CONFIG_DIR`, registry file-list comparison, and interleaved before/after timing.

Documentation impact: UPDATE_REQUIRED for the identity spec (resolution reads the registry first and scans only when needed). Stop if an invariant needs the crawl in a case the plan says it can skip.
