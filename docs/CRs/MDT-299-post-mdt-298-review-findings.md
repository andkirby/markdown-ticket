---
code: MDT-299
creationId: 27d5c303-99e8-47df-bf37-0396b18b189b
status: Implemented
dateCreated: 2026-12-06T18:38:26.427Z
type: Technical Debt
priority: Medium
relatedTickets: MDT-298,MDT-192,MDT-209
component: shared,cli,server,mcp-server,plugins
implementationDate: 2026-12-24
---

# Triage findings from the post-MDT-298 system review

## 1. Description

### Requirements Scope
`none` — findings register, plus the behavior-preserving refactoring and speed work (F-S1).

### Problem
- MDT-298 fixed ticket attribute writes. The review around it (rewrite analysis, CLI profiling, legacy-frontmatter scans, MDT-298 verification) surfaced findings outside its scope.
- The findings exist only in a chat thread. Without a register they are not prioritised or tracked.

### Affected Artifacts
- `shared/services/ticket/MarkdownTicketRepository.ts` (rename, create writes)
- `shared/services/MarkdownService.ts` (direct writes, null-return scan path)
- `mcp-server/src/services/SectionManagement/SectionEditor.ts` (section edit write)
- `shared/services/ticket/TicketMutationService.ts` (read-modify-write without change check)
- `shared/services/ProjectService.ts` (discovery crawl on every command)
- `shared/utils/constants.ts` (write test on module load)
- `plugins/bb/server.ts` (CLI process per tool call)
- `shared/tests/services/release-discovery/`, `server/tests/unit/` (pre-existing failures)
- Global project registry `~/.config/markdown-ticket/projects/` (stale and leaked entries)

### Scope
- **Changes**: record each finding with evidence, priority and disposition; implement F-S1 here as a behavior-preserving refactor.
- **Unchanged**: behavior-changing fixes (F-W1–F-W5, F-C1, F-T1–F-T3, F-R1) belong to a separate bug ticket; project resolution results stay the same.

### Context
- About 150k lines of non-test source and 142k lines of tests across 7 workspaces (`git ls-files`, 2026-12-03).
- Since 2026-06-01: 196 `fix` commits vs 129 `feat` commits.
- `cloud/` is about 20k lines, about 13% of non-test source.

## 2. Decision

### Chosen Approach
Keep the TypeScript codebase and fix measured waste incrementally; no ground-up rewrite and no Rust port now.

### Rationale
- Reading and strictly parsing all 264 top-level MDT tickets (2.1 MB) directly in Bun takes 36 ms. A warm `mdt-cli ticket list` takes 0.26 s wall, before and after MDT-298.
- Two CPU profiles of `ticket list` attribute the largest shares to the project discovery crawl (about 27–33%) and module loading (about 23%). Ticket YAML parsing is about 9% after MDT-298.
- Most per-call time is avoidable work (F-S1, F-S5), not slow computation.
- A Rust core would duplicate validation, numbering and mutation rules, or require type generation for the React frontend.
- Revisit condition: if per-call agent latency still matters after F-S1–F-S3, evaluate one Rust core binary (format codec, index, watcher, CLI). It could also replace the Bun sidecar in the untracked `src-tauri/` scaffold.

## 3. Alternatives Considered

| Approach | Key Difference | Why Rejected |
|----------|---------------|--------------|
| **Incremental fixes in TypeScript** | Fix measured costs, keep one language | **ACCEPTED** - targets the measured costs directly |
| Ground-up rewrite in TypeScript | Redesign around a strict format and one in-memory index | Same outcomes reachable incrementally without replacing about 290k lines of source and tests |
| Rust core binary | Codec, index, watcher and CLI in Rust; React frontend kept | Deferred until F-S1–F-S3 are measured; adds a second language |
| Full Rust port | Server and tools in Rust | Frontend remains TypeScript; domain contracts would be duplicated |

## 4. Findings Register

Priority: P1 = data loss or correctness risk; P2 = measurable cost or recurring failure; P3 = hygiene or input to later decisions.

### File Safety

