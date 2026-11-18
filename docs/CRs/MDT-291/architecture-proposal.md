# MDT-291 — one project form authority with qualified work

**Maturity: source-backed proposal with reproduced defects; not implementation
READY.** Production remains unchanged. Source baseline is `ceca1786`; the later
`f84f1305` commit registers the two proposal tickets only. No browser lane,
package output, reader/MDT-248 source or permanent owner document was changed.

## Concrete target outcome

A user can create a project, edit the project explicitly chosen in Settings, or
browse a folder without another request or render replacing their intent.
Maintainers change draft decisions, lookup lifecycle or submission feedback in
one cohesive owner for each concern, while the existing server remains the
validation, filesystem and mutation authority.

Actual before/after examples:

- Before: type `/old`, then `/new`; an old successful lookup finishes last and
  paints `/new` green. After: only `/new`'s current lookup can change its status.
- Before: close folder A, reopen at B; B loads, then A's old response replaces the
  listing and selected folder. After: the retired opening cannot publish into B.
- Before: edit Alpha, submit, close and open Beta; Alpha's response opens Beta's
  success UI and its Done button calls Beta's completion callback. After: the
  admitted request stays Alpha's operation, global reconciliation uses its
  captured outcome, and no result/timer closes or reports success in Beta.
- Before: a new object containing the same edit data clears an unsaved description.
  After: ordinary parent renders preserve the draft; only an explicit new form
  session/target or approved reset replaces it.

This is one complete create/edit/folder-selection delivery. Four small seams
below are internal tasks, not separate products or tickets. RED scores justify
looking here; the demonstrated identity/lifetime failures justify doing work.

## Actual production owners and call flow

| Concern | Current production owner / source | Contract to preserve |
| --- | --- | --- |
| Entry and project choice | `ProjectRouteHandler` menu handlers and `ProjectOverlays.tsx:132–168`; empty-project `RedirectToCurrentProject.tsx:385–399` | Root route/catalog/capability owners choose whether a form exists and which project it edits; no form-owned project selection/navigation |
| Settings edit target | `SettingsWorkspace/index.tsx:167–170` sends its chosen Project; `useSettingsIntent.projectEditorTarget`; route handler :474–483; overlays :117 | Captured Settings target is independent of originating reader/selected project. Keep this authority; do not replace it with whatever project is currently visible |
| Draft and dirty/errors | `hooks/useProjectForm.ts` | Sole form draft. Current UI fields are name/code/path/crsPath/description/repositoryUrl/global-only; domain edit DTO is input, not another editable store |
| Validation/code policy | Browser-safe `@mdt/shared/tools/ProjectValidator`; node extension and domain contracts `project/input.ts` at HTTP ingress | Keep validators/normalization and backend validation; frontend path status is advisory. Do not recreate schemas or portable rules in a form controller |
| Advisory path checks | `usePathResolution.ts:17–61` → authenticated POST `/api/filesystem/exists` → SystemService.checkDirectory | Server authorizes/expands paths and returns integer existence/discovery flags. Hook returns false/false/original path on failure; it has local loading state, **no frontend path cache** |
| Folder selection | FormField owns browse visibility and forwards a selected string; FolderBrowserModal owns listing/current selection/click interpretation | Single-click selects, rapid second click navigates; selecting a folder updates the existing form draft, not a second path store |
| Directory contents | GET `/api/directories` → SystemController.getSystemDirectories → authorizeFilesystemPath → shared ProjectFileSystemService (:510–539) | Existing allowed roots, hidden-file filtering, sort and error statuses. No new filesystem authority or client cache. Shared catalog caching remains ProjectService/ProjectCacheService |
| Create | AddProjectModal :158–180 → POST `/api/projects/create` → ProjectController :104 → RegisterProjectInputSchema → shared ProjectManager.createProject | Existing payload including createProjectPath=true/globalOnly; duplicate code/path checks; registry/local/auto-discovery strategies, config/counter/gitignore ownership; watcher supplies creation notification |
| Metadata edit | Modal :126–155 → PUT `/api/projects/{captured code}/update` → controller :128–218 → shared project mutation owner | Editable payload is name/description/repository. Server also accepts active but this UI does not expose it. Code/path/tickets remain locked; no identity/location migration |
| Notifications/refresh | Modal emits existing `project:changed` after update; parent `onProjectCreated` currently combines acknowledgement, close and refresh | Preserve existing event/catalog owners and captured operation identity. Do not move watchers/catalog cache into the form or add an alternate application store |

