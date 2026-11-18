# MDT-278 backend storage prerequisite result

Status: **READY for root integration**. Backend support implementation and scoped
verification are complete. This is not a ticket-closure, full-suite, browser or
global `PATCH_READY` claim: root owns architecture reconciliation and the
pre-existing repository gates described below.

Mode: Execute. Baseline: `5e0619b75470f508f29a0caec489ca605ab338a8`.
Plan: [storage-plan.md](storage-plan.md). No staging, commit, deploy, live restart
or additional delegation. Shared checkout work outside the exact allowlist was
preserved. No package/dependency/lockfile edits.

## Implemented ownership

- `shared/utils/configWriteCoordinator.ts` owns a small module-scoped queue keyed
  by normalized absolute config resource path, resolving existing parent symlinks
  even before nested config directories exist. Each admitted callback owns
  read → mutate/validate/merge → atomic replacement. Finally releases the next
  writer and removes an idle tail. Independent resources progress independently.
- `UserConfigStorageAdapter`, `GlobalConfigStorageAdapter`, existing
  `ConfigManager.set`/`writeConfig`, and existing `SystemService` selector writes
  use that coordinator. ConfigManager's private replacement avoids recursive
  acquisition. No new store/service, dependency or generic framework was added.
- `PATCH /api/config/selector/accent` strictly accepts `{ projectCode, accent }`.
  Canonical `ProjectCodeSchema` requires 2–5 uppercase alphanumeric characters,
  starting with a letter; canonical `SelectorAccentSchema` accepts six-digit hex
  with `#` and normalizes to lowercase. Null clears the accent. Existing schema
  defaults initialize absent entries. The operation reloads/sanitizes latest
  selector state inside the queue and preserves favorites, counts, timestamps
  and unrelated entries. Response: `{ success: true, selectorState }`.
- Existing GET/POST contracts remain compatible. POST still replaces the full
  selector snapshot; it is deliberately not converted into an implicit merge.
  Settings must use the additive PATCH for accents. A later stale replacement
  POST can still replace prior state, as its existing contract permits.
- API authorization stays at the existing owner-only `/api/config` prefix.
  The route retains maintenance gating, `parseRequest`, awaited `trackRequest`,
  error mapping and request/drain ownership. No auth/runtime lifecycle source was
  changed.

The queue is **in-process only**. It does not lock another CLI/backend process or
editor, detect external conflicts, provide CAS, or transact across files. Changing
directory aliases and file symlink/hard-link aliases are not additional locking
guarantees. Parent-directory aliases tested here resolve to one resource key.

## Baseline and deterministic proof

Existing baseline, exit 0: **13 server suites / 77 tests**, zero skips.

```sh
bun run --cwd server jest --runInBand tests/services/config tests/api/selector.test.ts tests/api/config-api.test.ts tests/api/config-owner-only.test.ts tests/api/config-maintenance-policy.test.ts tests/api/config-openapi.test.ts tests/integration/config-request-context.test.ts tests/routes/config-routes-thin.test.ts tests/routes/config-side-effects.test.ts
```

Existing shared baseline, exit 0: **1 suite / 16 tests**, zero skips.

```sh
bun run --cwd shared jest --runInBand tools/__tests__/config-cli.test.ts
```

Before production mutation, this reproducer failed **2/2**, exit 1:

```sh
bun run --cwd server jest --runInBand tests/services/config/adapters/StorageCoordination.test.ts
```

Each test seeds a real TOML file and wraps synchronous filesystem snapshots in
resolved read promises. Both independent adapters therefore capture identical
bytes before either can replace the file. The final user/global file lost one of
two unrelated mutations. Those original tests pass after queue integration;
neither assertion was weakened. Later tests add blocked-replacement barriers,
failure paths, aliases and shared-writer participation.

## Final verification

Final server command, exit 0: **16 suites / 104 tests**, zero skips.

```sh
bun run --cwd server jest --runInBand tests/services/config tests/api/selector.test.ts tests/api/selector-accent.test.ts tests/api/config-api.test.ts tests/api/config-owner-only.test.ts tests/api/config-maintenance-policy.test.ts tests/api/config-openapi.test.ts tests/integration/config-request-context.test.ts tests/routes/config-routes-thin.test.ts tests/routes/config-side-effects.test.ts
```

Final shared command, exit 0: **1 suite / 18 tests**, zero skips.

```sh
bun run --cwd shared jest --runInBand --silent tools/__tests__/config-cli.test.ts
```

The combined server suite emits the same one-second open-handle warning observed
at baseline, then exits normally. Shared Jest retains its existing configured
`forceExit`. No full-suite readiness is inferred.