| ID | Finding | Evidence | Priority | Disposition |
|----|---------|----------|----------|-------------|
| F-W1 | Rename writes the new file, then deletes the old one. A crash between the two leaves two files with the same key, the state reported as "ticket is ambiguous". | `MarkdownTicketRepository.ts:142-143` | P1 | MDT-300 |
| F-W2 | Create, section edits and `writeMarkdownFile` write the target file directly instead of temp file then rename. | `MarkdownTicketRepository.ts:95,113`; `SectionEditor.ts:71` → `MarkdownService.ts:182`; `MarkdownService.ts:147` | P2 | MDT-300 |
| F-W3 | Writers read, modify and write with no check that the file changed in between. A board drag-drop and an agent attribute update at the same moment silently lose one change. | `TicketMutationService.ts:284` (`persistCRAttrs`) and other mutation paths | P1 | MDT-300 |
| F-W4 | Legacy-frontmatter warnings are printed to stderr on every CLI command for every affected ticket in the project, not only the ticket requested: `ticket get MDT-299` prints 23 stderr lines, `ticket list` 57 (JSON stdout stays clean). The web UI shows nothing, and there is no repair command. Scan of 580 tickets in 26 local ticket directories: 38 fail strict YAML (31 fixable by quoting one-line values, 7 need manual repair); 42 read with a warning. | MDT-298 verification scan and CLI runs, 2026-12-06 | P2 | MDT-300 |
| F-W5 | A file without a frontmatter block is dropped from ticket lists with no error. | `MarkdownService.ts:70-71` returns `null`; `MarkdownService.ts:285` skips it | P2 | MDT-300 |
| F-W6 | Relationship fields (`relatedTickets`, `dependsOn`, `blocks`) are comma strings while `refs` is a YAML array; `relatedTickets: 210` was read as a number before MDT-298 coerced it. | MDT-192 | P2 | Existing: MDT-192 |
| F-W7 | Agents can edit ticket files directly, the other main source of malformed frontmatter. | MDT-209 | P2 | Existing: MDT-209 |
| F-W8 | MDT-298 consequences: the first write re-serializes the whole frontmatter (one-time formatting diff, e.g. `["a","b"]` → `["a", "b"]`); multi-line legacy values are joined into one line; comments inside a broken legacy entry are lost; rename-based writes break hard links and need a writable directory. | MDT-298 self-review | — | Accepted in MDT-298 |

### Speed

Baseline: warm `mdt-cli ticket list` 0.26 s wall, `ticket get` 0.27 s wall (3 runs each, 2026-12-03 and 2026-12-06).

| ID | Finding | Evidence | Priority | Disposition |
|----|---------|----------|----------|-------------|
| F-S1 | Every CLI command crawls discovery search paths for `.mdt-config.toml`. `resolveCurrentProject` calls `getAllProjects(true)`, which bypasses the project cache. Largest single share of `ticket list` time. | `ProjectService.ts:209`, `:164`; `bun --cpu-prof-md` profiles | P2 | Done here: no crawl for a registered project, about 20 ms saved per removed crawl ([result](MDT-299/result.md)) |
| F-S2 | Module loading is about 23% of profiled `ticket list` time. | Same profiles | P3 | Accepted: a `ticket list` takes about 0.15–0.25 s. Revisit with a compiled CLI if that becomes a problem |
| F-S3 | BB native tools start a new `mdt-cli` process for every call, so each agent tool call pays full startup and discovery. | `plugins/bb/server.ts:19`, `:62` | P2 | Accepted: F-S1 removed the discovery part; process startup remains. Revisit with F-S2 |
| F-S4 | The server re-scans ticket files on every list request; there is no in-memory index, and the file watcher only feeds SSE. | `ProjectService.ts:312` → `MarkdownService.scanMarkdownFiles` | P3 | Accepted: parsing all tickets takes about 36 ms, too little to justify an index that can go stale |
| F-S5 | Each command performs a config-directory write test (creates and deletes `.write-test`) at module load, including read-only commands. | `constants.ts:47` | P3 | Accepted: the test is small and decides the CONFIG_DIR fallback. MDT-300 made it safe for concurrent processes |
| F-S6 | The built frontend main chunk is 1.95 MB. | `dist/assets/index-*.js` | P3 | Accepted: MDT is normally served locally, so load time is not dominated by download |

### Test Health (pre-existing)

| ID | Finding | Evidence | Priority | Disposition |
|----|---------|----------|----------|-------------|
| F-T1 | Three release-discovery suites use `bun:test`, but Jest also collects them and fails type-checking. Under `bun test` 38/39 pass; the failure is a multi-process timing test. | `shared/tests/services/release-discovery/{discovery,policy,boundaries}.test.ts` | P2 | MDT-300 |
| F-T2 | 4 server failures: pins/favorites adapters (expected message "Unknown project in pin set", received "Invalid request input"; `writeState` not called with `{ pins: [] }`) and DEV log batch handling. Reproduced at `51fa480b`, so they predate MDT-298; causes are MDT-197 and MDT-277 contract changes (commit `1933a391`). | `server/tests/unit/DevLogBatch.boundaries.test.ts`, `Phase23.boundaries.test.ts`, `Phase23.compatibility.test.ts` (last changed `d76b9b9c`, MDT-266) | P2 | MDT-300 |
| F-T3 | `bun run check:boundaries` exits 1 with 32 findings in cloud-sync, pins, apiAuth and MCP HTTP code. | MDT-298 verification run | P3 | MDT-300 |