Server update resolves the project by stable ID or code, validates editable values,
calls the existing canonical project-file writer and reloads the catalog. Ordinary
registry/local updates retain their existing ordering. Creation may perform
several local writes; there is no cross-file transaction/automatic rollback.
An I/O failure or lost response can mean partial or completed persistence, not
proof of “nothing happened.” Do not add automatic create/update retries.

## Current behavior and demonstrated defects

These are **new source-unchanged characterizations**, using actual hooks/components,
Happy DOM and in-memory fetch responses. No live server, filesystem project,
credential, browser or output build was used. They are manual deterministic
probes, not a committed regression suite or a green implementation baseline.

| ID | Observation / evidence | Status |
| --- | --- | --- |
| D1 | Modal :76–103 clears only an already-created timeout. `checkPath(...).then` can schedule a new timeout after cleanup. Probe: `/new false` before old completion → `/new true` after `/old` succeeds; actual input's green-border state changes | Reproduced stale promise completion, not just source suspicion |
| D2 | FolderBrowserModal :52–108 has no open/request qualification; finally always clears loading. Probe: close pending A/reopen B; header `/B` → `/A` after late A directory response | Reproduced stale listing and selection after reopen |
| D3 | Modal :119–196 captures request data but writes shared UI flags after arbitrary delay; :198–205 owns an uncancelled 3-second callback. Probe: request `/api/projects/AAA/update`, reopen Beta, resolve Alpha; Beta displays success and Done invokes Beta's completion callback once | Reproduced cross-editor completion; timer-after-reopen is a source-confirmed additional risk needing its own regression |
| D4 | useProjectForm :157–194 compares editProject object reference, schedules reset and clears errors; overlays :160 constructs that object inline. Probe: description `unsaved`, dirty=true; rerender with equal-value fresh object → description `old`, dirty=false | Reproduced draft loss under an ordinary parent render |
| D5 | UI generator :72–76 returns first ten alphanumerics; shared ProjectValidator :153 returns up to five initials. Probe for “Alpha Project”: UI `ALPHAPROJE`, canonical `AP`; shared validator accepts only 2–5 | Verified policy drift; adopting canonical suggestion is an explicit behavior correction, not a silent extraction |
| D6 | `resetForm` is returned by useProjectForm but never consumed by modal. Confirm-discard :114–116 only calls onClose; Create Another :208–211 only hides success. The form hook receives no isOpen | Source-confirmed missing reset transition; exact desired reopen/discard/Create Another policy needs owner decision and formal characterization |
| D7 | Current create HTTP request happens **before** “Confirm Project Creation” appears (:169–180); confirmation Cancel does not undo it. Confirm shows success and starts the 3-second parent callback; Done may close before the timer later invokes callbacks | Source-confirmed post-write acknowledgement, despite confirmation wording. Do not move the write across that boundary without explicit product/API authorization |
| D8 | Folder “home fallback” :69–83 retries the **same expanded path**, not home. usePathResolution catches network/403/500 into advisory false flags. Discovery GET data is written only to unused `_discoveryPaths` | Verified current semantics/debt; no new fallback/error/cache policy should be smuggled into the refactor |

Further characterization is still missing for path failure after close/unmount,
rapid A→B→A navigation, old finally clearing newer loading, same-project external
metadata changes while dirty, rejected submissions, uncertain/partially persisted
requests, refresh failure, access downgrade/regrant and timer/Done deduplication.
The source is unchanged, so these cannot be described as corrected or proven safe.

## Documentation conflict requiring root's decision

`docs/design/surfaces/project-edit-form.spec.md` begins by locking identity and
filesystem fields; its composition, editable-fields table, extension notes and
mockups agree. Existing `tests/e2e/project/management.spec.ts:140–144` explicitly
asserts readonly code/path/tickets and no browse button. The later “Guarded
project identity/path operations (MDT-168)” section advertises guarded badges,
change actions and applyGuardedConfig integration which the UI does not contain.
It also lists active among editable metadata although this surface has no active
control. Backend support for a guarded service method is not a delivered migration UI.

