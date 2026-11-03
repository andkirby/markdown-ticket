# MDT-114 pre-flight

2026-11-02. Both local and global discovery scripts ran. Root AGENTS/CLAUDE,
docs/SKILLS.md, DEBUG.md, shared/CLAUDE.md and ARCHITECTURE.md,
mcp-server/CLAUDE.md and tests/CLAUDE.md, shared/test-lib guides, PRE_IMPLEMENT,
MCP_SERVER_GUIDE and cloud-sync persistence owners were read.

Ticket status: Proposed; transition before implementation: native ticket attr,
`status=In Progress`. Final Implemented transition requires explicit user approval.
No commit, stage, push, stash, reset or server restart is authorized.

The initial status listing at f3423d3717f333b95495f11b0f5c9e675b2b3bb1 included
staged MDT-248 work. Another actor committed it as 893fde1bde0863939040bf6359e90a9731614a6a
before this run made any repository mutation. The deterministic baseline is
[evidence/baseline.json](evidence/baseline.json); the complete index digest is
[evidence/baseline-index.sha256](evidence/baseline-index.sha256). Initial dirty
MDT-248 paths now match that commit. All remaining dirty MDT-206 paths and the
MDT-114 research inputs have exact content digests in the baseline. Preserve them;
research updates are allowed in this ticket. Baseline build/test logs are in evidence/.

Runtime: Bun, TypeScript, Jest; isolated stdio JSON-RPC E2E already exists.
Validation scope: shared + MCP build, their unit suites, focused real section
integration and isolated stdio section E2E, scoped ESLint and diff whitespace.
Browser/frontend/cloud deployment lanes are outside this bugfix.

No lifecycle state existed. The current global schema controls pointers/digests;
local skill controls project conventions. Only root .pipeline-state.json and
.tasks-status.yaml are lifecycle/task state. mdt:implement is the execution owner.
