# Native local build identity architecture

## Overview

Use a build manifest and dependency injection, not a version service or runtime Git lookup. One pure contract describes each artifact; build tooling captures provenance and every consumer freezes its own snapshot. Publication, update discovery, replacement and Docker remain outside this ticket.

## Reviewed decisions

1. `domain-contracts/src/build-identity.ts` owns a strict schema: schemaVersion, component, release version or null, full commit or null, source (release/development/unknown), dirty state or null, and build ID or null. Release means a clean exact stable version tag; it does not assert cryptographic publisher trust. Ambiguous tags are development; absent/unreadable provenance is unknown. Package versions are never provenance.
2. `shared/utils/buildIdentity.node.ts` owns build-only Git capture and manifest reading. `shared/utils/buildIdentity.ts` owns pure unknown/label helpers. A build gets a fresh UUID; different consumer builds have different IDs even at one commit. Runtime reads one validated manifest once, relative to its executable/module, and never calls Git or the network. Missing/malformed/wrong-component manifests become unknown.
3. `scripts/write-build-identity.ts` is a thin build adapter. Server, CLI and MCP build scripts emit a manifest beside compiled entrypoints after compilation; Vite embeds its own captured identity in the frontend bundle. Root build explicitly includes CLI. Source launchers keep their existing behavior and report unknown when no matching source artifact manifest exists, rather than borrowing a stale dist manifest.
4. The executable injects backend identity through `createApplication` into the system router; `/api/system/build` is owner-only under the existing auth policy. Existing public health/status output remains unchanged. Owner-only Settings Advanced shows the frontend's embedded identity and the backend snapshot; readers do not mount the fetching component. This is diagnostics only, without update checking or mismatch/reload behavior.
5. CLI exposes `version --json/--yaml` through existing structured output plus a human formatter; `--version` uses the captured label. MCP advertises that label and a read-only `mdt://build-identity` JSON resource through both transports. Stdio stdout remains MCP-only; HTTP retains its existing /mcp authorization boundary. MCP public health does not expose identity.

## Fit and owners

- Existing: `server/server.ts` is the executable boundary; `server/app.ts` composes without listening; `server/modules/system/router.ts` owns diagnostics; `server/security/accessPolicy.ts` owns reader restrictions.
- Existing: `frontend/vite.config.ts` owns compile-time defines; `SettingsModal.tsx` already has an owner capability and Advanced section. Its new child uses existing semantic classes and authFetch.
- Existing: CLI commander registration/formatting/structured output remain presentation-only. Business provenance logic stays shared.
- Existing: MCP stdio uses the SDK resource handlers; HTTP manually dispatches protocol methods. Both consume one shared local resource adapter and the same startup snapshot.
- Proposed runtime paths: `domain-contracts/src/build-identity.ts`, `shared/utils/buildIdentity.ts`, `shared/utils/buildIdentity.node.ts`, `frontend/src/config/buildIdentity.ts`, `frontend/src/components/SettingsModal/BuildIdentityInfo.tsx`, `cli/src/buildIdentity.ts`, `cli/src/commands/version.ts`, `mcp-server/src/transports/buildIdentity.ts`.
- Proposed tooling/tests: `scripts/write-build-identity.ts`, `scripts/build-identity.test.ts`, `server/tests/api/build-identity.test.ts`, `scripts/probe-build-identity.ts`, `tests/e2e/settings/build-identity.spec.ts`. Test helpers are not imported by production.

## Critical flows

- Build: native build command → shared Git capture in repository root → strict contract → compiled artifact manifest, or Vite inline define. Failed provenance lookup produces explicit unknown, never a package fallback. No user-controlled shell string is evaluated.
- Backend: executable resolves adjacent manifest → validated frozen identity → application option → protected system route. Replacing disk files does not mutate a running application's snapshot.
- Frontend: Vite define → frozen browser identity → owner-only Settings child → authFetch protected backend identity → distinct component diagnostics. No implicit equality of per-component build IDs.
- CLI/MCP: each executable resolves its own adjacent artifact → frozen identity → existing presentation/protocol transport. Runtime cwd and project detection do not choose provenance.

## Program design

```typescript
type BuildIdentity = Readonly<{
  schemaVersion: 1
  component: 'frontend' | 'backend' | 'cli' | 'mcp'
  version: string | null
  commit: string | null
  source: 'release' | 'development' | 'unknown'
  dirty: boolean | null
  buildId: string | null
}>
// Contract types are inferred from the canonical schema in implementation.
captureBuildIdentity(component: BuildIdentity['component'], repoRoot: string): BuildIdentity
readBuildIdentity(location: URL, component: BuildIdentity['component']): BuildIdentity
unknownBuildIdentity(component: BuildIdentity['component']): BuildIdentity
buildIdentityVersion(identity: BuildIdentity): string
```

- Reject extra fields, inconsistent release/development/unknown states and malformed SHA/version/UUID data. Runtime data never contains file paths, env variables or credentials.
- Stable exact tags accept a single optional leading v and numeric SemVer without leading zeroes. Prerelease tags do not claim a stable release. Multiple stable versions on one commit do not arbitrarily pick a winner.
- Least-confident seam: Node ESM manifest paths and SDK resource initialization. Prove both against actual compiled consumers, including startup from another cwd and resource calls without Git/network. A failing proof returns the design here before implementation broadens the scope.
- Rollback is removal of the additive diagnostics/manifest wiring; no persistent ticket/config data is migrated.

## Invariants and extension rule

- Exactly one shape owner and one provenance-capture owner; transport code never copies Git parsing.
- No runtime Git/network calls, stale cwd-based identity, public operational diagnostics, stdout banners, server restarts or Docker work.
- Existing source launchers remain source launchers; unknown is preferable to misreporting a compiled artifact they did not load.
- Future discovery consumes this contract. Release publication remains independently owned by MDT-276.

## Architecture review

- Clean-build prerequisite discovered during execution: six frontend consumers and one colocated test import the retired `@mdt/shared/models/SubDocument` module, which does not exist in the tracked baseline. Its canonical type is already exported by `@mdt/domain-contracts`. Correct only those type imports in a separate prerequisite commit, rather than restore a compatibility shim. This does not change data shape or runtime behavior; re-establish the feature verification baseline afterward. Knip also lacks the actual `server/server.ts` executable entry, leaving it and its documentation adapter falsely unused; declare that entry rather than suppressing findings.

- Reviewed against current source, auth policy, build scripts, SDK resource support and dirty-worktree baseline before implementation.
- Alternatives rejected: per-request git describe (wrong running artifact); package versions (placeholders); one shared runtime manifest (different consumers can remain stale); generated tracked source constants (builds dirty source); new version-service abstraction (no concrete payoff).
- User authorized autonomous architecture/implementation and scoped commits. No additional product choice is needed for this additive local diagnostic feature; final ticket closure remains a separate user review.
