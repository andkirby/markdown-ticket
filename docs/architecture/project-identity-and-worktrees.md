# Project Identity and Worktrees

## Scope

This document defines how Markdown Ticket identifies a project when the same Git repository can appear in multiple filesystem locations, including linked Git worktrees created by Codex or by `git worktree`.

It covers project discovery, global registry writes, document discovery, ticket routing, cache refresh, and watcher setup.

It does not define how to create or delete Git worktrees. Git remains the source of truth for worktree lifecycle.

Opt-in cloud coordination uses a separately issued cloud project UUID. It is
never inferred from checkout paths, branches, commits, or worktrees; see
[`cloud-sync/data-and-consistency.md`](cloud-sync/data-and-consistency.md).

## Core Decision

Project identity belongs to the canonical checkout. Linked Git worktrees must not become independent project registry entries and must not overwrite the canonical registry path.

Ticket operations may still route into active ticket worktrees.

`WorktreeService.extractTicketCode` owns branch identity for both Git worktree
discovery and live HEAD watching. A final branch segment may be a canonical
ticket key, optionally followed by a dash and descriptive slug; preceding
segments such as `feature/` are allowed. Matching uses the domain-contracts
key body and the exact project code followed by a dash. Invalid prefixes and
six-digit numbers cannot be truncated into another ticket.

HEAD watchers read the worktree root from the parent of the Git `gitdir` file's
target. They retain HEAD-path-to-ticket mappings for both startup worktrees and
new additions so removal does not depend on the worktree directory's name.
When multiple worktrees name the same ticket, discovery retains the first root.
HEAD identity is retained only for that selected root; an unselected duplicate
cannot announce a different root or close the active watcher on removal.
When metadata is temporarily absent, fallback discovery may find a selected
root; its own .git pointer must establish the associated HEAD. Ticket identity
alone does not establish which duplicate HEAD owns that root.

Documents view uses the canonical project path unless a future feature explicitly designs document previews from a selected worktree.

## Definitions

| Term | Meaning |
| --- | --- |
| Canonical checkout | The main project checkout represented by the global project registry. |
| Linked worktree | A Git worktree whose `.git` directory points under the canonical repo's `.git/worktrees/...`. |
| Project identity | Stable `project.id`, `project.code`, local `.mdt-config.toml`, and registry entry. |
| Ticket routing | Runtime choice of whether a ticket file is read from the canonical checkout or a matching worktree. |
| Document discovery | Tree discovery for configured `project.document.paths`. |

## Identity Rule

The global registry entry for a project must point to the canonical checkout, not a linked worktree.

The basename check in `docs/CONFIG_SPECIFICATION.md` is only a fast guard. It catches common worktree names like `markdown-ticket-MDT-123`, but it does not catch same-basename worktrees such as:

```text
/repos/markdown-ticket
/repos/.codex/worktrees/591e/markdown-ticket
```

Same-basename worktrees must be detected through Git metadata.

## Worktree Detection

Use Git's own repository metadata to detect linked worktrees:

```bash
git -C <path> rev-parse --path-format=absolute --git-dir
git -C <path> rev-parse --path-format=absolute --git-common-dir
```

Expected shape:

```text
canonical checkout:
  git-dir        /repo/.git
  git-common-dir /repo/.git

linked worktree:
  git-dir        /repo/.git/worktrees/<name>
  git-common-dir /repo/.git
```

A path is a linked worktree when `git-dir` and `git-common-dir` are different and `git-dir` is under the common repo's `worktrees` area.

`shared/utils/git-worktree.ts` (`inspectGitWorktree`) reads the same facts from
the metadata files without starting Git: the nearest `.git` file's `gitdir`
pointer and that directory's `commondir` file. A `.git` directory (clone),
a submodule and a `--separate-git-dir` checkout are not linked worktrees. A
pointer of the form `<common dir>/worktrees/<name>` still counts when the main
repository was removed. A project nested in a subdirectory of the worktree is
inside it too; its canonical counterpart is the same relative path in the main
checkout.

A linked worktree of a bare repository (`git init --bare repo.git`, then
`git worktree add`) has no main checkout. `inspectGitWorktree` marks it
`bareRepository` when the common dir still exists and its `config` sets
`core.bare = true`. `isRegistrationBlockingWorktree()` is the single test the
registry rules below use: it is true for a linked worktree of a repository
with a main checkout and for an orphaned worktree (repository gone), and false
for a worktree of an existing bare repository.

