# TOML Configuration Specification for Markdown Ticket Board

## Overview

This specification defines the TOML configuration format for project management, covering project discovery, configuration storage, and document discovery settings.

## Configuration Architecture

### Dual-Configuration System

The system uses a dual-configuration approach:

1. **Global Registry** (`~/.config/markdown-ticket/projects/{project-dir}.toml`):
   - Minimal discovery data
   - Enables multi-project support
   - Created/updated via UI

2. **Local Configuration** (`{project}/.mdt-config.toml`):
   - Operational details: name, code, CR path, repository
   - `document_paths` array for document discovery
   - `exclude_folders` for filtering
   - Counter tracking in `.mdt-next` file

### Configuration Files

| File | Purpose | Scope |
|------|---------|-------|
| `~/.config/markdown-ticket/projects/{project-dir}.toml` | Project Registry | Global |
| `{project}/.mdt-config.toml` | Project Configuration | Local |
| `{project}/.mdt-next` | Counter File | Local |
| `CONFIG_DIR/projects/{localProjectId}/cloud-sync.toml` | Device-local cloud connection | Local runtime |
| `CONFIG_DIR/cloud-sync/credentials/{credentialRef}.toml` | Machine Access credential | Local runtime secret |

## Schema Definition

### Global Project Registry Configuration

**File**: `~/.config/markdown-ticket/projects/{project-dir}.toml`

#### Standard Configuration (Minimal)

```toml
[project]
path = "/path/to/project"
active = true                       # optional, default true
```

#### Extended Configuration (Fallback)
If `.mdt-config.toml` hasn't been created, the global registry file may contain the complete project configuration using the schema from [Local Project Configuration](#local-project-configuration).

**Schema - Minimal Configuration**:

| Field | Type | Required | Description |
|-------|------|---------|-------|
| `path` | string | Required | Absolute path to project directory |
| `active` | boolean | Optional | Whether project is visible (default: true) |

### Configuration File Relationships

The system supports three valid file relationship states:

1. **Standard**: Global minimal + Local complete
   *This minimal configuration implies `.mdt-config.toml` contains the rest of project configuration.*

2. **Fallback**: Global complete + No local file
   *If `.mdt-config.toml` hasn't been created then the global registry file shall have complete project configuration.*

3. **Auto-Discovery**: No global file + Local complete
   *Global registry file may not be created if project path with `.mdt-config.toml` is within auto-discovery range.*

### Local Project Configuration

**File**: `.mdt-config.toml`

**Schema - [project] section**:

| Field | Type | Required | Default | Description                                                                               |
|-------|------|----------|---------|-------------------------------------------------------------------------------------------|
| `name` | string | Required | - | Display name for the project                                                              |
| `code` | string | Required | - | Unique project identifier (2-5 uppercase letters and digits, regex: ([A-Z][A-Z0-9]{1,4})) |
| `id` | string | **Required** | - | **Must match directory name exactly**                                                     |
| `ticketsPath` | string | Optional | "docs/CRs" | Relative path to tickets directory                                                        |
| `description` | string | Optional | - | Project description                                                                       |
| `repository` | string | Optional | - | Repository URL                                                                            |
| `active` | boolean | Optional | true | Whether project is visible                                                                |

**Schema - [project.document] section**:

| Field | Type | Required | Default | Range | Description |
|-------|------|----------|---------|-------|-------------|
| `paths` | array | Optional | [] | - | Paths to documentation (files, dirs, globs) |
| `excludeFolders` | array | Optional | [`{ticketsPath}`, `node_modules`, `.git`] | - | Folder names to exclude from discovery. `ticketsPath` is always auto-added if not present. |
| `maxDepth` | number | Optional | 5 | 1-10 | Maximum directory depth for scanning |

### Cloud Sync Runtime Files

Cloud connection and credential state does not belong in `.mdt-config.toml` or
the global project registry. Each installation stores its connection in:

```text
CONFIG_DIR/projects/{localProjectId}/cloud-sync.toml
```

The following table documents the implemented version 1 schema. MDT-226's
target version 2 schema removes `pollIntervalSeconds` through an atomic
migration when the push runtime ships; version 2 must not be written before
that runtime is available.

