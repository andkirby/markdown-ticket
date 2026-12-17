# CLAUDE.md

Guidance for Claude Code working with this repository.

## Operational Debugging

**See [DEBUG.md](DEBUG.md)** for verified runtime procedures including:
- Start/stop/restart commands for all runtimes
- Observation channels (logs, output)
- Live execution mechanisms
- Test execution evidence

## Skill usage

Load the skills accordingly:
@docs/SKILLS.md

## Toolchain

- **Runtime**: `bun` (package manager, test runner, dev servers)
- **Repo scripts**: `scripts/` is tracked tooling (lint + tsc covered); `_*` prefix = local scratch. See [scripts/AGENTS.md](scripts/AGENTS.md) for the inventory.
- **Test Frameworks**: Jest (server unit tests), Playwright (E2E)

## Development Commands

### Frontend
- `bun run dev` - Dev server (localhost:3075)
- `bun run build` - Production build
- `bun run lint` - ESLint

### Backend
- `bun run dev:server` - Dev server with nodemon (localhost:3001)
- `bun run server` - Production mode
- `bun run --cwd server jest` - Jest tests

### MCP Server
- `bun run --cwd mcp-server build` - Build (required after code changes)
- `bun run --cwd mcp-server dev` - Dev mode (stdio, uses tsx)
- `MCP_HTTP_ENABLED=true bun run dev` - Stdio + HTTP transports
- `bun run --cwd mcp-server jest` - Jest tests

**HTTP Transport:**
- Enable: `MCP_HTTP_ENABLED=true`
- Port: `MCP_HTTP_PORT=3002` (default)
- Test: `bunx @modelcontextprotocol/inspector --transport streamable-http --server-url http://localhost:3002/mcp`
- Optional Phase 2: Session management, SSE streaming, rate limiting, auth, origin validation

### Cloud Worker
- `bun run --cwd cloud test` - Cloud coordination Worker tests (bun:test, real SQL against the production schema)
- `bun run --cwd cloud build` - TypeScript check
- `bun run --cwd cloud deploy:dry-run` - Validate wrangler deploy config (bindings, cron, migrations)

**See [cloud/AGENTS.md](cloud/AGENTS.md)** for D1/DO boundaries, forward-only migration rules, and deployment conventions.

### Full Stack
- `bun run dev:full` - **Recommended** - Builds shared code, starts frontend + backend

### Testing
- `bun run test:e2e` - Playwright E2E (wrapper: ephemeral ports, run-scoped config, teardown)
- `bun run test:e2e -- tests/e2e/board/view.spec.ts` - Run specific spec file(s) via the wrapper
- `PWTEST_SKIP_WEB_SERVER=1 bunx playwright test <file>` - Raw Playwright against an env you orchestrate yourself (needs TEST_*_PORT/CONFIG_DIR exported; fails fast otherwise)

**See [tests/AGENTS.md](tests/AGENTS.md)** for E2E testing ports, isolation, and conventions.

### Code Analysis Tools
- `scip-finder <symbol>` - Search for symbols in SCIP code intelligence indexes (more accurate than grep)
  - `--scip <path>` - Path to SCIP index file (auto-discovers if not provided), you should use the one from root: `index.scip`
  - `--from <file>` - Filter to symbols defined in specific file
  - `--folder <path>` - Filter occurrences to files within folder
  - `--format json` - Output JSON for programmatic analysis
  - Examples:
    - Find usages of Ticket declared in a certain file: `scip-finder --from shared/models/Ticket.ts Ticket`
    - Find usages of method Ticket.save(): `scip-finder Ticket.save()`
    - Find usages of myFunction declared in handler.ts: `scip-finder --from handler.ts myFunction`
- `bun run inspect:config` - Inspect where each configuration setting lives (browser vs backend file, and its exposure class). See [docs/CONFIG_INSPECTION.md](docs/CONFIG_INSPECTION.md).
  - `--json` - Machine-readable output for agents
  - `--summary` - Counts per exposure class
  - `--scope <project|global|user|registry|browser>` / `--exposure <editable|guarded|readOnly|fileOnly|browser-only>` / `--filter <substring>` - filters

