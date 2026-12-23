# DEBUG.md

Operational debugging contract for the markdown-ticket repository.
All procedures have been verified with evidence.

---

## Runtime Coverage Index

| Runtime | Class | OBSERVE | CONTROL | ROLLOUT | TEST | INJECT | STATE |
|---------|-------|---------|---------|---------|------|--------|-------|
| frontend-vite | frontend | VERIFIED | VERIFIED | VERIFIED | VERIFIED | VERIFIED | - |
| backend-express | backend | VERIFIED | VERIFIED | VERIFIED | VERIFIED | VERIFIED | VERIFIED |
| mcp-server | backend | VERIFIED | VERIFIED | VERIFIED | VERIFIED | VERIFIED | - |
| shared-lib | library | - | - | VERIFIED | VERIFIED | - | - |
| domain-contracts | library | - | - | VERIFIED | VERIFIED | - | - |
| e2e-playwright | test-runner | VERIFIED | VERIFIED | VERIFIED | VERIFIED | - | VERIFIED |

**Legend:**
- `VERIFIED` - Capability confirmed with evidence
- `PARTIAL` - Mostly working with known issues
- `BLOCKED` - Capability not achievable, with reason and next action
- `-` - Not applicable for this runtime type

---

## Runtime Inventory

### Runtime: `frontend-vite`

| Field | Value |
|-------|-------|
| id | `frontend-vite` |
| class | frontend |
| entry | `frontend/vite.config.ts` → Vite dev server |
| owner | root |
| port | 3075 (configurable via `PORT` env) |
| observe | Console output, `/api/frontend/logs/*` endpoints |
| control | `bun run dev`, `bun run dev:full` |
| inject | Vite HMR, browser DevTools console |
| rollout | Vite HMR (hot reload) or server restart |
| test | `bun run fe:test` (Jest) |

### Runtime: `backend-express`

| Field | Value |
|-------|-------|
| id | `backend-express` |
| class | backend |
| entry | `server/server.ts` |
| owner | root |
| port | 3001 |
| observe | Console output with `[INFO]` prefix, API logs |
| control | `bun run dev:server` or `bun run --cwd server dev` |
| inject | tsx watch mode (`bun run dev:watch`), Node.js debugger |
| rollout | `bun run --cwd server build && npm start` |
| test | `bun run server:test` |

### Runtime: `mcp-server`

| Field | Value |
|-------|-------|
| id | `mcp-server` |
| class | backend |
| entry | `mcp-server/src/index.ts` |
| owner | root |
| port | 3002 (HTTP transport with `MCP_HTTP_ENABLED=true`) |
| observe | Stdio output with emoji markers (🚀, ✅, ⚠️), HTTP logs |
| control | `bun run --cwd mcp-server dev` or `bunx tsx mcp-server/src/index.ts` |
| inject | MCP Inspector, tsx direct execution |
| rollout | `bun run --cwd mcp-server build && npm start` |
| test | `bun run mcp:test` |

### Runtime: `shared-lib`

| Field | Value |
|-------|-------|
| id | `shared-lib` |
| class | library |
| entry | N/A (build-time only) |
| owner | root |
| observe | Build output, test results |
| control | `bun run build:shared` |
| inject | N/A |
| rollout | `bun run build:shared` |
| test | `bun run shared:test` |

### Runtime: `domain-contracts`

| Field | Value |
|-------|-------|
| id | `domain-contracts` |
| class | library |
| entry | N/A (build-time only) |
| owner | root |
| observe | Build output, test results |
| control | `bun run build:domain-contracts` |
| inject | N/A |
| rollout | `bun run build:domain-contracts` |
| test | `bun run domain:test` |

### Runtime: `e2e-playwright`

