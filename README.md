# Markdown Ticket (MDT)

**Spec-Driven Development framework with AI-powered workflow commands**

Transform how you build software with AI: write specifications first, generate tests, then implement with automated verification. The Kanban board keeps everything organized and version-controlled.

---

<img width="1351" height="1002" alt="image" src="https://github.com/user-attachments/assets/7347bacc-d6f6-40bc-ad4e-73210e68b7b3" />


---

## Quick Start

### 1. Install SDD Commands

```bash
# Clone and install workflow commands
git clone https://github.com/andkirby/markdown-ticket.git
cd markdown-ticket

# Claude Code (recommended)
./prompts/install-plugin.sh --local

# Other AI assistants (Cursor, Copilot, etc.)
./prompts/install-agents-skill.sh
```

See **[prompts/README.md](prompts/README.md)** for detailed installation options.

### 2. Start the Application

```bash
# Docker (production)
bin/dc up -d

# Local development
bun run build:all && ./start.sh
```

### 3. Connect AI Tools

Use MCP below, or install the [native BB/DSH plugins](plugins/README.md).

```bash
# Docker MCP
claude mcp add --scope user --transport http mdt-all http://localhost:3012/mcp

# Local MCP
claude mcp add --scope user mdt-all node $PWD/mcp-server/dist/index.js
```

### Access Points

| Service | Docker | Local |
|---------|--------|-------|
| Web UI | http://localhost:3070 | http://localhost:3075 |
| MCP | http://localhost:3012/mcp | stdio |

---

## What You Get

### SDD Workflow Commands

AI-powered commands for the entire development lifecycle:

```text
/mdt:ticket-creation → /mdt:requirements → /mdt:bdd → /mdt:architecture
    → /mdt:tests → /mdt:tasks → /mdt:implement → /mdt:tech-debt → /mdt:reflection
```

| Command | Purpose |
|---------|---------|
| `/mdt:ticket-creation` | Create CR with flexible depth |
| `/mdt:requirements` | Generate EARS behavioral specs |
| `/mdt:bdd` | E2E acceptance tests (Playwright/Cypress) |
| `/mdt:architecture` | Design with scope boundaries |
| `/mdt:tests` | Module tests (Jest/Vitest/Pytest) |
| `/mdt:tasks` | Constrained task breakdown |
| `/mdt:implement` | Execute with TDD verification |
| `/mdt:tech-debt` | Detect debt patterns |
| `/mdt:assess` | Evaluate code fitness |
| `/mdt:poc` | Validate uncertain decisions |

**Full reference**: [prompts/QUICKREF.md](prompts/QUICKREF.md)

### Visual Kanban Board

