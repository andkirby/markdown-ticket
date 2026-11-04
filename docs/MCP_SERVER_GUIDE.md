# MCP Server for Universal CR Management - User Guide

Essential guide for using the MCP Server that enables any MCP-compatible LLM to create, read, update, and manage Change Requests across multiple projects.

## Quick Setup

### 1. Build the Server

```bash
cd ~/markdown-ticket/mcp-server
bun install
bun run build
```

### 2. Add to Your AI Assistant

#### Claude Code (Recommended)

```bash
# Global access (all projects)
claude mcp add mdt-all node $HOME/markdown-ticket/mcp-server/dist/index.js

# Project-specific access
# (Single-project mode is auto-detected from .mdt-config.toml when the server
#  starts inside a project directory — no env flags needed.)
claude mcp add mdt-all node $HOME/markdown-ticket/mcp-server/dist/index.js
```

#### Amazon Q CLI

```bash
q mcp add --name mdt-all \
  --command "node" \
  --args $HOME/markdown-ticket/mcp-server/dist/index.js \
  --scope global --force
```



### 3. Test Connection
Ask your AI assistant: "List all my projects using the MCP server"

### 4. Claude Code Memory Setup

For optimal experience with Claude Code, add this to your global memory:

**Global Memory (recommended):**

```text
For tickets management use MCP mdt-all. If you don't have project code in your memory, use this command `cat .mdt-config.toml | grep 'code = '` to find it out, or projects list from this MCP.
```

**Or add per-project:**

```text
For ticket (change request / CR) management use MCP mdt-all. Project code is "YOUR_PROJECT_CODE".
```

This helps Claude Code remember to use the MCP tools and automatically discover project codes.

## Dual Transport Architecture

The MCP server supports **dual transports** for maximum compatibility:

### Stdio Transport (Default)
- **Use Case**: Direct AI assistant integration (Claude Desktop, VS Code)
- **Connection**: stdin/stdout communication
- **Setup**: No additional configuration needed

### HTTP Transport (New)
- **Use Case**: Web clients, Docker containers, remote access
- **Connection**: HTTP/JSON-RPC endpoints
- **Enabled by default**: All npm scripts include HTTP transport

#### HTTP Endpoints
- `POST http://localhost:3002/mcp` - JSON-RPC tool calls
- `GET http://localhost:3002/mcp` - Server-Sent Events (SSE)
- `GET http://localhost:3002/health` - Health check
- `DELETE http://localhost:3002/mcp` - Session management

#### HTTP Testing with curl

```bash
# Test tools list
curl -X POST http://localhost:3002/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'

# Test project listing
curl -X POST http://localhost:3002/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"list_projects","arguments":{}}}'

# Check health
curl http://localhost:3002/health
```

#### HTTP Client Setup

```bash
# Start HTTP server
cd mcp-server
bun run dev

# Test with MCP Inspector (browser UI)
bunx @modelcontextprotocol/inspector --transport streamable-http --server-url http://localhost:3002/mcp
```

## Essential Tools

The MCP server provides **10 consolidated tools** for complete CR management:

### Core Operations
- **`list_projects`** - Discover all available projects
- **`get_project_info`** - Get detailed project information
- **`list_crs`** - List CRs with filtering (status, type, priority)
- **`get_cr`** - Get CR content (modes: full, attributes, metadata)

### CR Management
- **`create_cr`** - Create new CRs (auto-generates templates)
- **`update_cr_attrs`** - Update CR attributes (title, priority, etc.)
- **`update_cr_status`** - Update CR status workflow
- **`delete_cr`** - Remove CRs

For a project with an enabled device-local
`CONFIG_DIR/projects/{localProjectId}/cloud-sync.toml` connection, these tools use
the shared `TicketService`: `create_cr` requires live coordination and never
falls back to local numbering, while updates remain local-first and queue a
header-only projection if the cloud is unavailable. Interactive MCP uses
`cloudflared`; headless MCP uses `CF_ACCESS_CLIENT_ID` and
`CF_ACCESS_CLIENT_SECRET`. See
[`docs/CLOUD_COORDINATION_GUIDE.md`](CLOUD_COORDINATION_GUIDE.md). A disabled,
malformed or untrusted retained connection also blocks local-number fallback;
repository `[project.cloudSync]` is migration input only.

