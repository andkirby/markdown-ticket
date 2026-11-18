# MDT-290 — trustworthy gate derivation and bounded reconciliation

**Maturity: investigated proposal; implementation is not authorized or READY.**
Source baseline: `ceca1786e96beb121df8c5d9bace7d5001c1f873`. Preparation changes
this artifact only. MDT-260/266 remain completed; their results are historical
evidence, not instructions to rewrite their completed deliveries.
Root subsequently committed the two primary tickets at `f84f1305`; its diff from
the source baseline contains those ticket files only.

## Target outcome

A maintainer can distinguish an actual new unchecked input from a harmless
adapter move, and CI can reject both an unchecked input and a stale exception.
Unused-export reports describe the real application graph. Full OpenAPI checks
accept the documented HTTP contract without changing that contract.

Before: `trackRequest((req,res) => save(req.body))` produces **zero** scanner
sites, while `const raw: unknown = JSON.parse(text)` is reported as a typed
decoder violation. Twenty-eight other diagnostics keep the gate permanently red.
After: the wrapped raw read fails at its route/owner identity; an opaque unknown
remains opaque, while a subsequent unchecked cast to `Config` still fails.
Moving a route or changing a delegate cannot borrow an old exception. Separately,
a real config 500 body `{ error: "Failed to apply configuration change" }` remains
valid without inventing a new `message` field merely to satisfy documentation.

Deliver this as one moderate gate-integrity outcome with three internal lanes
(boundary proof, export graph, API derivation), followed by one combined review.

## Current authorities, callers and lifetimes

| Concern | Actual authority and call flow | Preserve |
| --- | --- | --- |
| Boundary diagnostics | `package.json` check/test scripts → `scripts/check-boundary-validation.ts` → authored production files, finite `decoders`, exact `legacy` identities → `compareManifest`; `.github/workflows/boundary-validation.yml` runs it in CI | One scanner, exact count/file/function/expression/delegate matching, stale-record rejection, negative fixtures; no generic taint-analysis promise |
| Request admission | Server `trackRequest`/requestWork; MCP HTTP `WorkGroup.run`, auth/origin/rate/session owners | Scanner changes identify syntax; they must not move admission, disposal or authentication. MCP protocol envelope remains transport-owned; tool schemas remain in `defineTool`/registry |
| Pins | `createPinRouter.requireVisibleProject` → `ProjectAccess.ensureProjectVisible` → bound `PinController` → canonical `PinInputSchema`/query parsing → `PinStateService` | Generic 404 for hidden projects, malformed-request outcomes/order, project reconciliation, tolerant empty fallback, best-effort legacy seed and retained backup |
| Persisted recovery | `CloudOperationJournal` create/recovery callers; bounded reads, digest/identity checks, live/dead-owner verification, token-qualified release and terminal proof | No journal replay, lock steal, archive or deletion during investigation. Do not tighten old metadata grammar accidentally or alter the conservative fallback/partial archive behavior |
| Release metadata | Runtime-owned `ReleaseDiscoveryService` → `fetchRelease`/`ReleaseStore`; provider timer/abort/body limits; bounded store/lease schemas | Existing provider deadlines, stream cancellation, storage fallback, same-host lease and stop ownership |
| Reference/staged input | `referenceOperands` validates a decoded string array; `ticketContext` extracts regex-qualified scalar fields from read-only Git snapshots | Existing string-array acceptance and quoted-scalar grammar/errors, no config-dir creation or index writes |
| Knip | `.knip.json` + package main/exports/plugins → workspace graph; application/tests/CLI/shared consumers | Runtime application entries must be reachable; an export report is not evidence that its implementation is dead |
| OpenAPI | `server/modules/config/router.ts` JSDoc + `server/openapi/{config,schemas}.ts` → swagger-jsdoc → `server/scripts/generate-openapi.ts` → YAML | JSDoc/shared definitions are authored truth; YAML is derived. Runtime controller/error middleware own HTTP behavior. MDT-111 owns broader error unification |

Relevant contracts read: `scripts/AGENTS.md`, `server/docs/ARCHITECTURE.md`,
`shared/ARCHITECTURE.md`, MCP guide, MDT-258 boundary design/phase results,
MDT-260 result including its **incorrect dead-export deletion and repair**,
MDT-266 module inventory, and the cloud recovery/release owner documents.

## Complete current boundary inventory