## Architecture

**Core Concept**: Kanban board where tickets are markdown files with YAML frontmatter in `docs/CRs/`, version-controlled with Git, with real-time file watching and MCP integration.

### Frontend (frontend/src/)
- **State**: Custom React hooks, no external library
- **Routing**: `App.tsx` is a route table only; handlers + one-concern hooks live in `frontend/src/components/routes/` — see `docs/architecture/frontend-routes-architecture.md` for the model and where new code goes
- **Key**: `useProjectManager.ts` (central hub, uses refs to prevent stale closures)
- **Views**: Board (drag-drop), List (tabular), DocumentsView (file browser)
- **Component Standards**: See `frontend/src/MODALS.md` for modal/overlay patterns and conventions

### Backend (server/)
Layered architecture: controllers → services → repositories
- `ProjectService` - Multi-project management
- `TicketService` - CR operations with numbering
- `DocumentService` - Document discovery with path filtering
- Routes: `/api/projects`, `/api/projects/:id/crs`, `/api/documents`, `/api/filesystem`, `/api/events` (SSE)

### Shared (shared/)
- **Build Required**: Run `bun run build:shared` before dev servers (auto-done by `dev:full`)
- Types: `CR`, `Project`, `ProjectConfig`
- Services: `ProjectService`, `MarkdownService`, `TemplateService`

### MCP Server (mcp-server/)
- **Transports**: Stdio (default, always enabled), HTTP (optional, for containerized deployments)
- **Tools**: `list_projects`, `get_project_info`, `list_crs`, `get_cr`, `create_cr`, `update_cr_status`, `update_cr_attrs`, `delete_cr`, `manage_cr_sections`, `suggest_cr_improvements`
- **Scope**: `mdt-all` (global, accesses all projects from any directory)
- **Implementation**: Both transports share same tool implementations in `mcp-server/src/tools/index.ts`

### Data Flow
1. Tickets are `.md` files with YAML frontmatter
2. Backend watches directories with `chokidar` (lazy: watchers start on first SSE client — see `docs/architecture/event-system/EVENT_SYSTEM.md`)
3. SSE broadcasts changes to clients — the only live channel (no polling fallback); EventSource auto-reconnect triggers a resync
4. Drag-drop updates UI immediately, then syncs

### Project Configuration
- **Global**: `~/.config/markdown-ticket/projects/{project-dir}.toml` (discovery metadata)
- **Local**: `{project}/.mdt-config.toml` (name, code, paths, counters)
- Backend scans global registry on startup, validates configs, sets up file watchers

## Conventions

- **PROJECT_CODE**: `MDT`
- **TICKETS_PATH**: `docs/CRs/`
- **`CR-KEY` (Ticket key) format**: `{PROJECT_CODE}-###`
- **Ticket docs**: Create in `docs/CRs/MDT-000/` (000 = current ticket number)
- **No AI attribution** in git commits (no "Co-Authored-By:")
- **Use relative paths** in backend APIs
- **Use MCP tools** before manual file operations
- **TypeScript validation**: `bun run validate:ts` (changed files), `bun run validate:ts:all` (all files)
- Never restart servers unless user explicitly requests

### TypeScript Patterns

**Before writing any TypeScript code, read [docs/PRE_IMPLEMENT.md](docs/PRE_IMPLEMENT.md)** for established patterns:
- Type-safe enum pattern with named access + array
- Naming conventions for types, values, and collections
- Type inference best practices

Following documented patterns prevents duplication and ensures consistency across the codebase.

### CLI Business Logic Boundary

The `cli/` package is a **thin presentation shell** over shared services. It must not contain business logic.

| Belongs in `cli/` | Belongs in `shared/` or `domain-contracts/` |
|-------------------|---------------------------------------------|
| Argv parsing and normalization | Filtering, sorting, pagination |
| Output formatting and color rendering | Fuzzy matching and query logic |
| Terminal UX (TTY detection, --no-color) | Entity validation and mutation rules |
| Shortcut normalization before commander | Key normalization, project detection |
| --guide generation from commander tree | Data model and type definitions |