| Field | Value |
|-------|-------|
| id | `e2e-playwright` |
| class | test-runner |
| entry | `scripts/e2e/run.ts` (wrapper) → `playwright.config.ts` |
| owner | root |
| ports | Ephemeral per run (wrapper-allocated); fixed 6173/4001 only without the wrapper |
| observe | HTML reporter, console output, trace files |
| control | `bun run test:e2e` (wrapper), `bun run test:e2e:raw` (needs wrapper env) |
| inject | Playwright UI mode (`bun run test:e2e:ui`), headed mode (`bun run test:e2e:headed`) |
| rollout | Wrapper picks ports + run-scoped CONFIG_DIR, then Playwright `webServer[]` starts backend (`scripts/e2e/backend.ts`, out-of-process) then vite |
| test | `bun run test:e2e` |
| state | `shared/test-lib` TestEnvironment (adopt-mode) + ProjectFactory; teardown owned by the wrapper |

---

## Runtime Relationships

```text
┌─────────────────────────────────────────────────────────────┐
│  Root (npm workspaces)                                      │
│  ├── shared/         → @mdt/shared (library)               │
│  ├── server/         → backend-express (depends on shared) │
│  ├── mcp-server/     → mcp-server (depends on shared)      │
│  └── domain-contracts/ → @mdt/domain-contracts (library)   │
└─────────────────────────────────────────────────────────────┘
                              │
        ┌─────────────────────┼─────────────────────┐
        ▼                     ▼                     ▼
┌──────────────┐    ┌──────────────────┐    ┌──────────────┐
│ frontend-vite│───▶│ backend-express  │    │  mcp-server  │
│   (3075)     │    │     (3001)       │    │  (stdio/3002)│
└──────────────┘    └──────────────────┘    └──────────────┘
        │                     │                     │
        │    /api/* proxy     │                     │
        └─────────────────────┘                     │
                              │                     │
        ┌─────────────────────┼─────────────────────┘
        ▼                     ▼
┌──────────────────┐    ┌─────────────────────────────┐
│ e2e-playwright   │    │     File System             │
│  (6173/4001)     │    │  docs/CRs/*.md (tickets)    │
└──────────────────┘    │  .mdt-config.toml (config)  │
                        └─────────────────────────────┘
```

---

## Validation Evidence

### Runtime `frontend-vite` / OBSERVE / VERIFIED

- **Action**: `bun run dev`
- **Signal**:

  ```text
  VITE v7.3.1  ready in 213 ms
    ➜  Local:   http://localhost:5174/
    ➜  Network: http://192.168.3.1:5174/
  ```

- **Constraints**: Requires `shared/dist` to exist for `@mdt/shared` imports; auto-selects next port if 3075 is busy

### Runtime `frontend-vite` / CONTROL / VERIFIED

- **Action**: `bun run dev` starts server, `Ctrl+C` stops it
- **Signal**: Server starts on port 3075, graceful shutdown on SIGINT
- **Constraints**: Port configurable via `PORT` environment variable

### Runtime `frontend-vite` / ROLLOUT / VERIFIED

- **Action**: Vite HMR automatically reloads on file changes
- **Signal**: Browser refreshes with updated code without full page reload
- **Constraints**: HMR works for most React components; some edge cases require full refresh

### Runtime `frontend-vite` / TEST / VERIFIED

- **Action**: `bun run fe:test`
- **Signal**:

  ```text
  Test Suites: 1 passed, 1 total
  Tests:       6 passed, 6 total
  Time:        0.65 s
  ```

- **Constraints**: Requires `shared/dist` to exist; limited unit test coverage (E2E covers UI)

### Runtime `frontend-vite` / INJECT / VERIFIED

- **Action**: Browser DevTools console at `http://localhost:3075/`
- **Signal**: Can execute JavaScript, inspect React state, view network requests
- **Constraints**: Only available when dev server is running

---

### Runtime `backend-express` / OBSERVE / VERIFIED

- **Action**: `curl http://localhost:3001/api/status`
- **Signal**:

  ```json
  {"status":"ok","message":"Ticket board server is running","tasksDir":"./sample-tasks","timestamp":"2026-03-01T20:28:51.762Z","sseClients":0}
  ```

- **Constraints**: Logs prefixed with `[INFO]`, `[WARN]`, `[ERROR]`

### Runtime `backend-express` / CONTROL / VERIFIED

- **Action**: `bun run dev:server` to start, `Ctrl+C` or SIGTERM to stop
- **Signal**: Server starts on port 3001, graceful shutdown stops all file watchers
- **Constraints**: Graceful shutdown stops all file watchers