Reused evidence: `/tmp/mdt-refactor-list-evidence/boundary-final.log` and
`boundary-comparison.json`: baseline using the corrected scanner **28**, candidate
**28**, identical remaining errors. The accepted accent maintenance delegate is
separately registered; it is not one of these failures.

New read-only `checkWorkspace` execution confirms **16 unvalidated identities +
12 stale identities**. An identity with count 2 is still one diagnostic.
Numbers below enumerate every diagnostic in log order; grouped pairs are not
permission to regenerate an inventory.

| ID | Exact site identity / expression | Source-backed classification and proposed handling |
| --- | --- | --- |
| B01 | `mcp-server/src/transports/http.ts`, `createHttpTransportApp/app.post("/mcp")/work.run()`, delegation `getCallerIdentity(req)` | Authenticated protocol transport owner, new nested work lifetime; reidentify its existing exact exception with owner proof, not generic wrapper flattening. Source :171–178 and caller identity use inside the admitted action |
| B02 | Same function, request-read `data = req.body` | Existing raw JSON-RPC transport envelope, subsequently dispatched through MCP/tool validation. Pair with B18; retain a narrow protocol exception, do not replace protocol semantics with an Express application DTO |
| B03 | `server/modules/tickets/pins.ts`, `createPinRouter/requireVisibleProject`, delegation `projectAccess.ensureProjectVisible(projectId, req, res)` | Genuine newly unregistered visibility delegation to the existing auth owner; not arbitrary application logic. Audit private/missing/read-only cases before an exact owner exception; do not refactor auth to reduce a count |
| B04 | Same function, request-read `projectId = query.data.projectId ?? z.object({projectId:z.string().min(1)}).safeParse(req.body ?? {}).data?.projectId` | Genuine canonical request-ingress gap despite an inline shape check. Use a direct canonical `parseRequest` consumption of a narrow reference-extraction envelope, preserving query precedence and existing visibility-before-full-body-validation order. Do not baseline the raw read |
| B05 | `server/services/PinStateService.ts`, `PinStateService/readStateWithMigration`, decoder `JSON.parse(content)`, **count 2** | Both reads feed canonical `parsePinStateOrDefault`, which consumes safeParse output and returns `{pins:[]}` on invalid data. File :111–147 and domain-contracts app-config/validation.ts:108 prove the fallback. Recognize this exact imported tolerant parser with alias/shadow fixtures; do not make it throw or drop the second migration read |
| B06 | `shared/services/cloud-sync/operation-journal.ts`, `CloudOperationJournal/acquireLock`, decoder-cast `JSON.parse(previous) as {pid?:unknown}` | Existing PID-reader expression changed after bounded-byte acquisition. :428–466 validates positive safe integer PID, proves dead owner and rereads unchanged bytes under reclaim guard before unlink. Remove blind object assertion with unknown/object/member narrowing; account for the surviving decoder explicitly |
| B07 | Same function, decoder `JSON.parse(previous)` | Paired with B06/B23/B24. This is not permission to treat every lock JSON as valid; preserve unverifiable-owner conflict and changed-lock rejection |
| B08 | Same file, `CloudOperationJournal/archiveTerminal/run`, decoder-cast `JSON.parse(decisionBytes.toString('utf8')) as Record<string,unknown>` | Newly unregistered persisted decision consumption. :185–257 checks disposition, every submitted identity field, archived digest/operation and terminal proof before cleanup. Replace assertion by unknown/record narrowing; retain conservative conflict/partial-archive behavior |
| B09 | Same function, decoder `JSON.parse(decisionBytes.toString('utf8'))` | Same reviewed receipt boundary as B08; an exact finite syntax/shape decoder registration needs a fixture proving malformed/mismatched decisions cannot delete active bytes. A successful JSON parse alone is insufficient |
| B10 | Same file, `CloudOperationJournal/withFileLock`, decoder-cast `JSON.parse(bytes.toString('utf8')) as {token?:string}` | Newly unregistered release reader. :355–370 deletes only a matching token and ignores unverifiable/replaced locks. Narrow unknown members without making missing old metadata fatal to unrelated read-only operations |
| B11 | Same function, decoder `JSON.parse(bytes.toString('utf8'))` | Pair with B10; preserve token ownership and finally-release behavior. Explicit decoder proof, not a file-wide skip |
| B12 | Same file, `inspectLock`, decoder `JSON.parse(bytes.toString('utf8'))` | Intentional partial/unknown reader: :545–574 returns unverifiable for malformed bytes, narrows PID and validates optional createdAt before exposing it. Register that precise diagnostic fallback; a strict complete lock schema would change inspection compatibility |
| B13 | Same file, `parseOperation`, decoder `JSON.parse(bytes.toString('utf8'))` | Already validated: :535–541 consumes `PendingOperationFileSchema.safeParse` success and verifies cloudProjectId. Prefer the equivalent existing `try { Schema.parse(...) } catch { return null }` pattern so the scanner can prove consumption. Do not bless arbitrary ignored safeParse calls |
| B14 | `shared/services/release-discovery/store.ts`, `ReleaseStore/read`, decoder-cast `raw: unknown = JSON.parse(new TextDecoder(...).decode(...))` | Scanner false positive: syntax-only unknown return; bounded/O_NOFOLLOW reader closes its handle, and control/cache/lease callers consume their own schemas. Exclude exact unknown annotation from trusted-type promotion, retaining global checks for later narrowing-by-cast |
| B15 | `shared/services/ticket/referenceMutations.ts`, `referenceOperands`, decoder-cast `parsed: unknown = JSON.parse(value)` | Same false positive. Array.isArray plus every-element string check precedes return; invalid input throws. Do not remove its validation or add an ignore |
| B16 | `shared/services/ticket/staged-validation.ts`, `ticketContext`, decoder-cast `JSON.parse(quoted[1]!) as string` | Real typed assertion, but input is already a regex-qualified quoted JSON string (:97–105). Replace assertion with decoded unknown + explicit string guard, preserving malformed-scalar error and read-only Git semantics; no new parser framework |
| B17 | MCP old `createHttpTransportApp/app.post("/mcp")`, delegation `getCallerIdentity(req)` | Stale counterpart of B01; replace only this reviewed nesting identity |
| B18 | Same old MCP function, request-read `data = req.body` | Stale counterpart of B02 |
| B19 | `server/modules/tickets/pins.ts`, `createPinRouter/router.get("/")`, delegation `pinController.getPinState(req,res)` | Obsolete forwarding arrow: current route binds the controller under trackRequest. Remove only this vanished router delegation; controller ingress and new visibility helper remain checked |
| B20 | Same file, `createPinRouter/router.put("/")`, delegation `pinController.putPinState(req,res)` | Same bound-handler migration as B19 |
| B21 | `server/modules/search/router.ts`, `createSearchRouter/router.post("/")`, delegation `searchController.search(req,res)` | **Not safely removable yet.** Current untyped tracked callback is invisible to request-symbol discovery; restoring discovery must restore this exact owned delegation. Controller still canonically parses UnifiedSearchRequestSchema |
| B22 | `server/services/PinStateService.ts`, `PinStateService/readState`, decoder `JSON.parse(content)` | Replaced by B05's two migration-aware, tolerant validated reads; retire after parser recognition and migration fixtures, not by deleting the old row alone |
| B23 | Journal `CloudOperationJournal/acquireLock`, decoder-cast `JSON.parse(await readFile(lockPath,'utf8')) as {pid?:unknown}` | Old unbounded-expression spelling replaced by B06; retain bounded-byte ownership proof rather than restoring old source |
| B24 | Same function, decoder `JSON.parse(await readFile(lockPath,'utf8'))` | Paired old spelling for B07 |
| B25 | `server/modules/config/router.ts`, `createConfigRouter/router.get("/selectors")`, delegation `(await bindAdapters(req,res))?.getSelectors(req,res)` | Untyped tracked callback blind spot, not vanished ownership; restore binding discovery before adjudicating spelling/count |
| B26 | Same GET function, delegation `bindAdapters(req,res)` | Same blind spot; existing bindAdapters directly parses the optional project reference and captures adapter/side-effect identity |
| B27 | Same file, `createConfigRouter/router.patch("/")`, delegation `(await bindAdapters(req,res))?.patchConfig(req,res)` | Same blind spot; controller remains canonical input parser |
| B28 | Same PATCH function, delegation `bindAdapters(req,res)` | Same blind spot; keep route/context request lifetimes and exact owner identity |