**Preferred bounded decision:** preserve current locked fields and metadata-only
payload; reconcile the later section as unavailable/deferred operation-specific
capability, linking the canonical exposure owner. Do not implement code/path/
tickets migration, add active, or reinterpret normal update as guarded mutation.
Root must record that decision before permanent owner edits or implementation.

There is no current project-create surface spec in `docs/design/surfaces/`.
Creation acknowledgement/discard/reset semantics therefore need a small explicit
contract before they can arbitrate behavior corrections.

## Recommended target ownership and interfaces

### 1. Retain useProjectForm; give it a small pure decision core

Create `projectFormModel.ts` with the existing UI draft type and small functions:

```ts
initialDraft(mode, capturedEditData)
isDraftDirty(draft, initialSnapshot)
updateDraft(draft, field, value)
validateDraft(draft) // delegates to ProjectValidator; no replacement schemas
buildProjectCommand(mode, draft, capturedIdentity)
```

`useProjectForm` remains the sole mutable draft/error owner. Its initial snapshot
is comparison evidence for one open session, not a second draft/cache. Replace
reference-driven reset with explicit opening/target/reset identity. Preserve
dirty user edits across equal-value or same-target parent renders. Do not schedule
an unqualified deferred synchronization merely to satisfy an effect lint rule.
Keep validation's existing field messages and server normalization ownership;
current validateForm ignores normalized payloads and the server normalizes them.

The editing caller can pass `editProjectId={projectToEdit.id}` separately from the
existing domain edit DTO; the hook receives open state and this stable target
identity. The form captures DTO values for the opening, not their object address.
Do not modify ProjectEditFormData or infer an ID by interchanging ID/code
namespaces. The update URL continues using the captured code under its current
API contract. Create openings use their own monotonically retired local token.

Recommended same-target policy: freeze the opening edit snapshot while dirty;
new open/explicit discard reloads the latest target. A pristine form may accept a
new same-target snapshot only under a documented decision. There is no backend
revision/CAS API here; do not promise external edit conflict detection.

Reuse canonical code suggestion only after root authorizes D5's behavior change.
Preserve when auto-generation triggers and manual-code ownership unless separately
decided; fixing length does not authorize a new live-code-generation UX.

### 2. Qualify advisory path status, retain usePathResolution

Create `hooks/useProjectPathStatus.ts` to consume existing `checkPath` and own only
the form's pathExists/isInDiscovery/loading projection. Key each result by opening
generation, captured target, input path and capability/access generation. Retire
before scheduling **and** before publishing timer results; cleanup clears owned
timers. A stale rejection/finally cannot clear a current result/loading state.

No new path resolver, cache or filesystem policy. The existing hook is called by
this modal and the folder browser; preserve its input/output and fallback.
Transport abort can be a later additive optimization if an existing signal seam
is sufficient; correctness comes from identity checks, not from assuming abort
undoes a request. Do not change usePathResolution's overlapping isLoading semantics
for all consumers under an unrelated extraction.

### 3. One folder acquisition/selection resource

Create `hooks/useFolderBrowserResource.ts` and move the existing listing/loading/
selected-path acquisition state there as one picker concern. Interface:

```ts
{ listing, loading, selectedPath, select(path), navigate(path) }
```

Each open, initialPath change, navigation and close has a generation/request ID;
only the newest active response can set listing, default selection or loading.
The existing component retains row/click interpretation and calls the resource's
commands; FormField retains browse visibility and writes the chosen string through
its current onFolderSelect/onChange path. There is one folder selection owner
and one form path owner, joined by that explicit commit, not mirrored stores.
Characterize the existing same-path retry before changing it. Keep current server
expansion/root authorization and directory filtering, rather than synthesizing
home or calculating permitted roots in the browser.

### 4. A narrow submission outcome owner, not a large form controller

Create `hooks/useProjectSubmission.ts` for one captured validated command,
isSubmitting/acknowledgement/success/error state, admitted response and owned
success timer. Minimal conceptual outcomes:

```ts
type SubmissionOutcome =
  | { kind: 'created' | 'updated'; command: CapturedCommand; project?: Project }
  | { kind: 'rejected'; command: CapturedCommand; error: unknown }
  | { kind: 'uncertain'; command: CapturedCommand; error: unknown }
```