| Field | Type | Required | Default | Range | Description |
|-------|------|----------|---------|-------|-------------|
| `version` | integer | Required | `1` | `1` | Current implemented connection schema version. |
| `state` | string | Required | - | `enabled`, `disabled` | Enabled selects cloud coordination; disabled remains fail-closed. Only an absent connection is local-only. |
| `cloudProjectId` | string | Required | - | UUID | Cloud project UUID issued by the coordination service. |
| `serviceOrigin` | string | Required | - | absolute HTTPS origin | Coordination origin from the effective trusted service profile. |
| `pollIntervalSeconds` | integer | Optional | 15 | 5–300 | Legacy version 1 teammate projection polling interval; removal is owned by MDT-226. |

Machine credentials live at
`CONFIG_DIR/cloud-sync/credentials/{credentialRef}.toml`. Credential files use
atomic writes and owner-only permissions. Human Access tokens remain managed by
`cloudflared` and are not persisted by MDT.

No cloud enablement, cloud project UUID, service origin, Access token,
service-token credential, JWT, team domain, or audience is permitted in
`.mdt-config.toml` or the global registry entry
`CONFIG_DIR/projects/{localProjectId}.toml`. Legacy
`[project.cloudSync]` is explicit migration input only.


## Key Constraints

### Project Clone Prevention with Git Worktrees

For the durable architecture rule, see [Project Identity and Worktrees](architecture/project-identity-and-worktrees.md).

**Rule**: `config.project.id` must equal the directory basename

**Implementation**:

```bash
# Main repository - ACCEPTED
/path/to/SuperDRuper/.mdt-config.toml
  → id = "SuperDRuper" = basename("SuperDRuper") ✅

# Git worktree - IGNORED (prevents duplication)
/path/to/SuperDRuper-new-worktree/.mdt-config.toml
  → id = "SuperDRuper" ≠ basename("SuperDRuper-new-worktree") ❌
```

The basename rule is a fast guard only. A linked worktree with the same
basename (for example `.codex/worktrees/591e/SuperDRuper`) is detected from Git
metadata: discovery skips it and it is never registered.

**Note on Validation Location**:
The validation that `id` must match the directory basename is implemented as **business logic in the service layer**, not in the domain contract schema. This architectural decision is made because:
- It requires external information (the directory path from the filesystem)
- It's a cross-field check between configuration data and system state
- It represents a business rule specific to this application, not a data format constraint

The domain contracts validate the FORMAT of the `id` field (must be a non-empty string), while the service layer enforces the MATCHING rule with the directory name.

### Project Code Format
- Must be 2-5 characters: first character uppercase letter, rest uppercase letters or digits
- Must be unique across all projects
- Regex: `/^[A-Z][A-Z0-9]{1,4}$/`

## Document Discovery Configuration

The document viewer integrates with project configuration to provide markdown and HTML file browsing.

### Discovery Behavior