“Newly unregistered” does not mean demonstrated unsafe runtime behavior. The
journal readers already have meaningful guards; no corrupt-file replay or lock
exploit is claimed or executed here. Current `checkWorkspace` verifies decoder
metadata is nonempty, fixture paths exist and decoder syntax is present; it does
not execute those fixtures or prove arbitrary parser/fallback strings. Behavioral
proof therefore belongs in the actual owner fixtures, with their CI invocation
made explicit rather than treating registry prose as validation.

### Scanner defects newly demonstrated without source mutation

`scanSources` request binding discovery only identifies direct route callbacks,
typed Request parameters or named conventional functions. Corrected
`functionIdentity` recognizes canonical trackRequest nesting, but does not cause
an **untyped callback's parameter** to become a request symbol. Existing wrapper
fixtures at `scripts/check-boundary-validation.test.ts:48` all annotate `Request`.

Executed virtual inputs at `server/routes/fixture.ts`:

```ts
router.post('/x', (req,res) => save(req.body)) // one request-read
// With canonically imported trackRequest:
router.post('/x', trackRequest((req: Request,res) => save(req.body))) // one
router.post('/x', trackRequest((req,res) => save(req.body))) // ZERO: defect
```

Executed opaque-input comparison: both `const raw: unknown = JSON.parse(text)`
and `const raw: Config = JSON.parse(text)` currently produce decoder-cast.
The former has not crossed a trusted-type boundary. Fix recognition narrowly;
`any`, decoded aliases later asserted as Config, shadowed helpers and unregistered
registered-file parser calls must continue failing.