Actual types should derive from existing input/Project contracts. This is a UI
operation result, not a second backend service or new persisted state model.
Keep current URLs/payloads and capture code/target/draft at admission. A new open,
target, close or capability generation retires UI publication; the request may
still persist. Old success/rejection/timer must not set Beta's state, alert its
user, reset its isSubmitting or close it. One acknowledgement/Done must not fire
the callback again through an outstanding 3-second timer. No automatic retry for
unknown network/5xx outcome or multi-file partial creation.

**Parent integration decision:** current `onProjectCreated` combines refresh and
close, so invoking it for a retired operation can close a new editor, while simply
dropping every known write outcome can miss global reconciliation. Prefer explicit
parent-owned `onPersisted(outcome)` (existing catalog refresh/event policy) and
session-qualified `onFinished()` (acknowledgement/close). Update the two actual
callers, not an application-wide event/controller framework. The existing
project:changed event must carry captured Alpha identity; creation watcher
notification remains server-owned. A privilege downgrade must not cause an old
outcome to probe owner endpoints; auth/session reconciliation remains authoritative.

Root must approve callback/refresh timing versus current acknowledgement timing.
If timing preservation is strict, keep live acknowledgement behavior and define
departed-success reconciliation explicitly through existing parent/event owners
before implementation. Do not hide this consequential choice in a hook rename.

## Alternatives and local precedents

| Direction | Why / cost |
| --- | --- |
| Recommended pure decisions + two acquisition resources + captured command | Directly addresses D1–D4 with independently testable responsibilities; existing useProjectForm/draft and shared validators remain authoritative. Four seams are justified by different lifetimes, not filenames |
| Keep all files, add only generation guards | Smallest D1/D2 fix, reasonable first characterization slice; leaves submit/dialog/timer and reference-driven draft resets coupled, so insufficient for the complete requested outcome |
| One useProjectController returning every field/dialog/path/action | Moves coupling and broad effect dependencies behind a wide interface; harder to reason about a folder request versus an admitted write. Rejected |
| Generic form framework/global session store | Adds dependencies, another authority and migrations; no demonstrated need. Rejected |
| Existing Documents useDocumentConfiguration / usePathSelection patterns | Useful request/current-intent and captured-project precedent, not a reusable base class. Adapt their identity principle, not their feature-specific save semantics |
| Settings scalar session | Demonstrates access generation and confirmed versus pending outcomes. Do not reuse its coalescing/retry engine for project create/update commands |
| Defer | Avoids churn but retains four reproduced user-visible defects; defer migration UI, new filesystem cache/fallback and broad style work instead |

## Proposed exact paths for later implementation

Modify production:

- `frontend/src/components/AddProjectModal/AddProjectModal.tsx`.
- `frontend/src/components/AddProjectModal/hooks/useProjectForm.ts`.
- `frontend/src/components/AddProjectModal/components/FolderBrowserModal.tsx`.
- `frontend/src/components/AddProjectModal/components/FormField.tsx` (browse/reset
  integration only; preserve DOM/classes/controls).
- `frontend/src/components/routes/ProjectOverlays.tsx` (explicit captured edit
  identity/opening input; callback split if approved).