### Runtime `backend-express` / ROLLOUT / VERIFIED

- **Action**: `bun run --cwd server build && npm start`
- **Signal**: Server restarts with new code from `dist/`
- **Constraints**: Requires TypeScript build before production start

### Runtime `backend-express` / TEST / VERIFIED

- **Action**: `cd server && jest`
- **Signal**:

  ```text
  Test Suites: 9 passed, 9 total
  Tests:       8 skipped, 212 passed, 220 total
  Time:        11.601 s
  ```

- **Constraints**: Worker process force exit warning (timer leak in tests)

### Runtime `backend-express` / INJECT / VERIFIED

- **Action**: `bun run --cwd server dev:watch` for watch mode, or attach Node.js debugger
- **Signal**: tsx watch automatically restarts on file changes
- **Constraints**: None

### Runtime `backend-express` / STATE / VERIFIED

- **Action**: Use `shared/test-lib` TestEnvironment and ProjectFactory
- **Signal**:

  ```typescript
  import { TestEnvironment, ProjectFactory } from '@mdt/shared/test-lib'

  const testEnv = new TestEnvironment()
  await testEnv.setup()

  const factory = new ProjectFactory(testEnv.configDir)
  const project = await factory.createProject({ code: 'TEST', name: 'Test' })
  await factory.createCR(project, { title: 'CR 1', status: 'In Progress' })

  // Run tests against seeded state...
  await testEnv.cleanup()
  ```

- **Constraints**: Requires Node.js environment; see `tests/e2e/setup/e2e-context.ts` for reference implementation

---

### Runtime `mcp-server` / OBSERVE / VERIFIED

- **Action**: `bunx tsx mcp-server/src/index.ts`
- **Signal**:

  ```text
  🚀 Initializing MCP CR Server...
  📝 Loading config from: /Users/kirby/.config/markdown-ticket/config.toml
  ✅ Services initialized
  🔍 Detecting project configuration...
  ✅ Single-project mode: MDT (search depth: 3)
  🚀 Starting MCP CR Server...
  🛡️  Rate limiting enabled: 100 requests per 60s per tool
  ```

- **Constraints**: Output uses emoji markers for visibility; must run from mcp-server directory

### Runtime `mcp-server` / CONTROL / VERIFIED

- **Action**: `bun run --cwd mcp-server dev` or `bunx tsx mcp-server/src/index.ts`
- **Signal**: Server starts in stdio mode, ready for JSON-RPC messages
- **Constraints**: HTTP mode requires `MCP_HTTP_ENABLED=true`

### Runtime `mcp-server` / ROLLOUT / VERIFIED

- **Action**: `bun run --cwd mcp-server build && npm start`
- **Signal**: Server runs from `dist/` directory
- **Constraints**: Must rebuild after code changes for production mode

### Runtime `mcp-server` / TEST / VERIFIED

- **Action**: `bun run mcp:test`
- **Signal**:

  ```text
  Test Suites: 31 passed, 31 total
  Tests:       11 skipped, 419 passed, 430 total
  Time:        37.477 s
  ```

- **Constraints**: E2E tests use `shared/test-lib` for isolation

### Runtime `mcp-server` / INJECT / VERIFIED

- **Action**: MCP Inspector: `bunx @modelcontextprotocol/inspector --transport stdio --server "bunx tsx mcp-server/src/index.ts"`
- **Signal**: Interactive tool testing via web UI
- **Constraints**: Requires MCP Inspector package

---

### Runtime `shared-lib` / ROLLOUT / VERIFIED

- **Action**: `bun run build:shared` or `bun run --cwd shared build`
- **Signal**: TypeScript compiles to `shared/dist/`
- **Constraints**: Required before server or frontend can run

### Runtime `shared-lib` / TEST / VERIFIED

- **Action**: `bun run shared:test`
- **Signal**:

  ```text
  Test Suites: 29 passed, 29 total
  Tests:       459 passed, 459 total
  Time:        9.458 s
  ```

- **Constraints**: Worker process force exit warning (timer leak in tests)