## Knip: live code versus unused export

New `knip --trace-export` runs report no named imports for `validETag` and
`CRFileContent`; repository-wide symbol search agrees. This is **not dead-code
proof**:

- `provider.ts:40` calls validETag during real fetchRelease; the runtime service
  calls fetchRelease at `ReleaseDiscoveryService.ts:236`. Keep the function and
  validation. Only its export visibility is a candidate.
- `SectionRepository.ts:27/:36` uses CRFileContent for source snapshots.
  SectionEditor/SectionService call readCR and consume its inferred result. Keep
  the interface and class method contract; do not delete either implementation.
- Debugging the actual MCP analysis shows package-main source mapping includes
  `mcp-server/src/index.ts`, despite its config's test entry list. Adding all
  `src/**/*.ts` as entries would mask unused-code detection, not fix a missing
  graph root. No `.knip.json` change is currently justified.
- Shared's broad `services/*` package export makes subpaths technically
  addressable. No repo consumer imports validETag, but external-consumer absence
  is unproved. Root must affirm these are internal implementation exports before
  demoting export keywords. If intentionally supported, model that precise
  public entry instead; never add an ignore just to silence it.

Preferred conditional repair: remove **only `export`**, retaining local function
and interface, after the public-contract decision and shared/CLI/server/MCP
consumer builds. MDT-260's documented false dead-export removal is the direct
counterexample to deleting implementations from a Knip report.

## OpenAPI: two independent mismatches

New read-only swagger-jsdoc projection confirms both JSDoc and YAML put
`$ref: '#/components/schemas/Error500'` directly in the response slot
(`modules/config/router.ts:128/:185`). A Schema Object is not a Response Object.
Wrapping it in `components.responses.ServerError` alone would still be wrong:
`schemas.ts:602` requires both error and message, whereas ConfigController emits
**error only** at :91/:136.

New isolated HTTP characterization used the real ConfigController/Express with
in-memory adapters (GET injected serialization failure, PATCH injected write
failure). Both returned 500 with exactly these bodies:

```json
{"error":"Failed to read configuration selectors"}
{"error":"Failed to apply configuration change"}
```

The GET scope-read loop intentionally absorbs individual read failures, so an
unavailable scope is not itself a GET 500; keep that distinction in fixtures.
PATCH write success plus side-effect failure remains a 200 with an explicit
side-effect report. Adapter-binding failures forwarded to common middleware
retain that middleware's envelope; a route response schema can allow optional
message without requiring it.

Preferred smallest fix: two valid route-local Response Objects with description,
JSON content and a schema requiring error, optionally describing message. Keep
the shared generic Error500 schema and actual runtime bodies unchanged. Do not
standardize every controller under MDT-111 inside this delivery.

The generator already has one source and fixed yaml.dump settings; it always
writes server/openapi.yaml. Add a narrow non-mutating output/check seam for
validation, not a second generator. Validate the full generated document and
checked-in snapshot, and compare the two owned operations semantically. A full
regeneration previously exposed unrelated snapshot drift; stop for root review
of any non-owned semantic changes rather than automatically accepting them or
claiming full-source parity from two passing paths.

## Recommended patterns and alternatives