If Git metadata cannot be read, project discovery should degrade conservatively: keep existing path validation and avoid destructive registry rewrites.

## Resolution Flow

```mermaid
flowchart TD
  A["Caller asks for current project"] --> B["Detect nearest .mdt-config.toml"]
  B --> C{"Detected path is linked worktree?"}
  C -->|yes| D["Resolve canonical checkout from git-common-dir"]
  C -->|no| E["Use detected path"]
  D --> F["Find project by canonical path or id/code"]
  E --> F
  F --> G{"Project exists?"}
  G -->|yes| H["Return existing project"]
  G -->|no| I{"Path is linked worktree?"}
  I -->|yes| J["Return the worktree's own project; do not register it"]
  I -->|no| K["Register canonical project reference"]
```

The important invariant is that `resolveCurrentProject()` must not write `CONFIG_DIR/projects/{project.id}.toml` with a linked worktree path.

From a linked worktree, `resolveCurrentProject()` returns a project built from
the worktree's own `.mdt-config.toml`, at the worktree path, so commands work
with the worktree's files. Its context carries `linkedWorktree: true` and, when
Git names one, `canonicalProjectPath`. This holds whether the canonical project
is registered, unregistered, or has no config in the main checkout. Discovery
never returns a linked worktree, so the lookup needs no crawl.

Because the worktree has no registry entry, a lookup by its code reaches the
canonical project or nothing. Ticket commands therefore take their project
from `ProjectService.getTicketProject()` (the worktree itself, otherwise the
code lookup as before) and hand it to `TicketService.pinResolvedProject()`.
`getProjectByCodeOrIdFrom()` returns the current linked worktree's project for
its code or id only when no other project matches.

In the CLI this gives one rule for `ticket list`, `get`, `attr`, `rename`,
`deps`, `delete` and `create --project`: a shorthand key (`2`) acts on the
worktree's own files; a full key (`DEMO-002`) or `--project CODE` goes through
`getProjectByCodeOrIdFrom()`, so it reaches the registered canonical project
when there is one and the worktree otherwise. `delete` always acts on the
current project.

### Lookup source

`resolveCurrentProject()` reads the registry and configuration fresh on every
call and never uses the project cache. It crawls the discovery search paths only
when the registry and the scanner's path rules cannot decide the result:

| Situation | Search-path crawl |
| --- | --- |
| Detected path is registered | No |
| Detected path is unregistered and the scan cannot reach it | No; the project is registered with `outOfDiscoveryRange: true` |
| Detected path is unregistered and the scan can reach it | Yes; the duplicate-code and duplicate-id rules depend on scan order |
| No local config, and no reachable project contains the working directory | No; registered global-only projects are still matched |

`ProjectScanner` owns the path rules for both the crawl and the reachability
check: scan depth (`discovery.maxDepth`, see `discoveryScanDepth`), skipped and symlinked directories, config validity, the
id/directory-name match, and the linked-worktree rule. A new crawl rule must
also be applied to that check. The check reads configs without writing them:
a legacy config is migrated in memory only, because the crawl it replaces may
never have read that file.

`getProjectByCodeOrId()` follows the same rule (MDT-299 T1). A valid project
cache answers as before. Otherwise the first registered project whose id or
code matches is returned without a crawl, because registry entries precede
scanned projects in the merged list; duplicate-code precedence is therefore
unchanged. The search paths are crawled only when no registered project
matches, or when auto-discovery is off (then no crawl runs at all).

A lookup that skips the crawl does not fill the project cache. A
current-project resolution also clears a cache filled earlier, as the crawl's
refresh did; a code lookup skips the crawl only when no valid cache exists.
The next `getAllProjects()` call on the same service instance performs the
crawl.

## Registry Rules

Global registry files are keyed by project id:

```text
CONFIG_DIR/projects/{project.id}.toml
```

Because the filename is stable, auto-registration from a linked worktree can overwrite the canonical path. Registry write paths must therefore check linked-worktree status before writing.

Which worktrees the rule covers:

| Checkout | Registered, discovered, `project init` |
| --- | --- |
| Main checkout, clone, submodule | Yes |
| Linked worktree of a repository with a main checkout | No; the main checkout owns the identity |
| Orphaned linked worktree (its repository was moved or deleted) | No |
| Linked worktree of an existing bare repository (no main checkout) | Yes, like a main checkout |