1. **Exclusion First**: Any path containing folder name in `excludeFolders` is excluded
2. **Auto-Exclusion**: `ticketsPath` is automatically added to `excludeFolders` to prevent CR ticket files from appearing in documents view
3. **Root `index.html` Exclusion** (MDT-221): a project-root `index.html` is excluded even when `./` is in `paths`, so a Vite app shell sitting at the project root is not previewable inside the app. Non-root `index.html` files (e.g. `docs/site/index.html`) are discovered normally. Note: since MDT's own frontend moved to `frontend/` (2026-08), its app shell lives at `frontend/index.html` and is therefore discovered normally; extend the `PathSelectionStrategy` rule if in-app shell preview should be excluded again.
4. **Scanning**: System scans `paths` for `.md`, `.html`, and `.htm` files up to `maxDepth` levels (default 5)
5. **Path Types**:
   - **Files**: Direct path to specific markdown/HTML (depth doesn't apply)
   - **Directories**: Recursively scanned for `.md`/`.html`/`.htm` files
   - **Globs**: Supports `*.md`, `*.html` patterns

### Supported Document Kinds (MDT-221)

| Extension | Server-derived `kind` | Viewer |
|---|---|---|
| `.md` | `markdown` | `MarkdownViewer` (existing markdown pipeline) |
| `.html`, `.htm` | `html` | `HtmlSandboxViewer` (sandboxed iframe; read-only; executable but isolated) |
| other | _(absent)_ | Unsupported placeholder (no preview) |

Asset files referenced by HTML (`.css`, `.js`, `.png`, etc.) are **servable** via the raw-preview route but do **not** appear in the document tree. See `server/docs/ARCHITECTURE.md` → "HTML Document Preview" for the security boundary (preview-token credential, pinned CSP, `X-Frame-Options: SAMEORIGIN` override, `connect-src 'none'`).

> **Per-project HTML preview CSP configuration (MDT-221):** the CSP is strict
> by default (`default-src 'none'`, no external origins, no `unsafe-eval`). A
> project opts in to relaxations for its working HTML via
> `[project.document.preview]`:
>
> ```toml
> [project.document.preview]
> allowedExternalDomains = ["cdn.tailwindcss.com", "cdn.jsdelivr.net"]
> allowUnsafeEval = true   # required for Alpine.js, Tailwind CDN JIT
> ```
>
> `allowedExternalDomains` (array of hostnames, default empty) adds those
> origins to `script-src`/`style-src`/`font-src`. `allowUnsafeEval` (boolean,
> default false) adds `'unsafe-eval'` to `script-src`. Non-negotiable directives
> (`connect-src 'none'`, `img-src 'self' data:`, `default-src 'none'`, no
> `allow-same-origin`) hold in every configuration. See
> `docs/CRs/MDT-221/security-tradeoffs.md` for the full rationale.

### Default Exclude Folders

```toml
excludeFolders = [
    "node_modules",    # Dependencies
    ".git",           # Git files
    ".venv",          # Python virtual environments
    "venv",           # Alternative Python venv
    ".idea",          # JetBrains IDE
    ".vscode",        # VS Code
    "test-results",   # Test outputs
    "dist",           # Build artifacts
    "coverage"        # Coverage reports
]
```

## Configuration Examples for `.mdt-config.toml`

### Minimal Configuration

```toml
[project]
name = "Simple Project"
code = "SP"
id = "simple-project"
ticketsPath = "docs/tickets"
```

### Complete Configuration

```toml
[project]
name = "My Web Application"
code = "WEB"
id = "my-web-app"
ticketsPath = "docs/tickets"
description = "Full-stack web application with React and Node.js"
repository = "https://github.com/user/my-web-app"
active = true

[project.document]
paths = [
    "README.md",
    "docs",
    "src",
    "architecture",
    "deployment/*.md"
]
excludeFolders = [
    "node_modules",
    ".git",
    "build",
    "dist",
    "coverage",
    ".env"
]
maxDepth = 4

```

## Validation Rules

### Project Validation
- Project `code` must be unique across all projects
- Project `ticketsPath` directory must exist and be readable (or be created)
- `active` must be boolean
- `id` must match directory basename exactly

### Documentation Validation
- `project.document.paths` entries must be valid relative paths from project root
- `project.document.paths` must not contain parent directory references (`..`)
- `project.document.paths` must not be absolute paths (must start with `./` or folder/file name)
- `project.document.excludeFolders` entries must be folder names (not full paths)
- `project.document.excludeFolders` entries must not contain path separators (`/` or `\`)
- `project.document.maxDepth` must be a positive integer (1-10)
- Glob patterns in `project.document.paths` must be valid
- Referenced files/directories in `project.document.paths` should exist

### Security Validation
The system implements path traversal protection at multiple levels:
- **Contract layer**: Validates that paths don't contain `..` or absolute paths
- **Service layer**: Resolves paths and ensures they stay within project boundaries
- **Symlink protection**: Checks that symlinks don't point outside the project root

**Forbidden path patterns**:

```text
❌ "../../../etc/passwd"      - Parent directory traversal
❌ "/etc/passwd"             - Absolute path
❌ "../docs/secret.md"       - Combined traversal
❌ "folder/../../etc"        - Mid-path traversal
✓ "docs"                   - Valid relative path
✓ "./docs"                 - Explicit relative path
✓ "*.md"                   - Valid glob pattern
```

**Implementation example**:

```typescript
// Contract validation
paths: z.array(z.string())
  .refine(p => !p.includes('..'), "Parent references not allowed")
  .refine(p => !p.startsWith('/'), "Absolute paths not allowed")

// Service validation (runtime security)
const resolved = resolve(projectRoot, path);
if (!resolved.startsWith(resolve(projectRoot))) {
  throw new Error("Path traversal detected");
}
```

### Registry Validation
- Registry `path` must exist and be accessible
- Registry files must be valid TOML
- `dateRegistered` must be in YYYY-MM-DD format

## System Integration

### Configuration Loading Priority
1. **Discovery**: Auto-discover projects in `searchPaths` (from global config)
2. **Registry**: Load registered projects from global registry
3. **Local Config**: Read project-specific settings from `.mdt-config.toml`

### Project Activation
- `active = true` (default): Project visible and accessible
- `active = false`: Project hidden but configuration files remain intact
- Status stored in both local and global registry configs

---

**Related Documentation**:
- [Global Configuration Specification](./CONFIG_GLOBAL_SPECIFICATION.md) - System-wide settings

## External issue tracker references (MDT-252)

Configure named instances at the root of the local `.mdt-config.toml`. These are file-only settings. Instance names are exact; `gh` below is a configured name, not a built-in alias. Multiple instances of the same kind are supported.

```toml
[trackers.work]
kind = "jira"
baseUrl = "https://issues.example.com/jira"
projectKeys = ["PRJ"]
[trackers.work.display]
projectCode = "auto" # auto (default) or always

[trackers.gh]
kind = "github"
baseUrl = "https://github.com"
defaultRepo = "acme/widgets"
[trackers.gh.display]
repository = "name" # name (default) or none

[trackers.gl]
kind = "gitlab"
baseUrl = "https://gitlab.example.com/context"
defaultRepo = "acme/platform/api"
```

Ticket frontmatter stores an ordered string array, for example `refs: ["work:PRJ-123", "gh:acme/widgets#42", "gl:acme/platform/api#18"]`. It does not change the local MDT key. Add/replacement writes expand `gh:#42` only with that instance's explicit `defaultRepo`; reads, config changes and unrelated edits never expand existing shorthand. Removal matches exact stored strings; `refs=[]` clears through API/MCP, and `refs=` clears through CLI. Unknown strings remain stored and inspectable. There are no tracker API calls or synchronization.

Jira auto display omits a project prefix only when `projectKeys` has exactly one entry and it matches the ref prefix; absent/multiple/nonmatching entries show the full key. `always` shows the full key. Git trackers show `widgets#42` by default. `repository="none"` shows `#42` only for the exact configured default repository, otherwise the basename remains. Full instance/repository/key and destination remain available through details and accessible labels. Owner/namespace is not shown inline. Two same-kind configured instances keep their instance labels.

Optional `urlTemplate` supports `{baseUrl}`, `{key}` (Jira), `{repo}` (git, encoded path segments) and `{number}`. Defaults preserve base path contexts: Jira `{baseUrl}/browse/{key}`, GitHub `{baseUrl}/{repo}/issues/{number}`, GitLab `{baseUrl}/{repo}/-/issues/{number}`. Destinations must be credential-free HTTP(S), remain on the configured origin, and contain no unresolved placeholders. Invalid/unsupported entries yield unavailable refs with reasons without suppressing the local project. GitLab subgroup paths work; merge requests (`!number`) are unsupported.

Search uses stored local data: plain `123` can match local/Jira/git identities; `#123` matches the complete external git issue number only. No external destination is inferred from a local number. Search and viewer badges are independent of board badge preferences.

## Project-file mutation ownership

Shared `ProjectConfigService` owns project-file read/modify/write operations.
ProjectConfigLoader delegates discovery's distinct legacy migration read, and the
HTTP project scope adapter delegates selector persistence. Ordinary reads keep
ticketsPath validation and migration; selector display remains tolerant while
mutation reloads reject invalid existing data except the existing minimal
missing-file defaults. Synchronous project operations, sibling preservation,
operation-specific obsolete document handling and registry-before-local write
ordering remain. Global/user configuration and registry sharing keep their
existing separate owners. Atomic replacement is not a multi-file transaction or
a guarantee against concurrent external writers.