Builds, exit 0:

```sh
bun run --cwd shared build
bun run --cwd server build
```

Shared build completion was sent to root and the Settings teammate before their
browser work resumed. No clean or build:all was run.

Changed-file TypeScript validation, exit 0: **2 packages / 12 paths**, no failures
or skips. An initial test-only direct source import crossed server rootDir; source
review corrected it to a typed Jest `requireActual` with the package type import.

```sh
bun run validate:ts -- server/services/config/adapters/UserConfigStorageAdapter.ts server/services/config/adapters/GlobalConfigStorageAdapter.ts server/services/config/selectorAccentMutation.ts server/modules/system/SystemService.ts server/modules/system/router.ts server/tests/services/config/adapters/StorageCoordination.test.ts server/tests/services/config/SelectorStateMutation.test.ts server/tests/api/selector-accent.test.ts server/tests/mocks/shared/utils/configWriteCoordinator.ts shared/utils/configWriteCoordinator.ts shared/tools/config-cli.ts shared/tools/__tests__/config-cli.test.ts
```

Focused ESLint, exit 0 after correcting import order, indentation and statement
layout in added lines:

```sh
cd server
bunx eslint services/config/adapters/UserConfigStorageAdapter.ts services/config/adapters/GlobalConfigStorageAdapter.ts services/config/selectorAccentMutation.ts modules/system/SystemService.ts modules/system/router.ts tests/services/config/adapters/StorageCoordination.test.ts tests/services/config/SelectorStateMutation.test.ts tests/api/selector-accent.test.ts tests/mocks/shared/utils/configWriteCoordinator.ts --report-unused-disable-directives --max-warnings 0
```

```sh
cd shared
bunx eslint utils/configWriteCoordinator.ts tools/config-cli.ts tools/__tests__/config-cli.test.ts --report-unused-disable-directives --max-warnings 0
```

`bun run check:modules`: exit 0, **314 sources / 1188 resolved edges / 0
violations / 0 exact exceptions** at execution. `git diff --check --
docs/CONFIG_USER_SPECIFICATION.md server shared`: exit 0. The index was empty at
the final scoped inspection.

## Acceptance evidence

| ID | Result | Executed evidence |
| --- | --- | --- |
| S1 | PASS | StorageCoordination: two deterministic regressions, repeated values across instances, parent symlink aliases and missing nested directories |
| S2 | PASS | StorageCoordination: read/mutator/rename failure recovery, unchanged bytes and temporary-file cleanup; selector queued successor survives failed replacement; ConfigManager invalid-value failure releases successor |
| S3 | PASS | StorageCoordination: held user rename permits global and different-directory user writes to finish |
| S4 | PASS | StorageCoordination: adapter-held queue blocks ConfigManager.set and standalone writeConfig; shared ConfigManager concurrent scalar/array changes retain both intents |
| S5 | PASS | SelectorStateMutation + selector-accent API: latest-state set/clear, defaults, independent accents, legacy replacement compatibility, normalized hex, invalid/extra fields rejected without writes |
| S6 | PASS | Existing 77 tests remain green; new API checks owner success, anonymous/read-only 403, local owner mode, maintenance 404, persistence 500/retry, admission 503 and awaited drain; success response satisfies OpenAPI |
| S7 | PASS for support handoff | Production/artifacts match plan; additive API docs verified; root received exact owner-doc proposals and boundary delta; integrated acceptance remains root-owned |

## Boundary gate: exact baseline/candidate delta

`bun run check:boundaries` exits 1. Read-only `scanSources`/`compareManifest`
comparison against git `5e0619b7` found **255 baseline / 257 candidate production
TypeScript files**, **52 manifest errors at baseline and 52 at candidate**.
Only one scanner identity changed:

```text
file: server/modules/system/router.ts
function: createSystemRouter/trackRequest()
kind: request-delegation
expression: requireMaintenanceEnabled(req, res)
delegate: server/modules/system/router.ts#requireMaintenanceEnabled
baseline count: 3
candidate count: 4
```

This is the new route's intentional use of the existing maintenance owner. There
is no new unvalidated body/decoder/delegate identity. Existing exception identities
name old router callbacks while the scanner observes `trackRequest()` callbacks.
Root was sent the +1 occurrence explicitly; this support patch does not disguise
the call, weaken gating or edit the manifest beyond its authorized scope.

Reproduction of the baseline/candidate comparison (from repository root):