Several worktrees of one bare repository share the project. The first one to
register holds the entry; another worktree with the same directory name does
not take it while that worktree's directory exists (see the next rule). A
worktree with another directory name does not match a committed `project.id`,
so discovery skips it as for any directory.

The check is applied in these places:

- current-project fallback registration in `ProjectService.resolveCurrentProject()`: returns the worktree project unregistered
- explicit project registration in `ProjectManager.createProject()`: rejected before any file is written, naming the canonical checkout
- registry-backed loading in `ProjectDiscoveryService.getRegisteredProjects()`: see below
- auto-discovery scanning in `ProjectScanner.scanDirectoryForConfigs()` and its reachability check `mayDiscover()`: a linked worktree is skipped; directories below it are still scanned and judged by their own checkout
- the registry write itself, `ProjectRegistry.registerProject()`: refuses a path inside a linked worktree, so a new caller cannot bypass the rule

A registry write also never replaces another project's entry. When
`projects/{id}.toml` records a different directory that still exists (or
cannot be read), `ProjectRegistry.registerProject()` refuses with
`REGISTRY_ENTRY_IN_USE`. Automatic registration in `resolveCurrentProject()`
checks first and returns the project unregistered, with
`registryEntryInUse: true` in its context; as for a linked worktree,
`getTicketProject()` and `getProjectByCodeOrIdFrom()` then use that project's
own files. An entry whose directory no longer exists may be replaced.

`project init` (`ProjectManager.createProject()`) writes the directory name in
lower case as `project.id` (`projectIdForDirectory()`), so discovery's
id/directory-name check accepts it: `My.Proj`, `my_proj` and `MyProj` get
`my.proj`, `my_proj` and `myproj`. Before anything is written it refuses a
directory name with other characters than letters, digits, `.`, `_` and `-`,
an id whose registry entry belongs to another project, and an id another
listed project already uses. Ids of existing projects are not changed.

Registry entries written with a linked worktree path before these checks are
never modified or deleted by loading:

| Entry state | Loading result |
| --- | --- |
| Another, non-worktree entry has the same `project.id` or `project.code` | The worktree entry is skipped |
| The canonical checkout holds the same project (same id and code) | The project is loaded from the canonical path; the file keeps the worktree path |
| Neither | The entry is loaded as it is |

The file is corrected the next time the canonical checkout registers itself,
for example by running a command there after the worktree is removed.

Writes go to the path loading uses, never to the path the entry records when
the two differ. `ProjectService.updateProject(id)`, `updateVisibleProject()`
(REST `PUT /api/projects/:code/update`), `ProjectManager` update, enable,
disable and delete, document settings and config selector writes all take the
loaded project's path. `ProjectConfigService.updateProject()` then writes the
local config there and leaves the registry file alone; called by id without a
loaded path, it refuses an entry that points at a linked worktree.

## Ticket Worktree Routing

Full-ticket and metadata list scans receive the already resolved `Project`,
including registry-backed fields for global-only projects. A local
`.mdt-config.toml` is not required to list tickets. Shared `ProjectService`
resolves scan settings once: local operational fields take precedence over
resolved project fields, with the built-in ticket path as the final fallback.
`getProjectConfig()` remains a local-config reader.

Both scan methods keep worktree routing enabled unless local
`worktree.enabled` is explicitly `false`. They merge worktree-only tickets even
when the canonical ticket directory is absent, prefer active worktree copies
over canonical copies with the same code, and preserve worktree metadata.
Metadata lists exclude ticket content. CLI, REST and MCP adapters pass the
resolved project rather than reducing it to a path.

Ticket routing remains worktree-aware.

When operating on a ticket key such as `MDT-176`, the service may detect branch-matched worktrees and route file operations to the matching worktree. This is separate from project identity.

Expected behavior:

- `GET /api/projects/:projectId/crs` can include tickets that exist only in active worktrees.
- `get_cr`, `update_cr_attrs`, and related MCP tools may read or write the ticket in a matching worktree.
- Ticket responses should preserve `inWorktree` and `worktreePath` metadata when applicable.
- The canonical project registry path remains unchanged.

This separation lets Codex work on a ticket in a linked worktree without making that worktree the project.