- Drag-drop ticket management
- Faceted filtering by status, priority, assignee, and type (inline in the header, never a second row)
- Epic swimlane board — group tickets by epic to compare progress across epics at a glance, with per-epic progress and a lane-level lifecycle control
- Pin rail for one-click access to the tickets you're actively working on (drag-to-pin, cross-project)
- List view with clickable column sorting (remembered per view) and headers that stay pinned while you scroll
- Split document reader — compare ticket and repository documents with independent navigation, project-isolated reference history, resizable panes, fullscreen, compact pane switching and per-document outlines
- Two-axis density control (text scale + spacing) applied across every content surface, not just board cards
- Status and ticket-type icons on ticket keys and badges, so state reads at a glance
- Markdown rendering with Mermaid diagrams, Wireloom wireframes, and clickable inline-code `.md` references
- Sandboxed HTML document preview in the ticket view and documents view, with a fullscreen overlay
- Per-user project accent colors (solid or gradient)
- Quick Search (Cmd/Ctrl+K) with highlighted matches, current-project defaults, an All projects toggle, and explicit ticket-key or `@CODE` lookup
- Jira, GitHub, and GitLab issue references with compact badges and searchable identities — [configure tracker instances](docs/CONFIG_SPECIFICATION.md#external-issue-tracker-references-mdt-252)
- Multi-project support
- Real-time updates
- Secure browser unlock for authenticated deployments
- Context-aware browser tab titles
- Markdown/Git-authoritative ticket storage; optional cloud coordination stores
  only membership, allocation, and projected-header metadata

### Native Agent Tools

[BB and DSH plugins](plugins/README.md) expose non-cloud MDT and spec-trace operations as native tools, with on-demand agent guidance. See [coverage and verification status](plugins/docs/coverage.md). Cloud management remains CLI-only.

### CLI Access

- Use `mdt-cli` to create, list, view, update, and delete tickets from the terminal
- Structured output is available for automation-friendly workflows
- Ticket creation warns when template instructions remain; edit the created ticket before committing ([template guidance](docs/TICKET_TEMPLATE_GUARD.md))
- Target a project explicitly with `-p/--project` on `ticket get` and `ticket attr`
- For an enabled cloud-bound project, the same create command obtains an Access
  credential, reserves the shared number, writes Markdown, and acknowledges it;
  it never falls back to a local number during an outage

### MCP Integration

AI assistants can directly:
- Read and create tickets
- Update sections and status
- Query project information

---

## How SDD Works

### 1. Specification First

```text
Requirements (WHAT) → Architecture (HOW) → Tests (verify) → Implementation
```

- `/mdt:requirements` writes EARS-format specs
- `/mdt:architecture` defines modules and scope boundaries
- `/mdt:bdd` + `/mdt:tests` generate tests before code

### 2. Test-Driven Implementation

```text
Tests (RED) → Write Code → Tests (GREEN) → Refactor
```

- `/mdt:tests` creates failing tests
- `/mdt:implement` writes minimal code
- Verification after each task

### 3. Debt Prevention Chain

```text
Architecture → defines scope boundaries
    ↓
Tasks → inherits constraints
    ↓
Implement → verifies OK/FLAG/STOP
    ↓
Tech-Debt → catches violations
```

See **[prompts/CONCEPTS.md](prompts/CONCEPTS.md)** for design principles.

---

## Installation Options

### Claude Code Plugin

```bash
# Install plugin
./prompts/install-plugin.sh --local

# Update
./prompts/install-plugin.sh -uy
```

### Universal (Cursor, Copilot, etc.)

```bash
# Global installation
./prompts/install-agents-skill.sh

# Per-project
cd /path/to/my-project
bash /path/to/install-agents-skill.sh --scope local
```

### MCP Configuration

Required for AI assistants to read/write tickets:

```bash
# HTTP transport (Docker)
claude mcp add --scope user --transport http mdt-all http://localhost:3012/mcp

# Stdio transport (Local)
claude mcp add --scope user mdt-all node /path/to/mcp-server/dist/index.js
```

---

## Docker Deployment

```bash
# Production
bin/dc up -d

# Development
MDT_DOCKER_MODE=dev bin/dc up -d
```

Features: auto-discovery, volume mounting, secure defaults.

See **[docs/DOCKER_GUIDE.md](docs/DOCKER_GUIDE.md)** for configuration.

---

## Development

```bash
bun install                # Install dependencies
bun run dev:full           # Start dev servers (frontend + backend)
bun run test:e2e           # Run Playwright tests
bun run lint               # Code quality
```

### Architecture

```text
markdown-ticket/
├── prompts/          # SDD workflow commands (install this!)
├── frontend/src/      # React frontend
├── server/           # Express backend + SSE
├── mcp-server/       # MCP server for AI
├── shared/           # TypeScript types
└── docs/CRs/         # Tickets directory
```

---

## Who This Is For

- Developers using AI assistants for coding
- Teams wanting specification-driven development
- Projects requiring persistent AI context
- Anyone tired of AI forgetting decisions

---

## What's New

- **v0.33.0** (2026-10-17): Compact relative timestamps ("2d ago"); reduced-motion, touch-safe hover, press states, and theme-aware scrollbars; template file validation
- **v0.32.0** (2026-09-30): Sortable list-view columns with per-view sorting and sticky headers; reading-pane and timestamp fixes
- **v0.31.0** (2026-09-24): Side reading pane — documents open beside the ticket with their own history; app-wide two-axis density
- **v0.30.0** (2026-09-22): Status icons on ticket keys and badges, HTML previews in the ticket view with fullscreen overlay, epic-only swimlane search with pressed toolbar toggles, epic-detail → board jump, clickable inline-code doc links
- **v0.29.0** (2026-08-10): Epic swimlane board, epics as first-class tickets, header refresh with grouped controls, radius/gap design tokens, keyboard-only focus rings
- **v0.27.0** (2026-07-27): Project-level cloud onboarding, multi-hop trace graph traversal, +/- array edits in the config CLI
- **v0.24.0** (2026-06-13): Calmer project switcher — inactive projects reveal on hover
- **v0.16.0** (2026-05-05): Cross-project ticket search from QuickSearch
- **v0.15.0** (2026-05-01): SmartLink document URLs, flexible path configuration, drag-drop custom statuses
- **v0.13.0** (2026-03-18): Dot-notation subdocument grouping, git worktree SSE events, TOML read/write support
- **v0.12.0** (2026-03-09): Mobile-first board, project selector redesign, subdocument tabs
- **v0.11.0** (2026-02-22): Git worktree support, universal AI assistant support, SDD-first README
- **v0.10.0** (2026-02-15): Single-project MCP mode, Research ticket type
- **v0.9.0** (2026-01-17): Modern UI, E2E testing, code metrics
- **v0.8.0** (2025-12-29): API documentation, status buttons

See **[RELEASE_NOTES.md](RELEASE_NOTES.md)** for full history. Maintainers publish verified stable releases with the [release publication guide](docs/RELEASE_PUBLISHING.md).

---

## Resources

| Resource | Purpose |
|----------|---------|
| [prompts/README.md](prompts/README.md) | SDD installation guide |
| [prompts/QUICKREF.md](prompts/QUICKREF.md) | Command reference |
| [prompts/WORKFLOWS.md](prompts/WORKFLOWS.md) | Workflow decision trees |
| [prompts/CONCEPTS.md](prompts/CONCEPTS.md) | TDD, prep, debt prevention |
| [docs/MCP_SERVER_GUIDE.md](docs/MCP_SERVER_GUIDE.md) | MCP setup details |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | System architecture |

---

**Star this repo if you find it useful!**

**Issues?** [Report here](https://github.com/andkirby/markdown-ticket/issues)
