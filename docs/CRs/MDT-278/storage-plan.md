# MDT-278 backend storage prerequisite plan

Mode: Execute. Baseline: `5e0619b75470f508f29a0caec489ca605ab338a8`.
Authorized by the support task and coordinator `thr_xxy5ta2w6v`; shared checkout,
unrelated dirty UI/design/ideas work preserved; no delegates, staging or commits.

## Evidence and decision

READY for the separately authorized concurrency correction and additive accent
operation. This is a reliability fix required before Settings autosave, with
behavior preservation for existing operations rather than a claim that fixing
lost updates leaves concurrent behavior unchanged.

- Existing server baseline: 13 suites / 77 tests passed, exit 0. Jest emitted its
  existing one-second open-handle warning and subsequently exited normally.
- Shared ConfigManager baseline: 1 suite / 16 tests passed, exit 0 (configured
  forceExit). Commands are recorded in `storage-result.md`.
- Deterministic reproducer: `bun run --cwd server jest --runInBand tests/services/config/adapters/StorageCoordination.test.ts`
  failed 2/2 tests, exit 1. Synchronous filesystem snapshots wrapped in promises
  force two independent instances to read identical bytes before atomic writes.
  Final global/user files each lost one unrelated mutation.

## Owner map and design

Read repository instructions, docs/SKILLS.md, docs/PRE_IMPLEMENT.md,
mdt-refactor, controlled-refactor Execute/evidence/documentation references,
server/CLAUDE.md, server/docs/ARCHITECTURE.md, shared/CLAUDE.md,
shared/ARCHITECTURE.md, domain-contracts/AGENTS.md,
docs/architecture/{runtime-configuration-architecture,preference-storage-architecture,toml-operations,auth-and-sharing-architecture}.md,
shared/test-lib/write-tests-guide.md and accepted settings.architecture-proposal.md.

Writer search over server/shared/CLI/MCP establishes:

| Resource | Existing participants |
| --- | --- |
| CONFIG_DIR/user.toml | UserConfigStorageAdapter (including scalar/pin consumers) |
| CONFIG_DIR/config.toml | GlobalConfigStorageAdapter and shared/tools/config-cli.ts ConfigManager |
| CONFIG_DIR/project-selector.json | SystemService.writeSelectorState and the additive accent mutation |

ProjectConfigService reads global config but its mutations target different
project/registry files. Those synchronous contracts are excluded. Searches found
no existing config resource coordinator. Cloud journals/leases have different
resource, process and recovery ownership and are unsuitable for this queue.

Add one small shared config-specific queue keyed by absolute normalized resource
path with existing parent directory symlinks resolved, including missing child
directories. Acquire before read and hold through mutate/validate/merge and atomic
replace. Share at module scope across instances, remove settled tails and release
on failure. Different resource keys proceed independently. ConfigManager.set uses
its existing read/parse/write policy inside that same queue; standalone writeConfig
remains a replacement but participates in ordering. No recursive queue acquisition.

This is **in-process only**; no cross-process/CLI process/editor exclusion,
compare-and-swap, file-watch conflict detection or multi-file transaction.
File symlink/hard-link aliases and changing directory aliases during an operation
are not additional locking contracts. No new dependency or generic framework.

Add `PATCH /api/config/selector/accent` with strict
`{ projectCode, accent: '#rrggbb' | null }`. Reuse canonical ProjectCodeSchema and
SelectorAccentSchema. Null removes only the accent field. Reload/sanitize latest
selector state under the queue; preserve current favorites/count/timestamps and
other projects. Return `{ success: true, selectorState }`. Existing GET and POST
retain compatibility; POST keeps whole-state replacement semantics. Preserve
owner-only prefix authorization, maintenance gating and awaited trackRequest.

## Mutation intent (exact production paths)

Modify:

- server/services/config/adapters/UserConfigStorageAdapter.ts
- server/services/config/adapters/GlobalConfigStorageAdapter.ts
- server/modules/system/SystemService.ts
- server/modules/system/router.ts
- shared/tools/config-cli.ts

Create:

- shared/utils/configWriteCoordinator.ts
- server/services/config/selectorAccentMutation.ts (strict transport schema/type)

No production deletions. Do not modify frontend, root packages/dependencies/locks,
Settings design drafts, other tickets, startup/drain/auth policy or project-file
writers.

Native tests/support: create server/tests/services/config/adapters/StorageCoordination.test.ts,
server/tests/services/config/SelectorStateMutation.test.ts,
server/tests/api/selector-accent.test.ts,
server/tests/mocks/shared/utils/configWriteCoordinator.ts;
extend shared/tools/__tests__/config-cli.test.ts; create
shared/utils/__tests__/configWriteCoordinator.test.ts if direct queue evidence is
needed. New file-backed tests use shared/test-lib isolation.

## Documentation impact

UPDATE_REQUIRED. Root owns shared/ARCHITECTURE.md and
docs/architecture/preference-storage-architecture.md reconciliation, already
proposed before production mutation and accepted by root. This support patch owns
the unambiguous additive API reference in docs/CONFIG_USER_SPECIFICATION.md,
route JSDoc in server/modules/system/router.ts and generated server/openapi.yaml.
Only the additive operation is documented; unrelated generated drift is excluded.
Artifact writes: this plan and docs/CRs/MDT-278/storage-result.md only.

## Acceptance and verification

- S1: Same-file concurrent mutations across instances preserve both changes;
  resource identity also handles lexical/parent-symlink aliases.
- S2: Mutator, read and replace failure release queue; failed replace retains old
  bytes and cleans temporary file. Repeated setting mutations preserve order.
- S3: A blocked resource does not block user/global/other-directory resources.
- S4: ConfigManager.set/writeConfig share adapter coordination without deadlock.
- S5: Accent set/clear preserves latest favorites/count/timestamps/unrelated
  entries, normalizes hex, rejects malformed/extra fields without writes, and
  coexists with queued legacy POST replacement without changing its semantics.
- S6: Existing schemas/defaults/formats, owner/maintenance/request drain contracts
  remain supported by existing config suites and focused new API tests.
- S7: Scope matches this plan; exact API docs reflect code; root receives remaining
  architecture reconciliation and integrated-verification obligations.

Run the baseline server command again, new concurrency/failure/service/API tests,
shared config/queue suites, shared build, server build/type checks, focused package
ESLint and repository module/decoder boundary checks. Record command/count/exit
and any pre-existing failure. No live restart, deploy, push or broad test claim.