Detail reads (web; `TicketService.getTicket`, which backs CLI `ticket get`; and the read-only MCP tools `get_cr`, `suggest_cr_improvements` and `manage_cr_sections` list and get, through `CRService.getCRForRead`) and status-only updates can accept one inherited legacy copy when the identity inventory is complete. The existing route still picks the target. Both checkouts must track the same path without committed changes since a common base or staged changes; the non-target file must still match that base byte-for-byte. The target can have unstaged edits. Unresolved conflicts still fail closed. This rule does not change cloud identity or allocation, or allow other mutations to bypass the strict guard: `manage_cr_sections` edits still look the ticket up strictly.

## Document Discovery

Documents view resolves from the canonical project path.

Reason:

- documents are project-level reference material
- the document tree should not change just because a ticket worktree is active
- linked worktrees can contain partial, generated, or untracked files
- a worktree-specific document tree would need explicit UI state and conflict semantics

If a future feature needs document previews from a ticket worktree, it should add an explicit mode such as "show documents from active ticket worktree" rather than changing project identity.

## Watchers and Cache

Project discovery is cached and should not run Git worktree detection on every document request.

Run linked-worktree checks when project identity is built or refreshed:

- server startup project load
- `getAllProjects(true)` / bypass-cache refresh
- explicit project registration or update
- current-project auto-registration fallback
- auto-discovery scans

The explicit server runtime registers project metadata at startup; per-project file watchers start lazily on the first SSE subscription (the registry watcher is the exception). Registry watcher events currently broadcast project lifecycle SSE events. Any implementation that changes registry paths should also clear project cache and rebuild affected watchers, or document that restart is required.

Ticket worktree watchers are separate. They may be created from `.git/worktrees/*/HEAD` monitoring and should continue to watch active ticket worktrees.

## Implementation Ownership

Helper: `shared/utils/git-worktree.ts`

```ts
interface GitWorktreeInfo {
  path: string
  checkoutRoot: string
  gitDir: string
  gitCommonDir: string
  isLinkedWorktree: boolean
  canonicalProjectPath?: string
}
```

Consumers:

| Consumer | Responsibility |
| --- | --- |
| `ProjectService.resolveCurrentProject()` | Never auto-register a linked worktree path; return the worktree's own project. |
| `ProjectScanner` | Skip linked worktree directories during discovery. |
| `ProjectDiscoveryService` | Ignore or repair registry entries that point at linked worktrees. |
| `ProjectManager` | Reject or canonicalize explicit project creation for linked worktree paths. |
| `WorktreeService` | Continue ticket-specific worktree detection and routing. |

## Non-Goals

- No automatic Git worktree creation.
- No automatic deletion of stale worktree registry files without explicit migration behavior.
- No document tree switching to active worktree content by default.
- No per-request Git command execution for document tree requests.

## Test Requirements

Cover these cases:

1. Same-basename linked worktree does not overwrite `CONFIG_DIR/projects/{project.id}.toml`.
2. `resolveCurrentProject()` from a linked worktree returns the worktree's own project with the canonical project's identity, unregistered.
3. Auto-discovery skips linked worktrees even when `.mdt-config.toml` exists.
4. Explicit project creation with a linked worktree path is rejected or canonicalized.
5. Ticket list still includes branch-matched worktree-only tickets.
6. Document tree reads canonical project documents after ticket worktree detection runs.
7. `getAllProjects(true)` applies the same linked-worktree filtering as startup.

## Watcher operation lifetimes

HEAD ownership refers to the selected subscription entry, not only a ticket
key. Project/global lifetimes and per-HEAD discovery identities prevent pending
Git results or queued old callbacks from restoring detached subscriptions.
Removing a selected ticket invalidates its pending duplicate discoveries too.

Shutdown detaches only its own watcher entries and metadata before awaiting
close. A new generation can provision the same project or ticket during that
await; old cleanup cannot remove it. Exclusion state is released with ownership.

Git backlinks may be absolute or relative. Resolve a gitdir file target against
that metadata file's directory before deriving the worktree root; resolve the
worktree's own .git pointer against the worktree root. Both reads belong to the
watcher subscription adapter, while application ticket routing stays in
WorktreeService.

## Project configuration ownership

`shared/services/project/ProjectConfigService.ts` owns project-file mutations and
the named ordinary, discovery and selector read contracts. ProjectConfigLoader is
a compatibility delegate for discovery migration; the HTTP ProjectConfigStorageAdapter
delegates selector persistence to the same owner. The common app resolves a
validated id/code through its catalog and captures the canonical id/path together
for each asynchronous selector request and watcher effect. These operations do not
change canonical registry identity or ticket-worktree routing. Registry/local writes
keep their existing ordering and are not a multi-file transaction.