**Rule**: If the logic would be useful to another consumer (MCP server, web UI, another CLI), it belongs in shared. CLI only parses input into shared request types and renders output.

## Documentation Priority

**ALWAYS check existing documentation FIRST before answering "how to" questions.**

### Common Questions → Documentation Reference

When users ask "how to" questions, search and read the relevant documentation before responding:

| Question Type | Primary Documentation |
|---------------|----------------------|
| "How do I run this?" | `README.md` (Quick Start section) |
| "How do I use Docker?" | `docs/DOCKER_GUIDE.md`, `README.docker.md`, `docs/CRs/MDT-055*.md` (Docker architecture) |
| "How do I configure projects?" | `docs/CONFIG_SPECIFICATION.md`, `docs/CONFIG_GLOBAL_SPECIFICATION.md`, `docs/CONFIG_INSPECTION.md` (`bun run inspect:config`) |
| "Where does a setting live?" | `docs/CONFIG_INSPECTION.md` — `bun run inspect:config` (browser vs backend file + exposure class) |
| "Which files does MDT generate / which are git-ignored?" | `docs/MDT_WORKING_STATE_FILES.md` (inventory + git policy + the project-init scaffold list) |
| "How do I test/E2E?" | `tests/AGENTS.md`, `tests/e2e/AGENTS.md` |
| "How does [feature] work?" | `docs/architecture/`, `server/docs/ARCHITECTURE.md`, `docs/CRs/` (feature tickets) |
| "How is the frontend structured / where does frontend code go?" | `docs/architecture/frontend-routes-architecture.md`, `frontend/src/AGENTS.md` |
| "How do I develop locally?" | `docs/DEVELOPMENT_GUIDE.md` |
| "How do I use MCP?" | `docs/MCP_SERVER_GUIDE.md`, `docs/CRs/MDT-074*.md` (MCP HTTP), `docs/CRs/MDT-004*.md` (MCP server) |
| "How was [feature] implemented?" | Search `docs/CRs/MDT-*` for relevant ticket describing the implementation |

### Response Pattern

1. **Search for documentation first**
   - **Project docs only**: Search in `docs/`, root-level `*.md`, and `server/docs/`
   - Use `Glob` for specific patterns: `docs/*GUIDE.md`, `docs/CONFIG*.md`
   - **DO NOT** glob all `**/*.md` (includes node_modules, other projects, irrelevant files)
   - Use `Grep` in docs directory: `pattern="docker.*setup"`, `path="docs/"`
   - Check root-level files: `README.md`, `README.docker.md`, `CLAUDE.md`
   - Always read README.md sections before reverse-engineering from code

2. **Point user to official docs** with specific file paths and line references
   - Example: "See docs/DOCKER_GUIDE.md lines 13-45 for complete setup"

3. **Only supplement** if docs are incomplete or unclear
   - Add context or clarification
   - Provide examples not in the docs

4. **Never recreate** instructions that already exist in documentation
   - Trust the official documentation
   - Avoid reverse-engineering setup from code when docs exist

### Why This Matters

- Official docs are maintained and reviewed by project maintainers
- Prevents conflicting or outdated instructions
- Respects the effort put into documentation
- Saves user time by directing them to authoritative sources
- Documentation may contain important context, warnings, or edge cases not obvious from code alone

## Skills Reference

**Ticket delivery:** For an ordinary MDT ticket request, use the bundled [implementation prompt](prompts/mdt/commands/implement.md). The [MDT router](prompts/mdt/SKILL.md) handles ticket creation and named commands.

**See [docs/SKILLS.md](docs/SKILLS.md)** for recommended skills:
- `mdt-frontend` - frontend conventions for `frontend/src/`
- `frontend-react-component` - React component design
- `code-review` - verify-only reviews with evidence
- `playwright-cli` - E2E testing