```sh
bun - <<'TS'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { compareManifest, scanSources } from './scripts/check-boundary-validation.ts'
const production = (file: string) => /\.ts$/.test(file) && !/\.(test|spec|d)\.ts$/.test(file) && !/(^|\/)(node_modules|dist|tests|__tests__|__mocks__|fixtures|test-lib)(\/|$)/.test(file)
const tracked = execFileSync('git', ['ls-tree', '-r', '--name-only', '5e0619b7', '--', 'server', 'shared', 'mcp-server/src', 'cli/src'], { encoding: 'utf8' }).trim().split('\n').filter(production)
const files = execFileSync('rg', ['--files', 'server', 'shared', 'mcp-server/src', 'cli/src', '-g', '*.ts'], { encoding: 'utf8' }).trim().split('\n').filter(production)
const baseline = Object.fromEntries(tracked.map(file => [file, execFileSync('git', ['show', `5e0619b7:${file}`], { encoding: 'utf8' })]))
const candidate = Object.fromEntries(files.map(file => [file, readFileSync(file, 'utf8')]))
const manifest = JSON.parse(readFileSync('scripts/boundary-validation-legacy.json', 'utf8'))
const decoders = new Set(manifest.decoders.map(entry => entry.file))
const oldSites = scanSources(baseline, decoders)
const newSites = scanSources(candidate, decoders)
const key = site => JSON.stringify([site.file, site.function, site.kind, site.expression, site.delegate])
const old = new Map(oldSites.map(site => [key(site), site.count]))
console.log(JSON.stringify({ baselineSources: tracked.length, candidateSources: files.length, baselineManifestErrors: compareManifest(oldSites, manifest.legacy).length, candidateManifestErrors: compareManifest(newSites, manifest.legacy).length, changedSites: newSites.filter(site => old.get(key(site)) !== site.count).map(site => ({ ...site, baselineCount: old.get(key(site)) ?? 0 })) }, null, 2))
TS
```

## Documentation reconciliation and limits

Updated only docs/CONFIG_USER_SPECIFICATION.md (narrow operation reference),
server/modules/system/router.ts (OpenAPI JSDoc) and server/openapi.yaml (71-line
additive path). `bun run --cwd server openapi:generate` succeeded; unrelated
pre-existing generated drift was excluded by retaining baseline content plus the
generated accent operation. Manually compared the operation fields, canonical
patterns, defaults, authorization, maintenance and failure semantics to source.

Full specification validation is already failing at baseline. These commands
both exit 1 with the same existing schema failures at
`/api/config/selectors` GET 500 and `/api/config` PATCH 500 (nested malformed
response fields):

```sh
bunx swagger-cli validate server/openapi.yaml
git show 5e0619b7:server/openapi.yaml | bunx swagger-cli validate /dev/stdin
```

The additive path validates in isolation, exit 0 (`/dev/stdin is valid`):

```sh
bun - <<'TS' | bunx swagger-cli validate /dev/stdin
import { readFileSync } from 'node:fs'
import YAML from 'js-yaml'
const spec = YAML.load(readFileSync('server/openapi.yaml', 'utf8'))
spec.paths = { '/api/config/selector/accent': spec.paths['/api/config/selector/accent'] }
process.stdout.write(YAML.dump(spec))
TS
```

Auxiliary direct validator imports could not run because the existing installed
parser's ajv-draft-04 resolution lacks `ajv/dist/core`; the cached Swagger CLI
provided the recorded baseline/candidate proof instead. No repository dependency
or lockfile changed.

Root owns the proposed additions to shared/ARCHITECTURE.md and
docs/architecture/preference-storage-architecture.md: canonical config queue
participants, read/modify/replace ordering, accent merge versus legacy snapshot
replacement, and in-process-only scope. Those proposals and the boundary delta
were sent before handoff. No Settings design draft or broader owner was edited.

## Final source review and scope

The final patch has the seven planned production paths (five modifications/two
creates), five planned native test/support paths (one modification/four
creates), three narrow API documentation surfaces, and this ticket's two storage
artifacts. The optional direct queue unit-test file was unnecessary: native writer
tests exercise the real coordinator. No production deletions or unplanned store/owner moves. No direct
runtime dependency, frontend edit, auth relaxation, lifecycle ownership change or
private per-request lock. Review confirmed coordinator cleanup after failure and
standalone replacement participation without recursive locking.

Remaining integrated obligations belong to root: reconcile the two architecture
owners, account for the maintenance gate occurrence while addressing baseline
boundary drift, and run integrated browser/overall ticket acceptance. External
process/editor concurrency and broad suite readiness remain unclaimed.