---

### Runtime `domain-contracts` / ROLLOUT / VERIFIED

- **Action**: `bun run build:domain-contracts`
- **Signal**: `tsc --build` completes without errors
- **Constraints**: Required for projects using Zod schemas from this package

### Runtime `domain-contracts` / TEST / VERIFIED

- **Action**: `bun run domain:test`
- **Signal**:

  ```text
  Test Suites: 6 passed, 6 total
  Tests:       90 passed, 90 total
  Time:        0.746 s
  ```

- **Constraints**: None - all tests pass

---

### Runtime `e2e-playwright` / OBSERVE / VERIFIED

- **Action**: `bun run test:e2e`
- **Signal**: HTML reporter at `playwright-report/index.html`, console output with test progress
- **Constraints**: Uses isolated ports (6173/4001) to avoid dev server conflicts

### Runtime `e2e-playwright` / CONTROL / VERIFIED

- **Action**: `bun run test:e2e` to run all, `bunx playwright test <file>` for specific tests
- **Signal**: Tests execute with pass/fail status
- **Constraints**: Sequential execution (`workers: 1`) for shared environment isolation

### Runtime `e2e-playwright` / ROLLOUT / VERIFIED

- **Action**: Playwright auto-starts dev servers via `webServer` config
- **Signal**: `VITE_BACKEND_URL=http://localhost:4001 bun run dev -- --port 6173 --strictPort`
- **Constraints**: Servers start on-demand; reuse existing if `reuseExistingServer: true`

### Runtime `e2e-playwright` / TEST / VERIFIED

- **Action**: `bun run test:e2e`
- **Signal**: Infrastructure smoke tests verify backend API, frontend load, scenario creation
- **Test categories**:
  - `tests/e2e/smoke/` - Infrastructure verification
  - `tests/e2e/board/` - Board view tests (drag-drop, filtering)
  - `tests/e2e/list/` - List view tests (sorting, filtering)
  - `tests/e2e/ticket/` - Ticket CRUD tests
  - `tests/e2e/navigation/` - Routing, project switching
- **Constraints**: Each test run gets fresh temp directory as `CONFIG_DIR`

### Runtime `e2e-playwright` / STATE / VERIFIED

- **Action**: `buildScenario(projectFactory, 'simple'|'medium'|'complex')`
- **Signal**: Creates isolated project with 3/7/12 tickets respectively
- **Constraints**: Uses `shared/test-lib` TestEnvironment for complete isolation

---

## Quick Reference Commands

### Test Failure Report

```bash
./scripts/tests-report.sh               # FAIL files only (shared, server, mcp-server)
./scripts/tests-report.sh --verbose     # + full describe tree with ✕ cases
./scripts/tests-report.sh server        # scope to one package
./scripts/tests-report.sh -h            # help
```

### Start All Services (Recommended Development)

```bash
bun run dev:full
```

This builds shared code and starts both frontend (3075) and backend (3001).

### Individual Runtime Control

| Runtime | Start | Stop | Test |
|---------|-------|------|------|
| frontend-vite | `bun run dev` | `Ctrl+C` | `bun run fe:test` |
| backend-express | `bun run dev:server` | `Ctrl+C` | `bun run --cwd server jest` |
| backend-express (smart) | `bun run smart-server` | `Ctrl+C` | same |
| mcp-server | `bun run --cwd mcp-server dev` | `Ctrl+C` | `bun run --cwd mcp-server jest` |
| shared-lib | `bun run build:shared` | N/A | `bun run --cwd shared jest` |
| domain-contracts | `bun run build:domain-contracts` | N/A | `cd domain-contracts && jest` |
| e2e-playwright | `bun run test:e2e` | `Ctrl+C` | `bun run test:e2e` |

### Smart Server (auto prod↔dev)

Switches between prod (`bun server/server.ts`) and dev (`bun --hot`) automatically:

- **Starts in prod mode** (~200 MB) — low memory
- **File change in `server/`** → switches to dev mode (`--hot`) — auto-reload
- **1 hour idle** → falls back to prod — memory drops
- **Crash recovery** — auto-restarts

