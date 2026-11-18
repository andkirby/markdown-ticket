# Settings workspace — architecture proposal

MDT-278, 2026-11-10. **Accepted design direction; proposed module architecture, not implementation evidence.**

The user accepted a dedicated settings workspace, automatic saving of ordinary preferences, and focused editors with Apply for compound changes. Existing configuration locations, authorization and feature ownership remain unchanged.

## Ownership map

| Owner | Owns | Does not own |
| --- | --- | --- |
| [Settings spec](../../design/surfaces/settings.spec.md) | Composition, task categories, scope cues, responsive structure | Network ordering, file writes, feature validation |
| [Settings interactions](../../design/surfaces/settings.interactions.md) | Search, commit/dismissal rules, keyboard, pending/error feedback | Storage implementation, authorization policy |
| [Settings mockups](../../design/surfaces/settings.mockups.md) and current OpenPencil file | Review states and visual appearance | Executable behavior or acceptance evidence |
| This proposal | Proposed modules, interfaces, concurrency obligations and delivery gates | Current-state architecture claims |
| Existing config/domain contracts | Selector allowlist, exposure, scope, validation and defaults | Presentation labels or UI lifecycle |
| MDT-248 pin editor | Ordered list, preview, atomic list validation and reader refresh/return | Whole-settings navigation or registry rebuild |
| MDT-238 | Future unified declarative registry and generated surfaces | A prerequisite for this redesign |

Do not duplicate target behavior across these documents. A settled implementation decision belongs in the repository architecture owner only after code and verification establish it.

## Proposed composition

```mermaid
flowchart TD
    Catalog["Presentation catalog"] --> Navigation["Categories and search"]
    Catalog --> Workspace["Workspace and setting rows"]
    Navigation --> Workspace
    Workspace --> Scalar["Scalar preference session"]
    Workspace --> Editors["Focused feature editors"]
    Scalar --> Browser["Existing browser writers"]
    Scalar --> Config["Existing configuration interfaces"]
    Editors --> Features["Existing feature commands"]
    Config --> Policy["Server authorization and domain validation"]
    Features --> Policy
    Policy --> Writes["Serialized resource mutation and existing storage"]
```

Navigation selects a view. It cannot decide storage, validate a domain value, save a compound draft, grant access or refresh a reader source.

## Module seams

All names below are proposed, not files created in this work.

| Module | Small public interface | Hidden implementation |
| --- | --- | --- |
| SettingsWorkspace | Context, capability view, return intent | Layout and category/editor composition; no persistence calls |
| Settings presentation catalog | Enumerate permitted entries by stable key | Labels, description, category/order, keywords, editor and commit-policy references |
| Settings navigation | Open category/setting/editor; update query; return | URL/session intent, result restoration, focus and remembered category |
| Scalar preference session | Read/subscribe to state, change/commit candidate, retry | Confirmed vs draft vs pending state; validation delegation; ordering/coalescing; stale-response protection |
| Browser persistence adapters | Read/write an ordinary preference | Existing cookie/localStorage writers and existing notifications |
| Owner configuration adapters | Read/write a permitted setting identity | Existing config client, selector-state seam and authoritative effective response |
| Focused feature editors | Open with captured identity; Apply/Create; Cancel | Complete feature draft, domain-schema validation, explicit command and focused error state |

Use the existing `frontend/src/components/SettingsModal/` work as migration input, not another permanent Settings implementation. A proposed `components/SettingsWorkspace/` feature folder can own the shell, catalog, state module, fields, page composition and editor adapters behind one exported entrypoint. Keep existing browser writers in their current config modules. Do not create a generic form engine or a second application configuration service.

## Presentation catalog and MDT-238

The immediate catalog adds UI metadata over existing identities: label, help, category/order, bounded keywords, editor reference and commit policy. It does not redefine values, defaults, storage scope, exposure, authorization or validation schemas.

- Categories and search consume the same entries; adding a row must not require adding an unrelated search record.
- Reuse typed domain contracts for config selectors and field validation; do not infer control type from a prose string such as `Boolean.`.
- Existing browser preference modules retain their single-writer rules.
- Complex entries reference the owning feature editor; they do not turn a list, sharing operation or access grant into a generic scalar field.
- Apply capability/exposure filtering before building rows, result counts or suggestions. Server checks remain authoritative.
- This is a deliberately narrow presentation layer. MDT-238 later consolidates metadata at its canonical owner; do not start its registry rewrite, duplicate schemas, or add a database in MDT-278.

## Scope and commit policy are independent

| Commit policy | User event | Example |
| --- | --- | --- |
| Immediate | Completed toggle, checkbox or selection | Theme, badge visibility, owner-managed hover previews |
| Valid-input commit | Enter or blur after validation | Visible project count, custom color hex |
| Compound Apply | Explicit submission of complete draft | Pinned document order/labels, project visibility |
| Explicit operation | Named action and existing confirmation/form | Create access, generate invite, rotate or revoke |

An owner-managed boolean can save immediately through an authenticated API. A browser value can still require an input draft. Never choose the UI's commit policy merely from `browser` versus `user`/`global` storage.

## Identity and write coordination

Key scalar state by stable setting key, canonical resource identity, scope and project identity where relevant. Capture that identity when submitting. Changing category, query, selected project or visible editor cannot reinterpret an in-flight value.

The scalar session owns confirmed value, local candidate, submitted value, newest revision and status/error. Acknowledgement updates only the matching submitted revision; it cannot clear a newer draft. Coalesce only unsent ordinary values for the same identity. Access commands are not coalesced or retried as ordinary values.

