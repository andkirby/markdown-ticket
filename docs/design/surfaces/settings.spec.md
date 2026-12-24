# Settings workspace

MDT-278 accepted workspace, implemented 2026-11-18. The Settings compatibility entry now renders the full-page workspace, ordinary autosave and focused feature editors. Focused verification and known limits are recorded in [the implementation result](../../CRs/MDT-278/result.md); integrated readiness and user acceptance remain separate gates.

Related: [interactions](settings.interactions.md), [mockups](settings.mockups.md), [architecture proposal](../../CRs/MDT-278/settings.architecture-proposal.md).

## Owns

Settings composition, task navigation, search presentation, scope cues, ordinary preference controls, focused-editor entry and return behavior.

## Does not own

Configuration storage, authorization, domain validation, the future MDT-238 registry, the reader pin editor's ordered-list rules, or the reader's document/history state. See [pinned document settings](reader-document-settings.spec.md).

## Composition

```text
SettingsWorkspace
├── AppContextHeader [MDT / Settings, Close Settings]
├── SettingsNavigation [fixed title/search, scrolling category links]
└── SettingsContentViewport
    └── BoundedContentColumn
        ├── SearchResults OR DestinationHeading
        └── SettingGroupCard × N
            ├── GroupHeading [task title, scope]
            └── SettingRow × N [label, help, value/control, local feedback]
```

Focused popovers/dialogs are transient children of this workspace. Only the uppermost editor owns interaction/focus. The workspace has no page-wide Save or Cancel bar.

## Destinations and order

| Category | Contents |
| --- | --- |
| General | Browser default project view; owner-wide project selector preferences |
| Appearance | Theme, Project navigation, and Ticket cards. Project navigation shows a project card and a chip beside their shared color controls. Ticket cards has its own preview for badge and ticket identity settings. |
| Board & reading | Pin rail, Markdown text size with a reading sample, and the existing pinned-document editor. |
| Links & previews | Owner-managed link choices alongside ticket, document and missing-document examples. |
| Projects | Project selector, details editor and current access level. Manage access carries the selection to Access. |
| Access | Project visibility and share-link actions, followed by named read grants and invitations. |
| System | Discovery, stable release checks, browser troubleshooting tools and owner-only build identity |

Navigation groups tasks, not storage files. Show the actual effect at each card or row: **This browser**, **Personal · this installation**, **All projects**, **Project · CODE**, or **Owner managed**. Do not imply account synchronization. Separate controls with different scopes into separate cards or visibly label their individual scope. Selecting a project never changes a browser or owner-wide setting's scope.

## Editing model

| Value/action | Control and commit |
| --- | --- |
| Ordinary toggle, checkbox, selection | Inline control; commit the completed choice immediately |
| Ordinary number, text, custom hex | Local input draft; commit a valid completed value on Enter or blur; invalid/partial input is never written |
| Color palette | Small anchored popover; preset selection commits immediately; valid hex commits on Enter/blur; no Apply button |
| Pinned-document order/labels | Focused dialog; reuse the MDT-248 editor and its complete-list Save operation; show Cancel / Apply in the redesigned shell |
| Project sharing | Main page shows the saved visibility; Change opens a focused draft dialog with Cancel / Apply |
| Create grant, generate invite, rotate link, revoke access | Existing explicit commands with focused forms/confirmation where required; never generic autosave |
| Read-only value | Readable current value and owner explanation if access permits the value; no edit affordance |

Apply is local to a compound editor. It does not save other settings. Cancel discards only that editor's draft and cannot undo an earlier automatic preference write.

## Layout and responsive behavior

- Desktop reference: 1440px-wide workspace, 64px context header, 264px navigation, content column capped at 880px. Keep labels and controls together; do not stretch rows across the whole remaining window.
- Scope sits with the group title; help belongs below the setting label. Controls occupy a consistent trailing position. Compound rows display their saved summary and a meaningful action such as Configure or Change.
- Use quiet outlined cards, internal dividers, static chrome typography, neutral hover and the existing active-surface tokens. Scope and save state must remain understandable without color.
- Below 760px available workspace width: category index, then a single destination with labelled Back and persistent search. Controls stack when the label/control pair no longer fits. Full category labels remain available; no abbreviated tab strip.
- Narrow reference width is 390px. Targets are at least 44px in the mobile layout; a small switch/checkbox graphic is inside its larger labelled target.
- Search results occupy the bounded main content column, with descriptions, category/scope and confirmed values. Desktop category links remain visible. Narrow search replaces the destination below persistent search; it does not squeeze results into the sidebar. Choosing a category clears the query.
- Header/navigation search stay accessible. Short-height navigation and content scroll intentionally; compound dialog actions stay outside the editor's scrolling body. Do not clip controls as a substitute for scrolling.
- Light/Dark are inherited modes of the existing **MDT semantic** collection applied to each outer screen frame. Color-preset swatches are value fixtures and keep their actual colors in either theme.