### Registry Hygiene

| ID | Finding | Evidence | Priority | Disposition |
|----|---------|----------|----------|-------------|
| F-R1 | 16 of 22 global registry entries point to missing paths. 10 are test or temp leftovers (`/private/tmp/*`, OS temp `mdt-test-*`, `server/asdf`, a nested `1/1/1/...` path), which suggests tests or manual runs write to the real registry. 6 are moved or deleted projects, including `markdown-ticket.toml` pointing to the deleted worktree `markdown-ticket-mdt-278-settings`. | `~/.config/markdown-ticket/projects/*.toml`, 2026-12-06 | P2 | MDT-300 |

### Ticket Creation

| ID | Finding | Evidence | Priority | Disposition |
|----|---------|----------|----------|-------------|
| F-C1 | A canonical multi-word type with a priority (`Technical Debt/medium`) is silently ignored: the token contains a space, so it is not parsed as a `Type/priority` marker, and the ticket gets the default type `Feature Enhancement` with no error. `debt/medium` and `Technical Debt` work. Contradicts the MDT-263 rule that unknown explicit type/priority tokens are rejected. The native `mdt_ticket_create` `type` field documents the `Type[/priority]` marker, so it is exposed there. Observed while creating this ticket. | `parseCreateTokens(['Technical Debt/medium', 'Triage findings', 'slug-x'])` → `type: Feature Enhancement`; `cli/src/commands/create.ts:108` | P2 | MDT-300 |

### Architecture Notes

| ID | Finding | Evidence | Priority | Disposition |
|----|---------|----------|----------|-------------|
| F-A1 | No shared in-memory ticket index; CLI, server, MCP and the BB plugin each re-read and re-parse files. | F-S3, F-S4 | P3 | Accepted with F-S4 |
| F-A2 | Server state lives in per-hook instances: three `useProjectManager` instances each fetched and handled SSE events; the incident was fixed by request dedupe, not by a single store. | `incidents/2026-06-05-sse-reconnect-cascade.md` | P3 | Accepted: the incident is fixed; revisit if duplicate event handling returns |
| F-A3 | `cli` and `server` consume `shared/dist`, so shared changes are invisible until `bun run build:shared`. | Profile frames under `shared/dist/`; `AGENTS.md` | P3 | Accepted: documented in `AGENTS.md`; `dev:full` builds shared code first |
| F-A4 | 58 configuration settings across 5 exposure classes; a dedicated tool is needed to locate them. | `bun run inspect:config --summary` | P3 | Accepted: `inspect:config` locates settings, and MDT-278 shows each setting's scope |

## 5. Acceptance Criteria

### Functional
- [x] Every F-* row has a disposition: follow-up ticket key, existing ticket key, accepted, or won't fix with reason
- [x] MDT-300 covers F-W1–F-W5, F-C1, F-T1–F-T3 and F-R1; the remaining CLI per-call cost items (F-S2, F-S3, F-S5) have a disposition
- [x] F-S1: a command run inside a registered project resolves it without crawling discovery search paths, with the same resolution result and registry writes as before
- [x] F-T2 is confirmed pre-existing or attributed by running the three suites at `51fa480b`
- [x] The Rust decision and its revisit condition stay recorded in Section 2

### Non-Functional
- [x] Each follow-up ticket carries its finding's evidence and baseline (e.g. `ticket list` 0.26 s wall)

### Testing
- Manual: re-run the commands in Section 6 when a follow-up closes, and update its baseline

## 6. Verification

### By CR Type
- **Technical Debt**: every F-* row has a recorded disposition, and the follow-up keys are filled into the Disposition column

### Evidence Commands
- Wall time: `/usr/bin/time -p cli/bin/mdt-cli ticket list` (warm, 3 runs)
- Profile: `bun --cpu-prof-md --cpu-prof-dir=<dir> src/index.ts ticket list`, run from `cli/`
- Legacy frontmatter: strict `yaml` `parseDocument` over each local project's tickets directory
- Server failures: `bun run --cwd server jest DevLogBatch Phase23`
- Registry: check each `path` in `~/.config/markdown-ticket/projects/*.toml` exists