The session outlives category/editor mounting. A successful write refreshes the same existing consumers as the current feature. On failure, preserve the attempted value, expose the confirmed effective value and allow a deliberate retry. Network exceptions cannot strand a row in Saving. Distinguish persistence success from a failed post-write refresh; retry refresh separately.

For lock/sign-out/downgrade, invalidate privileged candidates and UI results by capability generation, following the existing reader-pins pattern. Do not cancel an admitted server request by pretending it never happened. Server policy still controls the operation, and uncertain outcomes require reconciliation.

## Server prerequisite: file mutation serialization

Current `UserConfigStorageAdapter.write` and `GlobalConfigStorageAdapter.write` read a whole configuration, apply a mutator, then write a temporary file and rename it. Atomic rename protects file replacement; it does not serialize two read–modify–write operations. This is a source-derived concurrency concern, not a runtime reproduction recorded in this work.

Before enabling frequent automatic writes:

1. Serialize **read → validate/merge → atomic replace** under one canonical file resource key.
2. Share the coordinator across adapter instances and all participating server write paths; a mutex private to a per-request adapter is insufficient.
3. Merge into the latest authoritative resource, preserving unrelated keys.
4. Release the lock on every failure; retain the server's foreground request tracking and shutdown/drain ownership.
5. Verify concurrent writes to different settings in the same file, and different files, with deterministic interleaving tests.

An in-process queue does not protect against an external CLI/editor/process writing the same file. Define that limitation explicitly; add revision/conflict checks where external concurrent edits must be supported. Do not claim cross-process guarantees from a JavaScript mutex.

The personal accent path currently posts a complete selector-state object. Automatic color changes must preserve favorites, timestamps and unrelated project entries. A narrow field mutation or authoritative merge/revision contract is required if the existing whole-object request cannot guarantee that preservation. Do not silently expand this into a selector-state rewrite.

## Workspace navigation and reader lifetime

Prefer a route-backed presentation inside the existing project route host: for example, retain the original ticket/document pathname and add Settings query intent such as `settings=appearance` and an optional stable target key. This keeps the existing reader owner mounted while presenting a full-page workspace. It avoids a top-level route transition that would unmount the reader and lose its in-memory history.

- A new focused route hook owns only Settings query/category/editor/return intent. It does not own the selected reader source or rewrite unrelated query parameters.
- `App.tsx` remains a route table; `ProjectOverlays` remains props-only. Do not accumulate Settings persistence in `ProjectRouteHandler`.
- The originating reader and its focus trap are suspended/inert while Settings owns interaction; no active trap remains underneath a focused editor.
- Browser Back and the contextual Back control remove Settings intent and restore the original reader URL, pane, focus and reading position. Search-to-setting navigation stays inside Settings.
- A direct Settings URL without a live originating reader opens the workspace normally and returns to the validated project destination; do not fabricate an unseen reader history.
- Editing another project's settings changes only the captured settings resource, not the originating reader's project. Compound drafts must be resolved before switching their target.

Exact query keys and history replacement/push behavior are implementation details to settle in the route hook alongside the repository routing owner. Reader restoration is an acceptance contract, not an optional refinement.

## Delivery boundaries

1. Assemble the workspace and one presentation catalog over existing controls. Preserve authorization, entry points and the independently delivered pin editor.
2. Add the scalar session and storage-resource serialization, with deterministic tests of ordering and failure. Only then enable ordinary backend autosave.
3. Move compound changes into focused feature editors. Reuse pin validation/defaults and existing sharing/access commands.
4. Integrate route/return/focus behavior, narrow/short layouts and search aliases. Update production styleguide examples as part of runtime implementation.

No runtime code, storage schema, auth rule or server lifecycle was changed by this design revision. Active MDT-248 working changes were preserved. Production styleguide implementation and executable behavior checks remain outstanding.

## Verification gates before shipping

- Ordered writes: two settings/same file, repeated setting changes, request failure, stale response, category/project switch, external-revision conflict policy.
- Inputs: Enter+blur deduplication, partial number/hex, invalid input, composition events, non-default existing values.
- Errors: load failure never writes defaults; retry uses newest intent; write-success/refresh-failure is distinguished; no automatic replay of an uncertain grant/rotation command.
- Access: browser preferences never call owner APIs; forbidden settings are absent from navigation/search/counts; downgrade ignores late privileged results.
- Feature parity: saved accents preserve selector state; badge minimum remains; sharing URL comes from the server; raw tokens appear once; pin Apply is atomic and never changes reader selection/history.
- User journeys: finding a legacy selector via search, editing an owner setting without Save, opening/applying/cancelling each focused editor, returning to the source reader, direct Settings URL, browser Back, mobile/short viewport keyboard flows.
- Static design checks are recorded separately from these pending runtime gates.

## Source anchors

- [Frontend route architecture](../../architecture/frontend-routes-architecture.md)
- [Configuration inspection ownership](../../CONFIG_INSPECTION.md)
- [Current scalar hook](../../../frontend/src/hooks/useBackendConfig.ts), [config client](../../../frontend/src/config/configApiClient.ts)
- [Configuration application service](../../../server/services/config/ConfigApplicationService.ts), [user writer](../../../server/services/config/adapters/UserConfigStorageAdapter.ts), [global writer](../../../server/services/config/adapters/GlobalConfigStorageAdapter.ts)
- [Reader pin editor contract](../../design/surfaces/reader-document-settings.spec.md), [current contextual entry hook](../../../frontend/src/components/routes/hooks/useReaderSettingsEntry.ts)