## Entry and return

The existing menu Settings entry remains recognizable. Normal entry opens the last permitted category for this session, or General initially. Search/deep links/contextual reader entry take precedence over a remembered category.

| Task | Returning-user path |
| --- | --- |
| Theme/default view | Settings → Appearance/General → inline choice → Close Settings |
| Existing Advanced type/link setting | Search the old selector or its plain-language label → relevant Appearance/Links row → automatic commit |
| Badge visibility | Settings → Appearance → Ticket cards. Change badge choices next to the preview. At least one badge remains. |
| Project colors | Settings → Appearance → Project navigation. Find the color target by project name or code. Options show the custom or automatic color. Compare the card and chip with the same project color and accent style. The color palette keeps the MDT-181 **Choose a color ↗** link to an external picker (new tab). |
| Configure reader pins | All documents → Configure pinned tabs → same focused editor inside Settings; close returns to the source pane's surviving trigger and preserves reading position |
| Edit project details | Projects → Edit project details → shared editor above Settings → return to the same details view. |
| Change project visibility | Projects → Manage access, or open Access directly → select project → Change → Apply. |
| Manage named access | Access → Named read access below the Project access block. |

Workspace presentation must keep the originating reader owner mounted, inert and unchanged while Settings is active. The routing mechanism is owned by the architecture proposal; search, popover and dialog state must not retarget a reader source.

## Capability and navigation boundary

The existing project route mounts Settings only with its Settings/sharing capability. Owner-managed rows, search metadata, build details and feature commands require `canUseOwnerEndpoints`; browser preferences never call owner endpoints. Scalar rows additionally require a readable permitted backend descriptor; guarded and file-only selectors are omitted. A capability downgrade invalidates privileged candidates and late results.

`useSettingsIntent` owns `settings` and optional `setting` query keys on the current project pathname. It preserves unrelated search/hash values and uses one pushed entry, with category changes replacing that entry. Close Settings and browser Back restore the originating URL. A direct Settings URL removes the Settings query keys on close. Reader state stays with its mounted owner. Sharing and project editing capture the selected Settings project. Appearance uses its own color target.

## Source and verification anchors

- `frontend/src/components/SettingsModal.tsx`: compatibility export of `SettingsWorkspace`.
- `frontend/src/components/SettingsWorkspace/`: catalog, local presentation/focus, scalar session and concrete persistence/feature adapters. One catalog supplies browsing and bounded search.
- `config/configApiClient.ts`, backend descriptors and `strictPatchValidator`: selector/exposure/value authorities. The standalone `BackendConfigSection`/`useBackendConfig` retain their previous contracts.
- `config/settingsPreferences.ts`, ticket badge/theme/selector-browser modules: existing browser writers. `config/notifyConfigConsumers.ts` retains the narrow selector/ticket-key notifications for both Settings consumers.
- `SettingsModal/PinnedDocumentsSettings.tsx` and `PinnedDocumentsEditor.tsx`: complete-list pin owner with optional Apply/onApplied adapter; drag implementation is unchanged.
- `SettingsModal/ReadAccessTokens.tsx`: explicit access commands, existing grants first, focused creation and once-only raw-token reveal.
- `components/routes/hooks/useSettingsIntent.ts`: query/history and captured project-editor intent; `useReaderSettingsEntry` retains standalone compatibility.
- `styleguide/settingsCases.tsx`: the production workspace with browser controls and no owner API requests in static previews.
- `frontend/src/THEME.md`, `MODALS.md`: token and overlay owners; workspace geometry lives in `styles/design-tokens.css`.
- [Implementation result](../../CRs/MDT-278/result.md): exact checks, acceptance mapping and the two pre-existing MDT-248 drag failures. Revised OpenPencil exports remain design evidence.
