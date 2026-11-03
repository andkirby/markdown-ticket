# Native local build identity

MDT records provenance when building each local consumer. It never substitutes the current checkout or the package's placeholder version when inspecting a running artifact.

## Build and inspect

- Run `bun run build:all` to build contracts, shared code, backend, MCP, CLI, cloud checks and frontend. A focused rebuild can use `bun run --cwd server build`, `bun run --cwd mcp-server build` or `bun run --cwd cli build` after building contracts/shared.
- Backend, CLI and MCP builds write `build-identity.json` beside their compiled entrypoints. Vite embeds frontend identity into its bundle. Generated manifests stay in ignored build output and must travel with the corresponding artifact.
- Compiled CLI: `node cli/dist/index.js version --json` (also `--yaml` or human output). `--version` prints the captured version label. These commands require no project, credentials, network or Git.
- Backend: an owner can request `GET /api/system/build` with existing owner authentication. Public `/api/health` and `/api/status` remain minimal.
- Browser: open Settings → Advanced as an owner. Build identity shows this frontend snapshot and the backend's snapshot separately. Read-only visitors do not mount the section or request its endpoint.
- MCP: initialize normally, then use `resources/list` and `resources/read` with URI `mdt://build-identity`. Both stdio and configured HTTP support this read-only JSON resource. HTTP uses the existing MCP auth policy; stdio emits no human version banner.

## Meaning and lifetime

| Field/state | Meaning |
|---|---|
| `component` | frontend, backend, cli or mcp; each reports its own artifact |
| `commit` | Full Git commit captured at build, or null when unknown |
| `version` / release | Normalized clean exact stable tag, or null; this is not proof of publisher signatures |
| development | Known source that is dirty, untagged, ahead, prerelease-tagged or has ambiguous stable tags |
| unknown | Provenance could not be determined, or the adjacent manifest is missing, invalid or for another component |
| `dirty` | Tracked/untracked source changes at capture; null when provenance is unknown |
| `buildId` | Fresh ID for this build; null if no usable artifact manifest exists |

Runtime snapshots are validated and frozen at startup, and are not refreshed when source or manifest files change. Restart a consumer to load a newly built artifact. Different consumers built from one commit can have different build IDs; compare provenance fields deliberately rather than assuming the IDs match.

Existing source launchers (`cli/bin/mdt-cli`, MCP dev commands and the native development backend) still load source. Without an adjacent source manifest they report unknown, even if `dist/` exists. This avoids falsely claiming that source execution is the last compiled build. Use the compiled launch commands when inspecting compiled identity. Git is required only to discover provenance during build; a prebuilt native runtime can run without it. Missing build metadata remains unknown and never falls back to package `1.0.0`/`0.0.0`.

## Boundaries and verification

- This feature performs no release checks, publication, installation replacement or automatic reload. Docker is out of scope.
- `bun test scripts/build-identity.test.ts` exercises disposable Git fixtures and malformed/stale manifests.
- `bun scripts/probe-build-identity.ts` probes actual compiled native processes from an unrelated temporary cwd with Git absent from PATH. It owns and removes only its disposable processes/files.
- Browser acceptance uses `bun run test:e2e -- tests/e2e/settings/build-identity.spec.ts` and the normal isolated test wrapper.
- Ticket architecture, trace and execution evidence: [MDT-270](CRs/MDT-270-local-build-identity.md).