| Choice | Concrete benefit / cost |
| --- | --- |
| Extend the existing canonical wrapper-symbol recognizer to binding discovery | Fixes real false negatives while retaining alias/shadow/moved-route checks; small compiler-AST fixture expansion |
| Explicit unknown-to-validated promotion | Removes false positives without treating syntax decoding as validation. A finite canonical tolerant-parser recognizer covers pins; guarded safeParse is not globally trusted |
| Exact evidence ledger for legacy persisted readers | Preserves partial diagnostics/lock/recovery behavior. Each surviving syntax-only reader needs caller validation/fallback + executable fixture; never blanket manifest regeneration |
| Reuse direct throwing schema parse inside existing try/catch where equivalent | Makes journal operation proof deterministic without control-flow-analysis machinery or changing null-on-invalid outcome |
| Export visibility correction after graph/public-contract audit | Keeps live helpers and inferred snapshot types; avoids new broad entries/ignores |
| Response/schema separation and one derived documentation source | Fixes document validity while matching actual HTTP bodies; no API error redesign |
| Blanket baseline generation / src-as-entry / ignore expansion | Rejected: would conceal both the newly demonstrated blind spot and genuinely unregistered sites |
| New general compiler controller/data-flow framework or journal store | Rejected: disproportionate, alters owners and makes fixtures less legible |
| Defer everything | Leaves a demonstrated request-read blind spot and permanently noisy CI; only broader journal schemas/full API redesign should defer |

## Proposed exact mutation intent for later implementation

Required modifications:

- `scripts/check-boundary-validation.ts`, `scripts/check-boundary-validation.test.ts`,
  `scripts/boundary-validation-legacy.json`.
- `server/modules/tickets/pins.ts` (narrow extraction; no auth owner changes),
  `server/tests/api/pins.test.ts` (ordering/privacy/invalid-body cases).
- `shared/services/cloud-sync/operation-journal.ts`,
  `shared/services/cloud-sync/__tests__/operation-journal.test.ts`,
  `shared/services/cloud-sync/__tests__/recovery.test.ts` (only the enumerated
  decoding/narrowing seam and compatibility fixtures; never operational state).
- `shared/services/ticket/staged-validation.ts` and existing
  `cli/tests/e2e/ticket/validate.spec.ts` (:140 already exercises quoted scalars).
  If pure decoder characterization is needed, create
  `shared/services/ticket/__tests__/staged-validation.test.ts`; no such file exists
  today, so it is not a pre-existing modification target.
- `server/modules/config/router.ts`, `server/openapi.yaml`,
  `server/tests/api/config-openapi.test.ts`, `server/tests/api/config-api.test.ts`,
  `server/scripts/generate-openapi.ts` (safe output/parity seam).
- `.github/workflows/boundary-validation.yml`: add the existing full OpenAPI
  validation lane once source/snapshot checks are reliable; invoke the bounded
  owner fixtures used to justify affected decoder/request exceptions, or name the
  existing CI job that actually invokes them. File existence is not a test run.

Conditional modifications after root's public-export decision:
`shared/services/release-discovery/provider.ts` and
`mcp-server/src/services/SectionManagement/SectionRepository.ts` (export demotion
only). No `.knip.json` change, package/dependency change, runtime file deletion or
new journal service is proposed. Existing store/reference sources need no change
for their unknown annotations.

Permanent documentation impact: **UPDATE_REQUIRED**, not implementation evidence
yet. Add one compact `scripts/QUALITY_GATES.md` for executable scope, opaque versus
trusted values, exact-exception review and source/generated validation. Link it
from `scripts/AGENTS.md` and the existing enforcement section of
`server/docs/ARCHITECTURE.md`; do not copy tool semantics into historical
MDT-258/260/266 results. No product/API format spec changes are needed.

## One delivery, baselines and acceptance

1. Pin source/manifest counts and public entry graph; commit characterization
   fixtures for untyped canonical wrappers, opaque unknown and real typed escapes
   **before** fixing the scanner. Keep all current negative fixtures.
2. Correct binding/promotion recognition; rescan the entire supported production
   scope. Restored visibility may expose more sites. Classify every new identity,
   never silently replace the baseline with actual output.
3. Resolve B01–B28 with a before/after identity ledger. For opaque journal readers,
   use existing unknown/member guards or one small local JSON-record narrowing
   helper if useful; no helper-count target. Surviving exact syntax-reader records
   must cite conservative fallback/ownership fixtures. Remove blind assertions;
   do not invent stricter persisted formats merely to reduce exceptions.
4. Resolve the two export visibility findings after explicit public-surface review;
   run real consuming package builds. Repair the two response descriptions and
   derive their YAML through the canonical generator.