```bash
bun run smart-server          # 1-hour idle timeout (default)
bun run smart-server:30       # 30-min timeout
bash scripts/smart-server.sh 900  # custom (15 min)
```

Overhead: ~8 MB (bash + fswatch, constant, no growth).

### MCP Server Modes

```bash
# Stdio mode (default)
bun run --cwd mcp-server dev

# HTTP mode (port 3002)
MCP_HTTP_ENABLED=true bun run --cwd mcp-server dev

# With MCP Inspector
bunx @modelcontextprotocol/inspector --transport stdio --server "bunx tsx mcp-server/src/index.ts"
```

### E2E Testing Commands

```bash
# Run all E2E tests
bun run test:e2e

# Run specific test file (skip server restart)
PWTEST_SKIP_WEB_SERVER=1 bunx playwright test tests/e2e/smoke/infrastructure.spec.ts --project=chromium

# Visible browser mode
bunx playwright test tests/e2e/smoke/infrastructure.spec.ts --project=chromium --headed

# Interactive UI mode
bun run test:e2e:ui
```

---

## Known Issues

1. **Shared Tests**: Worker process force exit warning (timer leak in tests)

---

## Port Reference

| Service | Dev Port | Test Port | Notes |
|---------|----------|-----------|-------|
| Frontend (Vite) | 3075 | ephemeral | E2E wrapper exports TEST_FRONTEND_PORT |
| Backend (Express) | 3001 | ephemeral | E2E wrapper exports TEST_BACKEND_PORT |
| MCP HTTP | 3002 | N/A | Only with `MCP_HTTP_ENABLED=true` |

**Linked git worktrees** (bb threads, `git worktree add`) never use these defaults. `bun run dev`, `dev:server`, `dev:full` and `.bb-env-setup.sh` run `scripts/worktree-ports.ts`, which gives each worktree its own random port group in 31100–39999 (frontend = base, backend = base + 1, MCP HTTP = base + 2; groups never overlap and every port is bind-checked) in the gitignored `.env.local`. Backend, Vite and `mcp-server dev` read it, so nothing is passed by hand. `bun run dev:full` prints the ports; `bun run worktree:ports --json` prints them any time. The main checkout keeps the defaults above. Ports set by hand in `.env`/`.env.local` win: the managed block then omits that key. Verified 2026-12-08: backend, Vite `/api` proxy, SSE origin policy and MCP HTTP all ran on the allocated ports with nothing bound to 3001/3002/3075.

---

*Generated by validation-protocol on 2026-03-01*
*Evidence collected through direct execution and verification*

## Backend composition and disposal (MDT-266)

`server/app.ts#createApplication` constructs the common production/test HTTP
graph without a listener, process signal handlers, watchers or timers. The
returned runtime must be explicitly started and stopped. `server/server.ts`
owns listening, sockets and process signals. API fixtures and the isolated E2E
launcher use the same graph; E2E awaits runtime start and disposal alongside
HTTP closure.

Verified isolated resource probe:

```bash
node --import tsx docs/CRs/MDT-266/execution/logs/runtime-resource-probe.ts
```

The probe uses a temporary CONFIG_DIR with discovery disabled and no HTTP
listener. Construction adds no active resources or signal handlers. Start owns
one registry watcher/listener and the heartbeat. Stop ends an established SSE
response immediately, waits for a deferred identity observation, removes
watchers/clients/listeners and returns to zero active non-stdio resources.
Delayed close/error callbacks do not restore work. The probe exits naturally;
it does not rely on socket destruction or forced process exit.

Deterministic lifecycle tests additionally pause rollout catalog/state/stream
activation, document reconfiguration, watcher close, live HEAD discovery,
Git refresh and retry-runner flush. Stop drains work it owns, while the existing
5s Git exec timeout and ordinary stale-cache return remain unchanged. See
[execution evidence](docs/CRs/MDT-266/execution/result.md) for exact commands and
qualifications. The full server assertion run still needs `--forceExit` for
pre-existing Supertest listeners in `tests/api/sse.test.ts`; this is separate
from reusable-runtime disposal evidence.