Cloud creates preserve the shared v2 creation identity, allocation floor and
key-wide guards; duplicate-key reads/updates are ambiguous rather than selecting
a slug. Manually written files are observed without claiming reservations.
The shipped explicit recovery adapter is the local server's owner-only API,
not a new MCP tool. It can inspect/resume the stored intent without repeating
create arguments; acknowledged or unproven state follows the
[reviewed recovery procedure](architecture/cloud-sync/operations.md#explicit-retained-creation-recovery-mdt-200).

### Advanced Features
- **`manage_cr_sections`** - Efficient section operations (84-94% token savings)
- **`suggest_cr_improvements`** - Get AI-powered improvement suggestions

## Integration Setup

### Environment Variables

The canonical, complete reference lives in [ENVIRONMENT_VARIABLES.md](ENVIRONMENT_VARIABLES.md).
The transport-relevant subset:

- `MCP_HTTP_ENABLED=true|false` - Enable HTTP transport (default: `false`; stdio is always enabled)
- `MCP_HTTP_PORT=3002` - Change HTTP port (default: `3002` from `DEFAULT_PORTS.MCP`; legacy `HTTP_PORT` warns)

### HTTP Transport Control

**Note**: npm scripts (`build`, `start`, `dev`) do **not** enable HTTP transport — the default is stdio only. Prefix with `MCP_HTTP_ENABLED=true` (as in the examples below) to add the HTTP transport.

#### Custom HTTP Port

```bash
# Use custom HTTP port
MCP_HTTP_PORT=8080 bun run dev

# Or set environment variable
export MCP_HTTP_PORT=8080
bun run dev
```

#### Manual Server Control

```bash
# Run server directly with HTTP transport
MCP_HTTP_ENABLED=true MCP_HTTP_PORT=3002 node dist/index.js

# Run with stdio transport only (no HTTP)
node dist/index.js

# Development with HTTP transport
MCP_HTTP_ENABLED=true MCP_HTTP_PORT=9000 tsx frontend/src/index.ts

# Development with stdio transport only
tsx frontend/src/index.ts
```

### Project Requirements
Each project needs:
1. **Configuration File**: `.mdt-config.toml` with project code
2. **CR Directory**: Path specified in config (usually `docs/CRs`)
3. **Counter File**: `.mdt-next` for CR numbering

**Sample `.mdt-config.toml`:**

```toml
[project]
name = "My Project"
code = "MDT"
path = "docs/CRs"
startNumber = 1
```

## HTTP Transport Features

### Security Options
Configure via environment variables:

```bash
# Enable rate limiting
MCP_SECURITY_RATE_LIMITING=true
MCP_RATE_LIMIT_MAX=100
MCP_RATE_LIMIT_WINDOW_MS=60000

# Enable authentication
MCP_SECURITY_AUTH=true
MCP_AUTH_TOKEN=your-secret-token

# Enable origin validation
MCP_SECURITY_ORIGIN_VALIDATION=true
MCP_ALLOWED_ORIGINS=http://localhost:3075,https://yourdomain.com

# Trust reverse proxy forwarded headers only when deployed behind a known proxy
MCP_TRUST_PROXY=1
```

In production, origin validation and rate limiting default to enabled. If `MCP_SECURITY_ORIGIN_VALIDATION=true`, `MCP_ALLOWED_ORIGINS` must contain at least one origin or startup fails before binding the HTTP transport. If `MCP_SECURITY_AUTH=true`, `MCP_AUTH_TOKEN` is required or startup fails. `MCP_TRUST_PROXY` defaults to `false`; set it only behind a trusted reverse proxy so caller-aware rate limits cannot be bypassed with spoofed forwarded headers.

Production Docker sets `MCP_SECURITY_AUTH=${MCP_SECURITY_AUTH:-true}` and requires `MCP_AUTH_TOKEN=${MCP_AUTH_TOKEN:?Set MCP_AUTH_TOKEN for production MCP HTTP}`. Existing MCP HTTP deployments that explicitly run without auth may continue during migration, but the migration warning means `/mcp` is reachable without bearer credentials. Operator action is to set `MCP_SECURITY_AUTH=true`, set `MCP_AUTH_TOKEN`, restart MCP HTTP, and update clients to send `Authorization: Bearer <token>`.

MDT-157 covers MCP HTTP authentication only. Public read-only sharing is implemented in MDT-172.

### Session Management
- **Optional Sessions**: HTTP requests can use `Mcp-Session-Id` header
- **Timeout**: Default 30 minutes (configurable)
- **SSE Streaming**: Real-time updates for connected clients

### Docker Benefits
- **No Docker Exec Overhead**: HTTP eliminates container communication issues
- **Network Access**: Access MCP server from any container/host
- **Load Balancing**: Multiple MCP server instances behind load balancer

## Tool Usage Examples

### Basic Workflow

```bash
# 1. List projects
list_projects()

# 2. List CRs in MDT project
list_crs(project="MDT", filters={status: "Proposed"})

# 3. Create a new CR
create_cr(
  project="MDT",
  type="Feature Enhancement",
  data={title: "Add user authentication", priority: "High"}
)

# 4. Update specific section (94% token savings)
manage_cr_sections(
  project="MDT",
  key="MDT-001",
  operation="update",
  section="## 5. Acceptance Criteria",
  updateMode="replace",
  content="- [ ] Users can login with email/password\n- [ ] Session management works"
)
```

### HTTP Request Examples

```bash
# Create CR via HTTP
curl -X POST http://localhost:3002/mcp \
  -H "Content-Type: application/json" \
  -d '{
    "jsonrpc":"2.0","id":1,
    "method":"tools/call",
    "params":{
      "name":"create_cr",
      "arguments":{
        "project":"MDT",
        "type":"Bug Fix",
        "data":{"title":"Fix login bug","priority":"High"}
      }
    }
  }'
```

## Performance Notes

- **Startup**: < 1 second
- **Tool Operations**: < 200ms average
- **Section Operations**: 84-94% token reduction vs full document
- **HTTP Overhead**: < 5ms compared to stdio
- **Memory Usage**: ~50MB base + project cache

---

**For detailed tool reference**: See `mcp-server/MCP_TOOLS.md`
**For request examples**: See `mcp-server/MCP_REQUEST_SAMPLES.md`
**Issues**: Report in your project's issue tracker

### Section selectors and safe edits

`manage_cr_sections(operation="list")` lists document-level ATX and Setext headings
in source order. Code examples and headings inside quotes/lists/HTML blocks do not
become editable sections. Each item includes `Selector: "..."`: decode that JSON
string value and pass it unchanged as `section` to get/replace/append/prepend.
Canonical paths include every actual ancestor, including H1; all heading depths work.

Unescaped `/` separates ancestors, with optional surrounding whitespace. Literal
slash in a title is escaped as `\/`; literal backslash as `\\`. List supplies these
escapes automatically. A title-leading `#` is escaped as `\#`. Level prefixes are
optional on input and constrain matching when present. Level-only segments address
empty headings. Case and leading numeric section labels are normalized; substrings
never match. Unique simple forms (`Description`, `1. Description`, `## 1. Description`)
and consecutive ancestor suffixes (`Acceptance/Functional`) remain supported.

Missing, malformed and ambiguous selectors fail without writing. Errors suggest
list/candidate selectors; identical or normalized duplicate full paths require
renaming headings in source before retrying. The tool never falls back to a parent.

Get/replace cover the selected subtree through the next equal-or-lower heading.
Append adds at the subtree end; prepend adds after the heading. Replace beginning
with a same-level heading renames that selected occurrence. Append/prepend strip a
same-level leading heading without renaming. Empty/header-only H1 replacement
protects existing descendants. Supplied content retains existing newline processing
and size limits. Bytes outside the selected edit remain unchanged except an existing
frontmatter `lastModified` scalar update. Subsequent calls read current file content.

H1 remains the authoritative local ticket title. Section writes retain the existing
local file persistence path and do not add cloud header projection publication.
Fresh snapshots do not provide CAS or locking against external editors. Revision
checks, dry-run/diff and stable section references are separate future capabilities.


Selector JSON values remain copyable with `MCP_SECURITY_SANITIZATION=true`.
HTML/Markdown metacharacters in those literal values use JSON Unicode escapes;
decoding the JSON string restores the exact canonical selector. Other output
continues through existing sanitization. Empty ATX heading-only replacements
such as `#` also retain the H1 descendant-protection rule.


Multiline Setext titles and Unicode line separators keep their original identity.
Their human labels display on one line, and selector JSON escapes every line
separator. List emits exactly one selector per indexed heading; text within a
heading cannot inject additional selector records. Selector safety uses direct
segment encoding, with no synthetic restoration tokens.

## Native shutdown lifecycle (MDT-277)

The native executable owns SIGTERM/SIGINT once for both transports. New HTTP dispatch receives 503 after stop begins; stdio rejects new SDK handler admission with a protocol error. Admitted handlers and protocol sends settle before HTTP streams/sessions/listener or the SDK stdio transport close. A client disconnect is not settlement of its asynchronous operation. Repeated signals are idempotent, and startup is settled/cancelled before disposal.

MDT_SHUTDOWN_TIMEOUT_MS defaults to 10000 milliseconds and accepts integers 1..300000. An unresolved deadline or disposal error logs to stderr and exits nonzero; only settled disposal exits cleanly. Quiet mode does not suppress shutdown failure diagnostics, and stdout remains protocol-only. Externally launched MCP processes remain owned by their clients; this contract does not give an updater permission to replace them.

The disposable compiled acceptance command is `bun scripts/probe-native-shutdown.ts` after `bun run build:all`. It checks 20 native scenarios, including controls, both signals, repeated stop, streams, client disconnect, startup and deadline failure. It never restarts existing user services.