- `frontend/src/components/RedirectToCurrentProject.tsx` (the second real create
  caller's outcome integration if callback split is approved).

Create production:

- `frontend/src/components/AddProjectModal/projectFormModel.ts`.
- `frontend/src/components/AddProjectModal/hooks/useProjectPathStatus.ts`.
- `frontend/src/components/AddProjectModal/hooks/useFolderBrowserResource.ts`.
- `frontend/src/components/AddProjectModal/hooks/useProjectSubmission.ts`.

No production deletion or backend/domain/validator/path-resolver/cache mutation is
currently proposed. Do not modify SettingsModal drag/editor/CSS or MDT-248 files.
Do not add an identity/path migration API/UI.

Create native tests colocated at
`AddProjectModal.lifecycle.test.tsx`, `projectFormModel.test.ts`,
`hooks/useProjectForm.test.tsx`, `hooks/useProjectPathStatus.test.tsx`,
`hooks/useFolderBrowserResource.test.tsx`, and
`hooks/useProjectSubmission.test.tsx` under that feature. Modify existing
`tests/e2e/project/management.spec.ts`, `tests/e2e/settings/workspace.spec.ts` and
`tests/e2e/utils/selectors.ts` only for the specified project flow. Keep every
old assertion. Extend the existing Settings selected-project edit test and a
focused ProjectOverlays integration case only if the captured input/callback
boundary actually changes; no duplicate Settings presentation implementation.

Permanent documentation impact: **UPDATE_REQUIRED + explicit owner conflict**.
After the field-lock decision, update
`docs/design/surfaces/project-edit-form.spec.md` (and its mockups only if visible
behavior is intentionally changed). Add minimal
`docs/design/surfaces/project-create-form.spec.md` for currently undocumented
acknowledgement/reset behavior. After verified implementation, add one
`docs/architecture/project-setup-architecture.md` naming these owners/lifetimes,
and link it from the existing captured-editor section of
`docs/architecture/frontend-routes-architecture.md`. Preserve the global modal,
auth and project/worktree owners; do not duplicate their policies.

## Outcome-based delivery and acceptance

1. Decide locked-fields documentation, snapshot/reset rules, code-suggestion
   correction and persisted-versus-finished callback semantics. Root records
   changes to preservation scope before implementation.
2. Establish a fresh scoped baseline and commit deterministic D1–D4 tests red on
   unchanged source; characterize D3's timer/Done and D6/D7 before choosing UX.
   Test both caller integrations and actual Settings-selected project identity.
3. Implement the smallest corrections in the existing owners. Introduce the
   pure core and resource/command seams only where consumed; no provisional
   helpers or double draft. Validate each seam before the next integration.
4. Reconcile current docs against the final source; compare **all changed and
   extracted production/test files**, then run combined acceptance under root's
   serialized build/browser lane. One delivery, no ticket per helper.

| Acceptance | Baseline and candidate proof |
| --- | --- |
| PREP-1/2/3 | Current owner/caller and partial-outcome map; four actual reproductions; decisions above; no implementation-ready claim |
| AC-1 | Pure core immutable decisions; sole useProjectForm draft; dependency check prevents pure core I/O and reverse owner imports; real caller wiring |
| AC-2 | Deferred path A/B/A, close/reopen/unmount, old failure/finally, folder selection/navigation ordering, admitted submit and timer after target/access changes; zero retired UI callbacks |
| AC-3 | Existing ProjectValidator/domain/server tests; exact create/update body and URL, locked fields, global-only strategy, captured Settings target, event identity and refresh/callback count/order; partial/uncertain responses never auto-retry |
| AC-4 | Focused native tests, all existing project management cases, Settings project-B Edit while reader remains A, auth read-only/locked/local-owner cases; full frontend and appropriate builds/types/lint/graph/fixtures under root |
| AC-5 | Same ts-metrics config across hosts + all extractions + tests; new modules outside RED; report remaining RED honestly; owner-doc and selector checks |

Specific failure cases: empty/invalid fields with exact messages; server 400/403/
404/500; missing versus denied path; repeated/superseded folder lookup; draft
changes while submitting; same-target metadata rerender; dirty discard/Keep Editing;
create acknowledgement Cancel after persistence; double Done versus timer; refresh
failure after a successful write; create-another reset; capability loss/regrant.
Captured requests may finish; no test should pretend browser cancellation undoes
an admitted backend mutation. No cross-file transaction or CAS claim.

Metrics reused from root's final source scan: AddProjectModal MI17.17/CC23/CoC54,
useProjectForm 29.70/17/51, FolderBrowserModal 25.22/21/55; all RED.
Also include FormField 29.15/18/41 and usePathResolution 46.93/4/8, even if the
latter remains unchanged, to make ownership displacement visible. The full
existing five-file context is CC83/CoC209. New helper thresholds alone are not
success; reduced coupling and the failure/lifetime tests are the acceptance.
Measure pending request/timer counts and exact callback/event counts rather than
claiming performance from fewer lines.

## Executed and reused evidence

New manual native probes used `bun -` with GlobalRegistrator, dynamically imported
React Testing Library, actual production hooks/components and mocked global fetch:

1. `renderHook(useProjectForm(true,A))`; change description; rerender with `{...A}`;
   settle the existing 0ms synchronization. Observed `unsaved,true → old,false`.
   The same probe prints UI versus canonical code suggestion.
2. Render the actual AddProjectModal under AuthSessionContext; defer `/old` path
   response, enter `/new` and settle its false response, then finish `/old` true.
   Observed `/new,false → /new,true` for its actual path-status border.
3. Render actual FolderBrowserModal; defer directories A, close/reopen at B, let
   B settle, then resolve A. Header output `/B → /A`.
4. Render edit Alpha, defer real update URL through mocked transport, close/reopen
   Beta, settle form synchronization, finish Alpha. Observed Beta name before
   response, success dialog after it, and Beta callback count **1** after Done.

All probes exited 0 and cleaned up their DOM. They intentionally demonstrate bad
current behavior; exit 0 is not a passing regression test. No source file,
temporary test file, output build or real API was needed.

Reused: root `/tmp/mdt-refactor-list-evidence/frontend-final.log` reports
**1,586 pass / 3,684 assertions / 164 files**; the final browser log reports
117 pass plus two MDT-248 failures, but **does not run project/management.spec.ts**.
Existing Settings test :366 verifies only that the selected project is passed to
the callback, not the full edit/reopen/write journey. Search found no existing
colocated AddProjectModal/useProjectForm/FolderBrowser/usePathResolution tests.
Full project browser baseline, access-lifetime matrix and new committed native
characterizations remain unexecuted prerequisites. No readiness is inferred from
unrelated broad green checks.

## Root decisions and stop/re-plan conditions

- Preserve locked identity/path/tickets fields and reconcile the guarded-controls
  claim; otherwise scope becomes a separate migration feature and must stop.
- Approve opening-snapshot/dirty discard/reopen/Create Another policy; recommend
  explicit discard resets and dirty same-target renders never overwrite edits.
- Approve canonical code suggestion as a distinct behavior correction, or retain
  the old suggestion and record its limitation rather than silently changing it.
- Approve persisted-outcome versus UI-acknowledgement callback split/timing and
  generation checks. If current event/callback contract cannot support departed
  reconciliation, resolve that before writing the submission owner.
- Keep the post-write creation acknowledgement unless a separately approved
  product decision moves confirmation before persistence. Do not imply Cancel
  undoes a project that already exists.
- Stop if implementing safety requires backend rollback/idempotency, new path
  policy/cache or guarded migration; those exceed this preservation delivery.
- Primary AC-2 is well motivated by reproduced bugs. Clarify AC-3 to separate
  retained validation/API/event **ownership** from deliberately approved reset,
  suggestion and refresh-timing corrections. Add explicit once-only timer/Done
  and uncertain-write acceptance. No new child tickets are needed for helpers.

Retained debt: current CSS/layout, unused discovery display fetch, same-path
directory retry, advisory false-on-network-error, metadata active omission,
external file conflicts, cross-process writes and global catalog refresh policy
are not automatically redesigned. MDT-248 and unrelated Board/STYLING/ideas work
remain outside this assignment.

## Root preparation review — 2026-11-18

**PASS for preparation; not implementation READY.** Root independently reproduced
D4 against the actual hook: `unsaved / dirty=true` becomes `old / dirty=false`
after an equal-value DTO rerender. The same probe confirms `ALPHAPROJE` versus
canonical `AP`. Source review confirms the inline overlay DTO, the unqualified
path/folder completions, current callback/timer coupling and post-write creation
acknowledgement. D1–D3 remain the investigator's executed native reproductions;
root did not repeat those probes or a project-management browser baseline.

Root's preservation constraint is to retain the delivered read-only identity,
path and tickets controls. Reconcile the guarded-controls promise as deferred
capability during implementation; do not erase the backend's separate guarded
contract or add an active control. The primary ticket now explicitly names D1–D4
as corrections, rather than claiming every observable behavior is preserved.

Recommended remaining contract choices: one opening snapshot, unchanged dirty
draft on same-target renders, explicit discard/reopen/Create Another reset,
canonical suggestion with its existing trigger, captured persisted reconciliation
and once-only session completion. Record exact callback timing and post-write
acknowledgement copy before implementation. These recommendations do not authorize
production changes or imply Cancel rolls back persistence.

Keep the proposed modules small: validation and command decisions belong in the
pure core only where they remove actual coupling; do not extract a one-line field
spread merely to populate a model API. Resource/session qualification is local to
this feature and reuses the existing auth identity; it is not a new lifecycle
framework. Fresh full frontend verification is now **1,591 pass / 3,711 assertions /
165 files**, and Reader/Settings **61/61**; those MDT-248 checks still do not
substitute for the missing project-management baseline and access matrix.