5. Run final gates sequentially; independently inject a forbidden read, wrong
   imported delegate, typed decoder escape, moved/stale/count-changed exception,
   unused internal export and malformed response fixture. Each must fail its
   owning checker while compatible input/500 bodies remain unchanged.

| Ticket acceptance | Required proof |
| --- | --- |
| PREP-1/2/3 | This complete diagnostic inventory, ownership map, reproduced blind spot, alternatives and explicit export/ordering decisions |
| AC-1 | `bun run check:boundaries`; `bun run test:boundaries`; positive and negative wrapper/decoder fixtures; no blanket growth |
| AC-2 | `bun run knip`; cross-workspace builds/public imports and trace evidence; no new broad ignore/entry |
| AC-3 | `bun run --cwd server openapi:validate`; full generated-spec validation; focused config API/OpenAPI response tests, plus unchanged accent case |
| AC-4 | Per-site ledger, affected server/shared/MCP Jest suites, root/package TypeScript and ESLint, module/decoder gates, doc checks and snapshot diff review |

Relevant failure fixtures include pins private-project 404 versus body 400,
malformed/legacy pin files with failed seed writes, live/dead/replaced/unreadable
locks, corrupt receipt/digest/proof, rejected replay and partial archives, missing
release files versus invalid caches, malformed reference arrays, quoted staged
scalars, 500 bodies and post-write side-effect reports. Tests use shared/test-lib
or virtual source maps and disposable input, never real journals/credentials.
Measure scanner scan time/site counts and finite registry size; evaluate the
checker with its fixtures together. No runtime performance claim is needed.

## Evidence executed here versus reused

New: `bun run test:boundaries` **50 pass / 104 assertions**, exit 0; the virtual
scanner contrasts above; read-only checkWorkspace summary (**89 identities / 93
occurrences / 28 errors**); two Knip export traces
(exit 0 tracing, **not** a green Knip gate); MCP main-entry debug trace; pure
swaggerSpec/YAML response inspection; two isolated real-controller HTTP failure
requests. No browser/full-suite run, build, dependency installation or source
mutation was performed.

Reused, not rerun: final 28-error comparison and two Knip failures from the root
logs; earlier full OpenAPI failure/additive-accent validation from MDT-278's
storage result. Full standalone CLI validation, consuming builds and complete
affected baselines remain implementation prerequisites.

## Decisions, stops and retained debt

- Root must decide validETag's supported public-export status before export
  demotion; repository absence of imports does not prove external absence.
- Approve the pin reference-extraction contract only after its old status/visibility
  ordering is characterized. If canonical full-body parsing changes private 404
  into 400, stop and redesign the narrow projection, not authorization.
- No historical shrink-only promise is bypassed: any new surviving exact legacy
  decoder/delegate entry requires its own reason, fallback, fixture and old/new
  ledger. If green requires ignoring unchecked sites, stop. If schema work would
  alter journal compatibility, split/re-plan the trust-boundary change.
- Scope/AC clarification recommended: explicitly include the scanner false-negative
  fixtures and distinguish unused **export visibility** from dead implementation.
  AC-3 must require valid Response Objects **and** runtime-body compatibility.
- Wider general taint analysis, all API error unification, complete unrelated YAML
  semantic drift, broad ignore burn-down, provider behavior and recovery redesign
  remain excluded. MDT-248 work and completed tickets stay untouched.

## Root preparation review — 2026-11-18

**PASS for preparation; not an implementation acceptance.** Root independently
reran the existing boundary fixtures: **50 pass / 104 assertions**. At `68de3c37`,
read-only `checkWorkspace` still reports **89 identities / 93 occurrences /
28 errors**; the intervening production change is confined to MDT-248 pin drag.
Virtual scanner inputs independently reproduce the direct/typed callback read
versus invisible untyped canonical callback, and the unknown/Config annotation
false-positive pair. The existing boundary design explicitly distinguishes
syntax-only unknown from decoded-to-trusted promotion.

Source review confirms both live helper/type uses, the broad shared service
subpath export, the two invalid response references and both controller error-only
bodies. No new HTTP probe or public-consumer proof is claimed by root. The
primary AC now distinguishes supported exports from internal export visibility,
and requires valid Response Objects plus runtime compatibility. Keep the export
decision conditional: a green local import search cannot settle a supported
external contract. The per-site pin visibility/body ordering tests and full
affected implementation baselines are still required before production edits.
