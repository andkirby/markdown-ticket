# Release Notes

## v0.36.0 (2026-12-26)

### Improvements

**Live Updates on macOS (MDT-301)**

- Live updates keep working with many projects, documents, and worktrees. Before, macOS stopped reporting changes for some projects once MDT watched more than about 512 locations, with no error shown.
- Watching starts faster and uses less memory. With 1,200 projects, start-up dropped from about 1.3 seconds to 0.2 seconds and added memory from 135 MB to 41 MB.
- When macOS drops file events during a large burst of changes, MDT compares the files again and refreshes the board once. Updates can arrive a little later during the burst, for example while packages install inside a project.
- `GET /api/status` has a new `watchers` section with open watchers, dropped events, and rescans.
- Linux and Windows keep the current file watcher.

### Bug Fixes

- Projects connected to MDT cloud can create tickets while a linked Git worktree exists. Older tickets present in both checkouts blocked every new ticket. (MDT-292)
- Creating a ticket from a Git hook in a linked worktree no longer risks missing numbers that are already in use. (MDT-292)
- Creating the same project twice in a row in the web app reports that it exists. The second attempt replaced its name.

### Upgrade Notes

- Restart running backend and MCP servers.
- To return to the previous file watcher on macOS, start the backend with `MDT_WATCH_BACKEND=chokidar`.

## v0.35.1 (2026-12-25)

### Bug Fixes

- `mdt-cli project init` can be run again in an existing project. It updates the managed `.gitignore` block and keeps the project's code and tickets path; before, a new code replaced the old one and existing tickets no longer matched.
- Deleting a project also removes its entry from the global registry. Ticket files stay.
- `mdt-cli ticket rename KEY 'New title' login` uses `login` as the file name slug. Slugs without a dash were ignored. More than one word after the title is now an error, so put a title with spaces in quotes.
- With `MCP_SECURITY_SANITIZATION` enabled, MCP output escapes quotes and other special characters once instead of twice.

### Upgrade Notes

- Restart running backend and MCP servers.
- To ignore temporary ticket files that a crash can leave behind, run `mdt-cli project init CODE 'Project name'` once in each existing project.

## v0.35.0 (2026-12-24)

### Features

**Settings Workspace (MDT-278)**

- Settings are now grouped into seven categories with their own search, so you can jump straight to the option you need.
- Simple choices save as you make them. Larger forms keep Apply and Cancel.
- Each setting shows whether it applies to this browser, this installation, or a project.
- Appearance shows a live ticket card and project card while you change badges, keys, and colors.

**Document Search (MDT-179)**

- Quick Search now finds documents as well as projects and tickets. **All projects** also covers projects you have not opened yet.

**Optional Update Checks (MDT-271)**

- MDT can check GitHub for a newer stable release. Checks are off until the owner enables them, and nothing is downloaded or installed.
- See [the `updates.enabled` setting](docs/CONFIG_GLOBAL_SPECIFICATION.md). MDT also reports which build is running. (MDT-270)

### Improvements

- Pins now belong to a project: the pin rail shows only the current project's pins. Existing pins move to their projects automatically. (MDT-197)
- `mdt-cli ticket create` accepts `--type`, `--title`, and `--slug`, so scripts no longer depend on argument order. (MDT-300)
- `mdt-cli ticket delete` accepts short keys such as `2`, like the other ticket commands. (MDT-300)
- Ticket commands in a registered project no longer scan your search paths for other projects. (MDT-299)
- MCP argument errors name the field that failed and why. (MDT-300)
- View switcher tooltips open without the first-hover delay. (MDT-293)
- Ticket and reference badges use consistent spacing and arrows in every view. (MDT-135)

### Bug Fixes

**Ticket File Safety (MDT-298, MDT-300)**

- Values with colons, quotes, or line breaks no longer produce invalid ticket frontmatter. Files with older, unquoted values still open.
- Simultaneous edits from the browser, CLI, and MCP no longer overwrite each other. If a ticket changed in the meantime, MDT retries or reports a conflict and leaves the file unchanged.
- An interrupted write no longer leaves a half-written ticket. Run an interrupted rename again to finish it.
- MDT refuses to rewrite a ticket file when that would lose data, and says what to fix.

**Git Worktrees (MDT-292, MDT-300)**

- Working in a linked worktree no longer replaces the project's path in the global registry.
- Project settings are saved to the main checkout, not to a worktree that an old registry entry points at.
- Tickets that a worktree inherited unchanged open normally in the browser, CLI, and MCP. A rejected move restores the card and explains why.

**Other Fixes**

- MCP section edits reach nested headings, reject ambiguous ones, and ignore headings inside code blocks. (MDT-114)
- An unknown ticket type is rejected with the valid choices, including from native agent tools. (MDT-300)
- A new project color appears in the project rail and browser without a reload. (MDT-300)
- Epic lanes regroup when a ticket's epic changes. (MDT-206)
- Stopping the backend or MCP server lets work in progress finish first. (MDT-277)
- `mdt-cli project init` uses the folder name as the project id, so every new project appears in the project list. It refuses folder names it cannot use, such as names with spaces, and never replaces another project's registry entry. (MDT-300)
- Installing from source no longer fails when `lefthook` is missing.
- The backend and MCP Docker images build again; `docker compose` could not start the full stack from a fresh clone. (MDT-300)

### Security

- A ticket slug or project code can no longer place a ticket file outside the project's tickets folder. (MDT-300)
- The app sends a Content Security Policy, and links with non-web schemes no longer open.
- Write requests from other websites are rejected when local access works without sign-in.
- The Docker image uses NGINX 1.31.10.

### Upgrade Notes

- **Restart running backend and MCP servers and update `mdt-cli` together.** Older versions do not take part in the new write protection. Update native agent plugins and `mdt-cli` together too: ticket creation needs the new options.
- `discovery.maxDepth` now takes effect. It was ignored before, so projects may appear or disappear if you changed it from the default of 3.
- API clients: ticket writes can return `409 ticket_write_conflict` (retry) or `422 ticket_write_rejected` (fix the file first). `GET` and `PUT /api/pins` now need a `projectId`.
- MCP: `update_cr_attrs` no longer offers `blocks`. Set `dependsOn` on the blocked ticket instead.
- If a crash leaves a `.lock` file that MDT cannot clear, for example after recreating a container, the error names the file. Delete it once no MDT process is using it.

## v0.34.0 (2026-10-28)

### Features

**External Issue References (MDT-252)**

- Link tickets to Jira, GitHub, and GitLab issues using configured tracker instances and the `refs` attribute.
- Open external issues from compact reference badges. Full identities and destinations remain available in their details.
- Find references through Quick Search alongside local ticket keys and titles. References use stored data; they do not synchronize with external trackers.
- See [tracker configuration](docs/CONFIG_SPECIFICATION.md#external-issue-tracker-references-mdt-252) for setup and examples.

**Native Agent Tools (MDT-262)**

- Use ticket, project, and spec-trace operations directly as native tools in BB and DeepSeek Harness.
- See [plugin setup and coverage](plugins/README.md). Cloud management remains available through the CLI.

### Improvements

**Quick Search (MDT-136)**

- Numbers and text search the current project by default. Turn on **All projects** to broaden either search, or enter a full ticket key or `@CODE` to target another project.
- Matching text is highlighted in keys, titles, project names, and external references.
- Arrow-key selection stays in view. Tab moves through controls and links, and closing search returns focus to its opener.
- A compact bottom status bar shows essential shortcuts. Expand its chevron for more help.

**Project Favorites (MDT-129)**

- Recently used favorites appear first in both the project rail and browser. An old favorite's lifetime usage count no longer keeps it ahead of recent work.

**Ticket Creation Feedback (MDT-261)**

- Creating an unfinished ticket template now shows a clear warning across the browser, CLI, MCP, and native tools.
- Creation still succeeds: edit the created ticket instead of retrying. See [template guidance](docs/TICKET_TEMPLATE_GUARD.md).

### Bug Fixes

- Documents with YAML frontmatter open in the side reading pane with a collapsed metadata section instead of oversized headings. Dark-mode document text is readable against the pane background. (MDT-170, MDT-248)
- Projects configured only in the global registry list their tickets correctly through the CLI, REST API, and MCP. Project initialization on macOS avoids unnecessary probes of other platforms' system paths. (MDT-257)
- CLI ticket creation rejects unknown explicit type or priority tokens with valid choices instead of silently substituting defaults. (MDT-263)
- Cloud-bound creation checks ticket identities and existing numbers to prevent collisions. Initial ticket headers reach connected clients, and suspended projects stop coordination. (MDT-200)
- Quick Search highlights keep ticket-key characters together, and the footer respects the modal's rounded corners. (MDT-136)

### Upgrade Notes

- Local-only projects need no ticket-file migration. External references are optional and require tracker configuration.
- Scripts that pass invalid type or priority tokens to `mdt-cli create` must use a supported value or omit it to retain the default. (MDT-263)
- Cloud operators must apply `0005_creation_identity.sql` before the compatible Worker, then update all allocation clients. The new Worker rejects older reservation writers. Keep affected projects suspended during the compatibility window; follow the [cloud upgrade and reconciliation procedure](docs/architecture/cloud-sync/operations.md#october-ticket-identity-stabilization-rollout). (MDT-200)

## v0.33.0 (2026-10-17)

### Improvements

**Compact Relative Timestamps**
- Timestamps across the app now read "2d ago" or "45m ago" instead of the long form "2 days ago", so lists, cards, and headers stay tidy
- Months abbreviate to "mo", so "3 months ago" never gets confused with minutes

**Accessibility and Touch Polish**
- If your system has "reduce motion" enabled, the app now respects it: animations collapse to instant transitions while still landing on their final state
- On touch devices, hover-only effects no longer trap the UI — hover styling applies only where a real pointer exists, and every button now gives visible press feedback when tapped
- Scrollbars now follow your light/dark theme instead of staying light gray in dark mode, and the accent color picker uses theme tokens throughout

**Template Validation (MDT-101)**
- Malformed entries in a project's templates.json are now detected and skipped with a log message instead of being loaded unchecked — a typo in your templates file no longer risks silently broken ticket templates

### Internal

- Repo hygiene: a gitignore pattern that silently prevented new `__tests__` files from being committed has been fixed, and stranded test files were recovered
- Internal refactoring of the shared/domain-contracts layer (MDT-099) with no behavior change

## v0.32.0 (2026-09-30)

### New Features

**Sortable List View Columns (MDT-249)**
- Click any column header in the list view — Key, Title, Status, Created, or Updated — to sort by it; click again to flip the direction
- Sort settings are remembered per view: the board and the list view each keep their own sort, so arranging one no longer disturbs the other
- The new Status column sorts by ticket lifecycle, so implemented work naturally sinks to the bottom and open work rises to the top
- A new Created column shows how long ago each ticket was opened
- Column headers stay pinned to the top while you scroll long lists, so the sort controls are always in reach

### Bug Fixes

**Side Reading Pane (MDT-248)**
- Links from a document to a ticket (written as `docs/CRs/MDT-XXX…`) now open the ticket itself instead of failing with a "Couldn't load" error
- Clicking elsewhere in the document while the pane's history menu is open no longer closes the entire ticket modal
- On narrow viewports the reading pane now shows a single close button instead of two overlapping ones

**Ticket View (MDT-144)**
- The floating timestamp in the ticket header now shows when the document you're actually viewing (a subdocument tab) was last changed, instead of always showing the ticket root's date

## v0.31.0 (2026-09-24)

### New Features

**Side Reading Pane (MDT-248)**
- Following a repo-document link from ticket prose no longer pulls you out to the Documents view — the document opens in a reading pane beside the ticket, so your working context stays put while you read
- The pane keeps its own navigation history, and a floating history chip jumps you back to anything you've already opened for this ticket
- Split mode is a real work surface: drag the column divider to resize, and the layout persists — close the ticket and come back, and the pane returns with your reading session intact
- Narrow viewports degrade gracefully, a failed document load shows a toast plus a clean empty state, and links to unreachable documents simply render as text
- The pane's close button is the same × as the ticket modal's, aligned on the headline line

**App-Wide Density (MDT-236)**
- The density menu's two axes — SIZE (compact / regular / comfortable text scale) and SPACE (tight / normal / relaxed padding and gaps) — now respond on every content surface: list rows, the documents view and viewer, modals and settings, and the ticket viewer, not just board cards
- A documented accessibility floor keeps the tightest settings readable, and the header density menu remains the single control point

*(Ships in v0.30.0 builds but is documented here — the ticket completed just after that release was cut.)*

## v0.30.0 (2026-09-22)

### New Features

**Status and Type Icons on Ticket Keys (MDT-247, MDT-244)**
- Ticket keys now carry a small status icon next to the priority marker — on board cards, the ticket view's key strip, list rows, and tooltips — so you can read a ticket's state at a glance instead of by color alone
- Status badges gained a leading icon (matching the existing priority-badge style), the list view gained a Status column on desktop and mobile, and the pin-rail tooltip swaps the full badge for a compact status icon
- Ticket-type icons are now reachable too: two new user settings let you show the type glyph next to the key, inside the type badge, or both — with badge suppression where the glyph already renders

**HTML Previews in the Ticket View, with Fullscreen (MDT-221)**
- The sandboxed HTML preview is no longer limited to the documents view — referenced HTML documents now render right inside the ticket view, where you're reading
- A fullscreen overlay expands the preview over the whole window; the page never reloads, so session tokens survive long viewing sessions, and Escape (or the floating control) returns you to where you were
- Both surfaces share the same sandboxed viewer and the same per-project CSP opt-in, so the security posture doesn't change

**Swimlane Search and Toolbar Toggles (MDT-206)**
- The Epics board toolbar search now matches epic keys and titles only, so typing instantly narrows the board to the epics you care about; the No-epic lane hides when it doesn't match
- Hide empty, Show badges, and Show closed are now proper toggle buttons — visible labels, unique icons, and a clear pressed state — joined into a single control group, with Collapse all / Expand all beside them as plain actions

**Jump from an Epic to Its Lane (MDT-246)**
- An epic's detail view now has an "Epics →" jump that lands on the Epics board with that epic's lane expanded and in view
- Opening a ticket from the Epics view, clicking through to its epic, and closing now returns you to the Epics view instead of dumping you on the flat board

**Clickable Inline-Code Document Links (MDT-237)**
- References to `.md` files written as inline code in ticket bodies — the convention AI assistants use when cross-referencing docs — now render as clickable links that open the referenced document
- Plain-text ticket-key path tokens render as one whole link, and links in the tickets area always mean the ticket
- Link behavior is configured once at the owner level in `config.toml`

**CLI Additions (MDT-143)**
- `mdt-cli ticket get` and `ticket attr` accept `-p/--project` to target a project explicitly, so scripted calls work from any directory
- Project init scaffolds a managed `.gitignore` block listing the working-state files MDT generates, keeping clones clean without hand-maintaining ignores

### Improvements

**Lighter, More Reliable Live Updates (MDT-183)**
- Directory watchers now start only when someone is actually watching and stop when the last client leaves — the server no longer walks every registered project's tree at boot, eliminating the large memory footprint that grew over a session
- Half-open (zombie) SSE connections are detected and reaped, so change broadcasts stay healthy on long-lived servers
- Projects registered while the server is running join the lazy watcher lifecycle correctly, so their changes stream without a restart

**Port and Environment Handling (MDT-117)**
- Start scripts resolve ports through an environment cascade, and the frontend's live-update stream routes through the dev proxy rather than a hardcoded port — non-default ports and LAN access just work

**Interface Polish**
- Every modal now dims and blurs the page behind it by default, keeping attention on the dialog
- Disabled buttons and menu items show a not-allowed cursor while keeping their tooltips working
- A collapsed sort menu condenses the header and documents toolbars

### Bug Fixes

- The documents path selector no longer snaps shut when a background reload lands while you're using it
- The unified tickets API now carries `level` and `phaseEpic`, fixing epic rendering in swimlanes
- The modal close button sits centered on the headline line, and ticket codes baseline-align with neighboring text instead of riding high
- The favorite star in the project card keeps its corner position
- MCP server: restored file-system interop under Node ESM, and the explicit-project create contract is enforced
- Cloud CLI: `cloud login` now points at `cloudflared access login` — the only command that can actually establish an Access session

### Migration Notes

- Dead `ui.*` settings (`theme`, `autoRefresh`, `refreshInterval`) were removed from the settings registry; leftover keys in config files are ignored and defaults apply

## v0.29.0 (2026-08-10)

### New Features

**Epic Swimlane Board (MDT-206, MDT-225)**
- A new board layout groups your tickets by epic: one lane per epic, with the shared status columns running across them — so you can scan a single status down through every epic at once, and see at a glance which epics are moving and which are stuck
- Each lane carries a live progress bar computed from its child tickets, plus a lifecycle control right on the lane header — advance an epic (Proposed → Approved → Implemented) without opening the ticket or dragging it across columns
- An "Epics" toggle switches the board between flat and swimlane layouts, the choice persists across navigation and reloads, and `/epics` is a deep-link straight into swimlane mode
- Swimlane columns collapse just like the flat board, and the collapsed header bar is clickable to expand; you can also set swimlanes as your default view
- A trailing "No epic" lane collects tickets that don't belong to an epic yet

**Epics as First-Class Tickets (MDT-205)**
- Tickets now carry an optional `level` (`ticket` | `epic`, default `ticket`); an epic is simply a ticket with `level: epic`
- Existing tickets stay as-is — no migration — and the familiar `phaseEpic` field is still how a child points up to its epic
- Epics live by a three-state lifecycle (Proposed → Approved → Implemented) rather than a kanban workflow: they're never dragged, and an epic can't be closed while it has open children, so a closed epic always means its work is actually done
- An epic must be Approved or Implemented before another ticket can reference it, keeping the link trustworthy

### Improvements

**Header Refresh and Control Grouping**
- Related header controls — sort, filter search, filter button, documents sort — are now grouped into joined control groups instead of floating as separate pieces, so the top bar reads as a small number of clear actions
- The Pin Rail toggle moved into the header next to the filter, the active project card and nav align with the ticket-card surface, and the logo is now a masked wordmark that adapts to your theme

**Design System Polish**
- A radius token scale now unifies inputs, cards, and the nav group; gap tokens standardize spacing between header elements
- Focus rings are keyboard-only and noticeably thinner — you no longer get a bold ring after a mouse click, but keyboard navigation still gets a clear indicator
- Status icons, accent-opacity parity, and badge key typography round out a calmer, more consistent surface across the board, list, and epics

### Bug Fixes

- Restored mouse-wheel scrolling on the board, list, and swimlanes — an over-broad `overscroll-behavior` rule had been trapping wheel events
- Disabled global overscroll chaining so scrolling a container no longer drags the page beneath it
- Fixed a list-API path that was dropping the `level` field from ticket metadata
- Badge ticket-key links (relation and epic badges) now render in monospace and inherit the badge color

## v0.28.0 (2026-08-06)

### New Features

**Vertical Pin Rail (MDT-197)**
- A new left rail gives you one-click access to the tickets you're actively working on, so you no longer have to navigate back to the board every time you switch context
- Drag any board card onto the rail to pin it; click a pinned item to reopen the ticket; unpin via the hover × on each item
- Pins are server-backed and cross-project — pinned tickets from different projects sit side by side, each carrying its project code
- The rail collapses out of the way when empty (taking no horizontal space), and you can toggle it pinned (docked) or unpinned (floating) per your preference; the choice persists across reloads
- Hover a pin to see the full identity: project code, ticket code, title, status, and priority

**Safe HTML Document Preview (MDT-221)**
- `.html` and `.htm` files under your configured document paths are now discovered and previewable alongside markdown, instead of being invisible
- Executable HTML renders in a sandboxed viewer so same-origin scripts can't reach your credentialed `/api/*` requests — multi-file HTML resolves relative `href`, `frontend/src`, `img`, and `fetch` URLs against a stable document root
- Each project opts into HTML preview explicitly through a per-project CSP config, so the relaxed content security policy only applies where you intend it

**Priority in Board and List Sorting (MDT-047)**
- You can now sort the board and list by priority, in addition to the existing sort attributes — useful for triage and to surface what's most important

### Improvements

**Design Refresh Across the Board (MDT-220)**
- The priority icon now sits before the ticket key everywhere, and the dark-theme color ramp has been rebuilt for better contrast
- Color tokens migrated to OKLCH, form controls unified, and the shared `.ticket-key` / `.ticket-code` typography is now canonical — ticket keys read consistently across the board, list, epics, and tooltips
- Badges flattened (border dropped from the shared base), the Epic badge gained a Zap icon with a gold accent, and the header Filter button no longer ghosts in dark mode
- The ticket viewer is back to a centered base-tier modal, and a live `styleguide.html` documents the surface contract for controls

**Local-First Auth Convenience (MDT-157)**
- The loopback host is now exempt from API auth, and the server binds to its configured boundary — so single-machine local development stays passwordless while remote access remains protected

### Bug Fixes

**Cloud Sync Correctness**
- Fixed the projection sync dropping delete tombstones, so a deletion now propagates correctly instead of silently reappearing
- The `reaches` operator now resolves its audience correctly, and a project is limited to one entry per code
- Closed several review defects in the cloud CLI command group

## v0.27.0 (2026-07-27)

### New Features

**Project-Level Cloud Onboarding (MDT-201)**
- Establish cloud sync once per project, instead of provisioning it independently on every device or clone
- Cloud connection state lives under `CONFIG_DIR` on each machine, so credentials and tokens never need to go into the shared repository
- Teammates join the same cloud project through a defined membership flow — no shared passwords or machine credentials
- On a cloud-enabled project, `mdt-cli create` reserves the shared ticket number, writes the Markdown file, and acknowledges it; it never silently falls back to a local number during an outage

**Trace Graph Chain-Depth Traversal (MDT-204)**
- The spec-trace graph viewer now follows multi-hop pipelines (requirement → obligation → artifact → task) instead of only the direct 1-hop neighborhood
- New `chainDepth` control (1–4 hops, default 2), persisted across reloads
- Hop 1 stays bidirectional so backward lineage is preserved; deeper hops are forward-only, so a shared upstream constraint no longer drags in sibling obligations
- Edge splines light up correctly across the full chain, not just the selected card

### Improvements

**Add/Remove Items in Array Config Values (MDT-073)**
- Array-valued config keys (e.g. `discovery.searchPaths`, `cloudSync.allowedOrigins`) now accept `+`/`-` prefixes on `config:set` to add or remove a single item without retyping the whole comma-separated list
- `config:set` now echoes the resulting value, so you can confirm the change at a glance

### Bug Fixes

**Project Selector Reflects Settings Without a Reload (MDT-168)**
- Saving `ui.projectSelector.visibleCount` or `ui.projectSelector.compactInactive` from Settings now refreshes the project selector rail in the same session
- Previously these preferences persisted correctly but the selector kept showing stale values until a full page reload

## v0.26.0 (2026-07-22)

### New Features

**Faceted Board Filters (MDT-196)**
- Filter the board by status, priority, assignee, and type — not just free-text search
- The filter lives inline in the app header as a compact "Filter · N" button, so the header stays exactly one row
- Clicking it opens a popover with a two-column facet grid; toggling checkboxes narrows the board live
- On mobile, the filter opens as a full-width modal from the Hamburger Menu, with active filters shown as a chip strip under the column header
- Filter state persists across page reloads (localStorage)

### Improvements

**Correct Dev/Preview Ports**
- The dev server now correctly runs on port 3075 and the backend on 3001, matching what the docs have always said
- `strictPort` prevents the server from silently shifting to a different port when 3075 is busy

### Bug Fixes

**Relative Document Links Now Resolve (MDT-150)**
- Fixed SmartLink rendering relative `.md` links as 404 URLs in the documents view
- Links like `core-layout.md` now resolve correctly to the query-parameter URL format

**Backend Config Type Safety**
- Fixed an invalid `ChangeEvent<number>` type in the configuration editing API that could cause runtime errors when editing numeric settings

## v0.25.0 (2026-07-19)

### New Features

**Dependency Graph Foundation (MDT-189)**
- A relationship inventory now renders by default in the dependency view, so you can see how tickets block and depend on each other at a glance
- New `deps` CLI command and dependency formatter surface those relationships from the terminal
- Ships with a satisfaction classifier and a prose precondition scanner in shared, plus a `migrate-blocks` dry-run that previews migration without touching live data
- The actual blocks-migration write is deferred to a follow-up (MDT-194)

**Configuration Editing API (MDT-168)**
- Edit runtime configuration through a dedicated API and a new Settings → backend-config section
- New `inspect:config` tool shows exactly where each setting lives — browser vs. backend file — and its exposure class; run `bun run inspect:config`
- Runtime side effects are wired end-to-end with spec-trace validation

**Compact Relationship Badges (MDT-187)**
- Relationship badges now elide and collapse into an overflow popover when space is tight, keeping board cards and ticket headers readable
- Global elision with a non-breaking-space separator handles badges with many links gracefully

**Ticket Links in the Epic Badge (MDT-193)**
- When a ticket's epic value is a ticket key (e.g. `MDT-187`), the Epic badge now renders it as a clickable in-app link
- Free-text epic values still render as plain text, so non-ticket values are unchanged
- Clicks navigate to the referenced ticket without also opening the parent card

**Project Browser Keyboard Navigation (MDT-129)**
- The project browser now supports active-descendant keyboard navigation with scroll-follow
- Arrow through projects and press enter to select — fully keyboard-accessible

**Raw HTML in Markdown (MDT-195)**
- Authored raw HTML in markdown now reaches the DOM (for example `<a target="_blank">`), unlocking constructs markdown has no syntax for
- Safety is enforced by a three-layer pipeline: markdown-it passthrough → DOMPurify strips scripts, event handlers, and dangerous URIs → SmartLink rebuilds every link with safe `target`/`rel` attributes
- Backed by 7 new XSS-safety tests covering the threat model

### Improvements

**Scrollable Favs Section (MDT-171)**
- The Favorites section now scrolls within a relative-height bound, so long fav lists no longer push the rest of the layout

**Trace Graph Deep-Link (MDT-174)**
- The Trace Graph is now deep-linkable via a `#trace` hash, so you can share or bookmark a direct link to the graph view

**Smarter CLI Attribute Operations (MDT-143)**
- CLI attribute alias resolution is routed through the shared input gate for consistency with other surfaces
- Multiple same-field `+=`/`-=` operations in one command now accumulate correctly

### Bug Fixes

**Restored Sub-Document Deep-Linking (MDT-138)**
- Fixed a regression where `/prj/...` sub-document URLs fell back to the Main tab instead of opening the right nested tab
- Dot-notation children of physical folders now resolve both dot and slash path forms

**Pruned Empty Folders (MDT-162)**
- Folders containing no markdown files no longer appear in the document path selector

**Hardened File Watcher (MDT-186)**
- The backend file watcher no longer follows symlink loops or crashes on chokidar errors
- `followSymlinks: false` plus a dedicated error handler prevent watcher-related restarts

**Document and Navigation Fixes**
- Viewing a document that was deleted from disk now returns a 404 instead of erroring
- Empty folders are pruned from the navigation tree
- BDD and Architecture subtab order corrected in the domain contracts
- Default CORS origins now allow the project's frontend ports for smoother local development

## v0.24.0 (2026-06-23)

### Improvements

**Calmer Project Switcher (MDT-185)**
- The project switcher now shows only your active project by default, instead of every project at once
- Hover the active project card to reveal the other projects as compact chips that fade and slide in
- A subtle chevron hint on the card's edge signals that more projects are one hover away
- Picking a project hides the chip strip instantly, even if your cursor stays put
- Accent colors now default to a solid fill with auto-color off, for a calmer first-run look — toggle either in Settings → Board
- Less visual noise during everyday board work, with the same one-gesture switching on desktop and mobile

**Dedicated Default Ports**
- The web UI now runs on ports reserved for this app, so it no longer clashes with other Vite projects on your machine
- Dev server: `http://localhost:3075` · Production (Docker): `http://localhost:3070`
- Update any bookmarks, scripts, or reverse-proxy configs that pointed at the old ports (5173/5174)

### Bug Fixes

**Cleaner Broken Diagrams**
- When a Mermaid diagram fails to render, the error now appears inline where the diagram belongs, instead of floating as an orphan box below the page

### Under the Hood

**Single source of truth for routes (MDT-184)**
- All frontend route patterns now live in one place instead of being hand-written across many files
- No change to how anything behaves today — this just makes links and navigation safer to maintain

## v0.23.0 (2026-06-12)

### Improvements

**Lazy File Watchers and SSE Zombie Detection (MDT-183)**
- Backend memory usage reduced significantly — file watchers now start on demand instead of all at boot
- SSE zombie clients are detected and cleaned up automatically, preventing memory leaks from closed browser tabs
- Server-level timeouts disabled for SSE connections to prevent premature drops through reverse proxies
- Multiple pre-existing API test failures fixed for better CI reliability

**Copy Document Path**
- File rows in the Documents view now show a copy-path button on hover
- Works on both files and folders — click to copy the relative path to clipboard
- Copy button and favorite star appear on hover to keep the UI clean by default

**Related Ticket Links Fixed**
- Clicking a related ticket badge (e.g. MDT-167) on a ticket page now navigates to the correct URL instead of appending to the current path
- Cross-project ticket links also produce correct absolute URLs

### Under the Hood

**Server Developer Experience**
- New `smart-server` auto mode switcher detects dev vs prod and adjusts configuration accordingly
- Config writes hardened with atomic persistence and input validation

## v0.22.0 (2026-06-10)

### New Features

**Per-User Project Accent Colors (MDT-181)**
- Assign a custom color to each project so you can spot it at a glance on the board
- Choose from a 24-color token pool, type a hex code, or use the native color picker slider
- Two accent modes: solid fill or diagonal gradient — toggle in Settings → Board
- Auto-color mode distributes colors evenly across projects using FNV-1a hashing
- Accent colors appear on project chips, board cards, and the project selector
- All colors are theme-aware and adapt automatically to light and dark mode

**Scoped Global Search (MDT-179)**
- Search for tickets across every project from a single entry point
- Scope tabs let you narrow results to a specific project or search all projects at once
- Project matching highlights the best-fit project for your query

**Wireloom Annotation View Toggle (MDT-182)**
- Wireloom wireframe blocks can now show or hide annotations with a compact toggle
- Choose between labeled annotations, compact mode, or no annotations — persists per session
- A global configuration option for the default annotation mode is coming soon

**Project Edit Modal (MDT-041)**
- Edit project details directly from the UI with a dedicated form
- Real-time validation and inline feedback for name, code, and path fields
- Changes take effect immediately without a page reload

**Upgraded Path Selector (Documents)**
- Rebuilt path selector modal with a selectable folder tree
- Folders are clearly presented — click to select, no more auto-opening on browse

### Improvements

**Read-Access Sharing Hardened (MDT-177)**
- Read-only sharing journeys stabilized end-to-end — tokens, sessions, and admin boundaries
- Public read access is preserved correctly after lock/unlock cycles
- Owner session moved into the menu for clearer access control

**Owner Session Lifetime (MDT-176)**
- Browser auth sessions now have a configurable lifetime
- Token exchange and session cookie flow validated across refresh cycles

**Runtime Configuration Centralized (MDT-178)**
- Runtime configuration consolidated to eliminate drift between environments
- Read token test expiry no longer drifts over time

**Quick Search Ranking (MDT-136)**
- Quick search now ranks results before applying the limit, so the best matches always appear at the top

### Bug Fixes

**SSE Reconnect Cascade Eliminated (MDT-180)**
- Fixed a bug where SSE reconnection storms caused periodic idle page reloads
- Reconnects are now properly deduplicated and throttled

**Markdown Document Links Hardened (MDT-155)**
- Source-path construction and regex safety improved for document smart links
- Edge cases with special characters in paths no longer break link generation

**Mobile Logo Asset Path (MDT-131)**
- Corrected the mobile logo asset path so it loads reliably on small screens

**Wireloom Annotations (MDT-165)**
- Compact Wireloom annotation rendering fixed after an earlier regression
- Annotation display now works correctly alongside the new toggle

**UI Polish**
- Floating timestamp layout unified across document and ticket views
- Modal architecture improved — no-jump positioning and constrained scroll regions
- ScrollArea standardized for all constrained modal content
- Theme-aware code color applied to uncolored plate badges

---

## v0.21.0 (2026-05-23)

### New Features

**Browser Session Unlock (MDT-176)**
- Protected deployments now show a clear locked state instead of an empty project list
- Owners can unlock the browser session with an access token
- The token is exchanged for a secure session cookie, so it is not stored in browser storage
- Logout returns the browser to the locked state

**Trace Graph Viewer (MDT-174)**
- Ticket trace data can now open in an embedded graph viewer
- Trace graph routes use ticket and project context instead of exposing local trace paths

### Improvements

**API and MCP Security (MDT-157, MDT-156)**
- Backend API routes now enforce token authentication when security is enabled
- Production MCP HTTP transport defaults are safer
- Filesystem, SSE, devtools, and secret-scan boundaries were hardened

**CLI Output and Workflow (MDT-143)**
- CLI output now supports structured formats for automation
- Ticket creation, viewing, and project commands received post-implementation polish
- CLI serialization changes were verified against markdown rendering paths

**Contextual Browser Titles (MDT-175)**
- Browser tabs now reflect the active board, list, document, or ticket context
- Navigation no longer leaves stale generic titles behind

**Documents and Markdown UX (MDT-173)**
- Documents navigation and artifact layout were refined after the typography density release
- Search, sort, and document reading surfaces are easier to scan

### Bug Fixes

**Markdown Rendering Stability (MDT-165)**
- Mermaid diagrams now render from preserved decoded source
- Raw markdown HTML is escaped correctly before rendering
- Anchor offsets and subdocument links were tightened

---

## v0.20.0 (2026-05-21)

### New Features

**Markdown Typography Density (MDT-173)**
- New typography density setting controls how compact or spacious rendered markdown appears
- Choose from density presets in the Settings modal — applies to both document viewer and ticket viewer
- Prose styles overhauled with full typographic scale for headings, body text, lists, and code blocks
- Preference persists across sessions

### Bug Fixes

**Wireloom Rendering Restored (MDT-165)**
- Wireloom wireframe blocks render correctly again after an earlier regression
- Wireloom import is now optional — missing dependency no longer crashes the page

**Root Document Content Loading (MDT-106)**
- Opening a document that has no subdocuments now correctly loads its content instead of showing a blank page

**Deterministic Ticket Lookup (MDT-094)**
- Direct URL navigation to a specific ticket now resolves reliably, even when multiple ticket keys share similar patterns

**Markdown Line Breaks**
- Single newlines in markdown now convert to `<br>` tags, matching standard GitHub-flavored markdown behavior

---

## v0.19.0 (2026-05-18)

### New Features

**Visible Ticket Card Badges (MDT-167)**
- Choose which badges appear on board ticket cards from the Settings modal Board tab
- Badge selection persists across sessions — check or uncheck Status, Priority, Type, Phase, Related, Depends, Blocks, and Worktree independently
- Selected badges keep their canonical display order; ticket viewer badges are unaffected
- Invalid or empty storage falls back to showing all badges

**Document Filename Tabs (MDT-169)**
- Related document variants (e.g., `architecture.md`, `architecture.api.md`) now open as grouped tabs in the document viewer
- Opening a variant file lands directly on the matching tab

**Document Frontmatter Rendering (MDT-170)**
- YAML frontmatter in documents is now rendered as a collapsed, syntax-highlighted disclosure above the markdown body
- Code blocks follow the app light/dark theme

**Document Favorites (MDT-171)**
- Star folders and documents in the Documents View sidebar for quick access
- Favorites persist per-user and reconcile automatically with the document tree

---

## v0.18.0 (2026-05-17)

### New Features

**Settings Modal (MDT-167)**
- New Settings modal accessible from the hamburger menu with three tabs: Appearance, Board, and Advanced
- Switch between light and dark themes, set default view, adjust card density
- Toggle smart links and event history, clear cache — all in one place

**Wireloom Wireframe Rendering (MDT-165)**
- Markdown documents can now contain live Wireloom wireframes rendered inline, just like Mermaid diagrams
- Theme switching is reactive — wireframes and Mermaid diagrams re-render instantly when toggling light/dark mode
- Wireloom is optional: if not installed, wireframe code blocks display as plain code

**Markdown Renderer Overhaul (MDT-165)**
- Migrated the entire markdown pipeline from Showdown to markdown-it for better extensibility and plugin support
- Clickable heading anchors with hover permalink (#) and proper scroll offset for sticky headers
- Unicode-aware heading slugs for correct anchor links in non-English documents

### Improvements

**Project Browser Keyboard Navigation (MDT-152)**
- Search now matches project descriptions, not just names
- Full keyboard navigation and activation for project cards — tab, arrow keys, and Enter to select

**Project Configuration Write Contract (MDT-077)**
- Explicit configuration modes with canonical write references — editing a project's settings now reliably saves to the correct config layer

### Bug Fixes

**Document Content Refresh (MDT-160)**
- Rendered markdown blocks (Mermaid, Wireloom, code highlighting) now update immediately when document content changes via SSE
- Previously, rendered blocks could become stale after a live update

**Hamburger Menu Z-Index**
- Hamburger menu dropdown now renders above the Table of Contents and all floating elements
- Uses a portal-based approach to escape stacking context issues

---

## v0.17.0 (2026-05-15)

### New Features

**Document Tree Navigation (MDT-162)**
- Navigate the document tree with improved UX — expanded/collapsed state is preserved and restored across sessions
- Tree state persists using a standardized preference storage system

**Active Document Scroll Target (MDT-161)**
- Clicking a document link scrolls to the exact position in the viewer instead of just loading the file
- Works with internal links and table-of-contents navigation

### Improvements

**Live Document Updates via SSE (MDT-142)**
- Documents now update in real-time when files change, including when editing from a git worktree
- Previously, worktree-only changes were invisible in the UI until a full page reload

### Bug Fixes

**Mermaid Fullscreen Overlay (MDT-164)**
- Mermaid diagram fullscreen mode now uses a proper overlay, fixing pan/zoom interaction issues

**Task List Checkboxes**
- Markdown task lists (`- [ ]` / `- [x]`) now render correctly in the document viewer
- Checkboxes were previously stripped out by the HTML sanitizer

**Project Edit Persistence (MDT-077)**
- Editing a project's configuration now persists correctly across all config modes
- Previously, some edits to project settings would not be saved when switching between configuration modes

---

## v0.16.0 (2026-05-05)

### New Features

**Cross-Project Quick Search (MDT-152)**
- Search for tickets across all projects from a single entry point — no need to switch projects first
- Type a ticket key like `ABC-42` in QuickSearch (Cmd+K) to jump directly to it, regardless of which project it belongs to
- Scope your search to a specific project with `@` syntax (e.g., `@MDT login`)
- Filter projects by name in the Project Browser panel
- Simplified key support: type `MDT-42` and it finds `MDT-042` automatically

### Improvements

**1000+ Ticket Numbers (MDT-159)**
- Full support for projects with 1000+ tickets — keys now format correctly as `MDT-1000`, `MDT-10000`, and beyond
- Previously, hardcoded 3-digit padding would break at ticket #1000

---

## v0.15.0 (2026-05-01)

### New Features

**SmartLink Document URLs (MDT-150)**
- Document references in ticket content now resolve to working navigable URLs
- Bare filenames like `core-layout.md` open in the document viewer
- Relative paths and sibling ticket references are handled correctly
- Anchor fragments (`#section`) are preserved in generated links

### Improvements

**Flexible Path Configuration (MDT-151)**
- `ticketsPath` in project config now accepts absolute paths, not just relative ones
- Path traversal protection added for public deployments
- Symlink detection with safe default-deny policy (opt-in via config)

### Bug Fixes

**Drag-Drop with Custom Statuses (MDT-148)**
- Tickets with non-standard status values (e.g., "In Review", "Awaiting Approval") can now be moved between Kanban columns
- Previously, any status not in the built-in enum would block the move with an error

---

## v0.14.0 (2026-04-16)

### New Features

**CLI for Tickets and Projects (MDT-143)**
- **Standalone CLI**: New `mdt-cli` command for managing tickets and projects from the terminal
- **Ticket Operations**: Create, list, view, rename, update, and delete tickets without leaving the shell
- **Project Management**: Initialize projects, list registered projects, and inspect project details
- **Cross-Project Access**: Use `--project` to work with tickets in any registered project
- **STDIN Support**: Pipe content directly into ticket creation (`cat file.md | mdt-cli create`)
- **Subdocument Listing**: View related documents from the ticket detail view in the CLI
- **Colored Output**: Human-friendly terminal output with status colors and formatting

### Improvements

**Compact Ticket Viewer (MDT-144)**
- **Smaller Header**: Ticket viewer header reduced from ~180px to a compact row-based layout
- **Thin Dividers**: Clean horizontal separators between title, badges, tabs, and content
- **Relative Timestamps**: Shows "Updated X ago" by default, click to toggle, hover for full datetime
- **More Content Visible**: Less chrome means more room for the actual ticket content

**Real-Time Subdocument Updates (MDT-142)**
- **Recursive File Watching**: Subdocument changes at any depth now trigger SSE events
- **Granular Updates**: Frontend updates specific subdocuments instead of refetching entire ticket list
- **Worktree Support**: Subdocument changes in worktrees emit events with correct source attribution

**Mermaid Upgrade**
- **Mermaid 11.14.0**: Upgraded from 10.9.5 for better diagram rendering and new features

### Bug Fixes

**Nested Project Resolution (MDT-147)**
- **Correct Project Detection**: Projects in deeply nested directories now resolve to their own config instead of falling through to the parent project
- **Auto-Registration**: Out-of-range detected projects are now automatically registered
- **No More Wrong Codes**: Tickets created in sub-projects get the correct project code and counter

**Document Tree (General)**
- **Duplicate Folder Nodes**: Merged duplicate folder entries in the document tree API
- **SSE Event Matching**: Fixed event matcher to use filename instead of ticket code for reliable updates
- **Subdocument Routing**: Corrected subdocument routing and depth limits

---

## v0.13.0 (2026-03-18)

### 🎉 New Features

**Dot-Notation Namespace System (MDT-138)**
- **Filename-Based Grouping**: Organize related documents using dot notation without creating folders
- **Example**: `architecture.md` + `architecture.api.md` + `architecture.testing.md` shows as grouped tabs
- **Mixed Approach**: Combine folder-based and dot-notation systems in the same project
- **Nested Dots Preserved**: `a.b.c.md` becomes `[a >] [b.c]` (first segment = namespace)

### 🐛 Bug Fixes

**Document Configuration (MDT-109, MDT-140)**
- **Path Parsing**: Fixed `project.document.paths` configuration not being read correctly
- **maxDepth Respected**: Document tree depth now honors `project.document.maxDepth` setting
- **No More Silent Failures**: Configuration values are now properly applied instead of being ignored

**Real-Time Updates (MDT-142)**
- **Subdocument SSE Events**: Changes to `docs/CRs/MDT-XXX/*.md` files now trigger targeted UI updates
- **Worktree Support**: Subdocument changes in git worktrees emit events with proper source attribution
- **No Duplicate Events**: Fixed duplicate SSE events when files exist in both main and worktree

### 🚀 Improvements

**Git Worktree Infrastructure (MDT-096)**
- **Multi-Path Watching**: FileWatcherService can now monitor multiple directory paths simultaneously
- **Worktree-Aware Events**: SSE events correctly identify which path (main or worktree) triggered changes
- **Cleaner Architecture**: Decomposed file watching into focused modules for better maintainability

**TOML Configuration (MDT-098)**
- **Full Read/Write Support**: New `smol-toml` library supports both parsing and stringifying
- **Preserve Comments**: Configuration edits maintain file structure and comments
- **Single Library**: Consolidated from multiple TOML implementations to one

**Code Quality**
- **Mermaid Module Refactored (MDT-139)**: Extracted magic numbers to constants, reduced complexity
- **Legacy Code Removed (MDT-141)**: Deleted unused FileSystemService and legacy ticket routes
- **Badge Styling Unified (MDT-135)**: Consistent badge appearance across all views
- **Domain Contracts Package (MDT-101)**: Zod schema validation package for shared type safety (in progress)

---

## v0.12.2 (2026-03-10)

### 🎉 New Features

**Quick Search (MDT-136)**
- **Cmd+K Shortcut**: Press Cmd+K (Mac) or Ctrl+K (Windows/Linux) to open quick search
- **Instant Ticket Access**: Search by title or ticket key (e.g., "MDT-123")
- **Keyboard Navigation**: Use arrow keys to navigate results, Enter to select

### 🚀 Improvements

**Project Selector (MDT-129)**
- **Hover Cards**: Hover over inactive project chips to see full project details
- **Active Card Click**: Click the active project card to open the full project browser

**Badge Components (MDT-135)**
- **Clickable Links Restored**: Relationship badges (Related, Depends On, Blocks) now properly link to referenced tickets

---

## v0.12.1 (2026-03-09)

### 🎉 New Features

**Enhanced List View (MDT-134)**
- **shadcn/ui Table**: Modern table component with sorting and responsive design
- **Better Visual Hierarchy**: Cleaner column layout for ticket attributes

**Sub-Document Tabs (MDT-093)**
- **Sticky Tabs**: Open related documents in tabs within ticket detail view
- **Performance**: Cached subdocument content prevents redundant API calls
- **Mobile Fix**: Fixed modal collapse and content overflow on mobile

### 🚀 Improvements

**Project Selector (MDT-129)**
- **Consistent data-testid**: Fixed selector chip for reliable E2E testing

**Badge Components (MDT-135)**
- **Unified Styling**: Consolidated ticket badge styles across all views
- **data-testid Forwarding**: All badge components now pass test IDs correctly

**Test Infrastructure**
- Fixed flaky E2E tests to match actual implementation behavior
- Fixed responsive list view test assertions

---

## v0.12.0 (2026-03-09)

### 🎉 New Features

**Mobile-First Kanban Board (MDT-131, MDT-132)**
- **Mobile Column Switcher**: On mobile viewports, see one full-width column at a time with dropdown navigation
- **Responsive Navigation**: Board/List toggle merged with hover overlay, optimized for touch
- **System Theme Toggle**: Floating theme button on mobile for quick dark/light switching
- **Desktop Unchanged**: Full multi-column layout preserved on larger screens

**Project Selector Redesign (MDT-129)**
- **Rail Navigation**: Active project shown as prominent card, others as compact chips
- **Quick Access Panel**: Launcher button opens full project list for switching
- **State Persistence**: Last selected project remembered across sessions
- **Favorites Support**: Star projects to prioritize them in the rail

**Sub-Document Support (MDT-093)**
- **Sticky Tabs**: Open related documents in tabs within ticket detail view
- **Path-Based Routing**: Direct URLs to specific sub-documents
- **Worktree Integration**: Sub-documents work correctly in git worktrees

### 🐛 Bug Fixes

**Project Discovery (MDT-123)**
- Fixed duplicate project codes appearing in registry when projects share the same code
- Improved validation to prevent configuration conflicts

### 🚀 Improvements

**E2E Testing Infrastructure (MDT-092, MDT-128, MDT-130)**
- Isolated test environments prevent interference with user projects
- Comprehensive smoke tests for critical UI paths
- Markdown rendering coverage for nested lists, Mermaid diagrams, tables, and code blocks

**API Optimization (MDT-094)**
- Reduced CR listing payload size by removing content from list responses
- Faster board loading for projects with many tickets

---

## v0.11.0 (2026-02-22)

### 🎉 New Features

**Git Worktree Support (MDT-095)**
- **Isolated Development**: Work on tickets in separate Git worktrees without conflicts
- **Auto-Detection**: System detects when a ticket exists in a worktree and routes operations there
- **UI Indication**: "🌿 Worktree" badge shows when viewing a ticket in a worktree
- **MCP Path Awareness**: Tools return correct worktree paths for ticket files
- **Configurable**: Enable/disable at global or project level via `.mdt-config.toml`

**Universal AI Assistant Support**
- **Cursor, Copilot, Gemini CLI, and more**: SDD workflow commands now work with popular AI assistants
- **Easy Installation**: `./prompts/install-agents-skill.sh` sets up everything
- **Global or Per-Project**: Install once globally or configure per project
- **Full Command Access**: All `/mdt:*` commands available in your preferred AI tool

**README Refresh**
- **SDD-First Positioning**: Spec-Driven Development framework is now the primary value proposition
- **Streamlined Quick Start**: Install SDD commands is now Step 1
- **Visual Workflow Diagrams**: See how Spec→Code and RED→GREEN flows work
- **Better Resource Links**: Direct links to QUICKREF, WORKFLOWS, CONCEPTS docs

### 🚀 SDD Workflow Enhancements

**Architecture & Planning**
- **Architecture Invariants**: Single owner per behavior, canonical flows, test/runtime separation
- **Milestone Planning**: BDD-driven vertical slices with checkpoint commands
- **Coverage Enforcement**: Numeric gap table blocks if architecture files are orphaned
- **Requirements Ambiguity Controls**: Semantic conflict resolution before output

### 🐛 Bug Fixes

**Project Discovery (MDT-127)**
- Refactored validation logic to eliminate duplication
- Centralized Project construction in dedicated Factory
- Clearer separation of concerns between Scanner and Discovery Service

---

## v0.10.0 (2026-02-15)

### 🎉 New Features

**Single-Project Mode for MCP Server (MDT-121)**
- **Auto-detection**: Start MCP server from any project directory - no need to specify `project` parameter
- **Numeric Shorthand**: Use `5` instead of `MDT-005` for quicker ticket references
- **Configurable Depth**: Adjust how far up the directory tree to search for project config
- **Backward Compatible**: All existing workflows continue to work unchanged

**Research Ticket Type (MDT-120)**
- **New CR Type**: "Research" for hypothesis-driven technical validation work
- **Dedicated Template**: Research Objective, Research Questions table, Validation Approach sections
- **Workflow Routing**: `/mdt:suggest` now correctly routes research tickets through appropriate workflows
- **Use Cases**: POC investigations, feasibility studies, technical experiments

### 🚀 Improvements

**Event History Developer Tool (MDT-061)**
- **Debug Menu**: Event History toggle added to hamburger menu
- **Real-time Tracking**: Monitor SSE events and listener management
- **Development Aid**: Helps diagnose event flow issues during development

### 🐛 Bug Fixes

**macOS Case-Insensitivity (MDT-126)**
- **Fixed Project Discovery**: Projects now correctly detected regardless of directory case variations
- **Example**: `~/home/MArkdown-TIcket` now matches config `project.id = "markdown-ticket"`
- **No User Impact**: Fix is transparent - projects work regardless of how you navigate to them

**Test Suite Fixes (MDT-125)**
- **Server Tests**: Fixed 53 failures across API test suites (TypeScript compilation + runtime)
- **MCP Tests**: Resolved ~15 E2E test timeouts for projects created after server startup
- **Shared Tests**: Fixed git worktree matcher failures expecting undefined values
- **CI/CD Restored**: All test suites now pass reliably for continuous integration

---

## v0.9.0 (2026-01-17)

### 🎉 New Features

**Enhanced UI Styling (MDT-118)**
- **Modern Gradients**: Column headers and badges now display with beautiful gradient backgrounds
- **Smooth Animations**: Drag-and-drop interactions feature scale, rotate, and shadow transitions
- **Skeleton Loading**: Loading states show animated skeleton cards instead of basic spinners
- **Better Scrollbars**: Project selector now handles overflow with hover-visible horizontal scrollbars
- **Improved Visual Hierarchy**: Header sizes and spacing optimized for better content organization

**Code Complexity Metrics (MDT-112)**
- **Metrics Script**: Run `scripts/metrics/run.sh` to analyze code complexity for changed files
- **LLM-Friendly Output**: JSON format for automated analysis by AI assistants
- **Industry Standards**: Maintainability Index, Cyclomatic Complexity, and Cognitive Complexity metrics
- **Threshold Filtering**: Shows only problematic files (yellow/red zones) by default
- **Customizable Analysis**: Analyze specific files, directories, or all changed files

### 🚀 Improvements

**Comprehensive Testing Coverage (MDT-091, MDT-106)**
- **MCP Server E2E Tests**: 221 tests covering all 10 MCP tools with positive and negative scenarios
- **API Endpoint E2E Tests**: 223 tests across 6 test files for server API coverage
- **Test Isolation**: All tests run in isolated environments using temporary directories
- **CI/CD Ready**: Tests can run automatically in continuous integration pipelines

**Test Infrastructure Refactoring (MDT-113)**
- **Reduced Complexity**: Test utilities refactored from RED to YELLOW/GREEN zones
- **Better Maintainability**: Extracted single-responsibility classes for easier maintenance
- **Behavior Preservation**: All existing tests pass without modification
- **Improved Code Quality**: Higher maintainability index across test framework

**Docker Production Enhancements (MDT-055)**
- **Three-Container Architecture**: Frontend, backend, and MCP services in separate containers
- **Convenience Wrapper**: `bin/dc` script simplifies Docker Compose commands
- **Flexible Volume Mounting**: Support for multiple project mounting strategies
- **Docker-Only Configuration**: Container-specific config system isolated from host

### 🐛 Bug Fixes

**Auto-Discovered Projects (MDT-115)**
- **Configure Documents Fixed**: Auto-discovered projects can now configure document paths
- **No More 500 Errors**: `/api/documents/configure` works for all project types
- **Unified Project Access**: Projects found from both registry and auto-discovery

**Environment Variable Fixes (MDT-091)**
- **Removed Hardcoded Values**: E2E test scripts now respect environment variables
- **Docker Compatibility**: Fixed MCP_HTTP_ENABLED hardcoded value that broke Docker deployments

### 🔧 Technical Improvements

**Developer Experience**
- **TypeScript Path Mapping**: Clean `@shared/*` imports work in both host and Docker
- **Code Quality Tools**: Automated metrics collection identifies complex code
- **Test Infrastructure**: Isolated test environments prevent interference with user projects
- **ESLint Cleanup**: Fixed 278 ESLint errors across server codebase

**Docker Deployment**
- **Tailwind CSS Fix**: Frontend styling displays correctly in Docker containers
- **Port Mapping**: Avoids conflicts (3070→80 for frontend, 3012→3002 for MCP)
- **Health Checks**: All services include health check endpoints
- **Network Communication**: Services communicate via Docker network names

**Code Quality**
- **Dead Code Removal**: Cleaned up unused files, exports, and dependencies
- **Simplified Validation**: Streamlined PathResolver validation logic
- **Type Checking**: Enabled for test files in MCP server
- **Configuration Refactoring**: Simplified TypeScript config structure

### 📚 Documentation

**Internal Improvements**
- **Dead Code Detection**: Added tools comparison for code quality analysis
- **Git Hooks**: Pre-commit hooks to block Co-Authored-By and enforce path alias usage
- **Documentation Restructuring**: Three-tier system for better organization
- **MCP Integration**: Enhanced documentation for HTTP transport setup

**Development Guides**
- **E2E Testing**: Comprehensive guides for API and MCP server testing
- **Docker Deployment**: Updated guides with new wrapper script usage
- **Code Metrics**: Documentation for complexity analysis tool

---

## v0.8.0 (2025-12-29)

### 🎉 New Features

**Interactive API Documentation (MDT-085)**
- **Redoc UI**: Browse and test all 43 API endpoints at `/api-docs`
- **OpenAPI 3.0 Spec**: Machine-readable API specification with swagger-jsdoc
- **Developer Friendly**: Try endpoints directly from your browser with live validation
- **Always Up-to-Date**: Auto-generated from JSDoc comments in route files

**Enhanced Status Buttons (MDT-086)**
- **On Hold Toggle**: Set tickets to On Hold status with single click from any column
- **Reject Button**: Reject tickets with proper state management and visual feedback
- **Better UX**: Clearer error handling and status change confirmations

### 🚀 Improvements

**TOML Configuration (MDT-098)**
- **Better Library**: Replaced TOML parser with full parse/stringify support
- **Preserve Formatting**: Configuration changes maintain file structure and comments
- **More Reliable**: Improved parsing of complex nested configurations

**Test Infrastructure (MDT-104)**
- **Test Isolation**: Enhanced test-lib with isolated test environments
- **CONFIG_DIR Support**: Config-cli respects CONFIG_DIR environment variable
- **Integration Tests**: Comprehensive tests for shared test library

### 🐛 Bug Fixes

**Drag-and-Drop Updates (MDT-088, MDT-089)**
- **PATCH Endpoint**: New dedicated endpoint for partial ticket updates via drag-and-drop
- **Fixed Status Updates**: On Hold and Reject buttons now work correctly
- **Better Error Handling**: Proper HTTP status codes and error messages
- **Missing Endpoints**: Implemented missing CRUD endpoints for full ticket management

**Frontend Build (MDT-110)**
- **Browser Compatibility**: Removed Node.js modules from browser bundle
- **Conditional Exports**: ProjectValidator now works in both browser and Node.js
- **Build Success**: Frontend builds without "fs" module errors

**Docker Production (MDT-055)**
- **Fixed ENTRYPOINT**: Backend production stage now properly configured
- **Auto-Config Creation**: Default config.toml created on container startup
- **ESM Imports**: Fixed Node.js ES module compatibility in Docker builds
- **Build Reliability**: Resolved ERR_MODULE_NOT_FOUND errors

### 🔄 Migration Guide

**Breaking Change**: `.mdt-config.toml` schema updated - document paths moved to nested `[project.document]` section.

```bash
# Migrate all projects automatically
./scripts/migrate-all-projects-v0.7.2-to-v0.8.0.sh

# Preview first with --dry-run
./scripts/migrate-all-projects-v0.7.2-to-v0.8.0.sh --dry-run
```

Old: `document_paths`, `exclude_folders`, `max_depth` → New: `[project.document]` with `paths`, `excludeFolders`, `maxDepth`

### 🔧 Technical Improvements

**Developer Experience**
- **TypeScript Validation**: Post-commit validation scripts for type safety (MDT-103)
- **ESLint & Prettier**: Unified code formatting across all packages (MDT-103)
- **LSP Configuration**: Better TypeScript and Python language server support

**Testing Infrastructure**
- **E2E Framework**: Comprehensive testing for MCP server tools (MDT-091)
- **Shared Test Utilities**: Consolidated testing patterns across projects

**Code Quality**
- **Refactored ProjectFactory**: Extracted single-responsibility classes (MDT-097)
- **Consolidated File I/O**: Shared services for file operations (MDT-102)
- **Domain Contracts**: Zod schema validation package (MDT-101)

### 📚 Documentation

**Workflow Enhancements**
- **Proof of Concept Workflow**: Validate technical uncertainty before implementation
- **SessionStart Hook**: Auto-inject project variables into AI sessions
- **Improved Prompts**: CR-type-aware formatting and behavioral requirements

**Internal Improvements**
- **MCP Tool Registry**: Centralized tool configuration management
- **Import Organization**: Standardized imports with path aliases
- **Code Structure**: Improved component organization with consistent naming

---

## v0.7.2 (2025-12-03)

### 🚀 Improvements

**Enhanced Project Management UI (MDT-041)**
- **Dark Theme Support**: Complete dark mode compatibility for AddProjectModal components
- **Auto-Discovery Indicators**: Visual feedback showing automatic project detection status
- **Real Directory Validation**: Validates directory existence with graceful fallback handling
- **Improved Scrolling**: Fixed modal scrolling issues with ScrollArea component implementation
- **Enhanced Path Resolution**: Better handling of project paths with tilde expansion support

**Consolidated Ticket Management (MDT-082)**
- **Unified Service Layer**: Consolidated duplicate ticket CRUD operations into shared services
- **ProjectManager Integration**: Added ProjectManager to server for centralized ticket handling
- **Eliminated Duplication**: Removed redundant ticket management code across frontend and backend
- **Improved Performance**: Reduced overhead through shared service architecture

**UI Components (MDT-076)**
- **Reusable Alert Component**: New consistent alert system for user feedback across the application
- **Standardized Error Messages**: Uniform error display with proper styling and accessibility

### 🐛 Bug Fixes

**Project Configuration**
- **Registry Management**: Enhanced registry file reference handling and project ID consistency
- **Path Validation**: Fixed missing getSystemDirectories method in path selector functionality
- **Active Project Filtering**: Properly filter inactive projects from API responses

**YAML Frontmatter**
- **Title Attribute**: Fixed removal of title attribute from YAML frontmatter to prevent conflicts
- **Header Duplication**: Prevented doubled headers when sections are renamed

**CLI Tool (MDT-077)**
- **Enhanced UX**: Improved delete operations with visual feedback
- **Path Management**: Added enhanced flags for better path handling
- **Validation**: Comprehensive project validation utilities

### 📚 Documentation

**Architecture Documentation**
- **Technical Debt**: Documented critical technical debt in server project management
- **Refactoring Guides**: Added comprehensive refactoring documentation for MDT-082
- **CLI Guides**: Enhanced CLI project management documentation

**Internal Improvements**
- **Import Organization**: Standardized imports with path aliases and fixed symlink issues
- **Code Structure**: Improved component organization with consistent naming conventions

---

## v0.7.1 (2025-11-14)

### 🎉 New Features

**CLI Project Management Tool (MDT-077)**
- **Command-line Interface**: Comprehensive CLI for project CRUD operations
- **Interactive Mode**: Guided project creation with template support
- **Non-Interactive Mode**: Automation-friendly commands for CI/CD pipelines
- **Template Operations**: Import and export project configurations
- **Integration Ready**: Works seamlessly with existing ProjectService architecture

**Flexible Section Matching (MDT-052)**
- **User-Friendly Format**: MCP tools now accept section names like "Description" or "1. Description"
- **No Exact Syntax Required**: Eliminates need for precise "## 1. Description" markdown format
- **Improved AI Integration**: Makes it easier for AI assistants to work with ticket sections
- **Backwards Compatible**: Still supports exact markdown heading syntax
- **Helpful Error Messages**: Provides section suggestions when section not found

### 🚀 Improvements

**Enhanced Ticket Creation Workflow**
- **Comprehensive Prompt Template**: Updated `prompts/mdt-ticket-creation.md` with detailed guidelines
- **Critical Rules**: Clear rules to avoid common mistakes when creating tickets
- **MCP Tool Examples**: Practical examples for using MCP tools effectively
- **Quality Checklist**: Before-submitting checklist ensures high-quality tickets
- **Diagram Guidelines**: Best practices for including technical diagrams

**Project Rebranding**
- **Consistent Naming**: Updated from 'md-ticket-board' to 'markdown-ticket' throughout
- **Portable Scripts**: Changed shebang to `#!/usr/bin/env bash` for better compatibility
- **Port Configuration**: Production frontend moved from port 5173 to 3070
- **Package Naming**: Consistent project/package ID across all components

**Docker Configuration**
- **MCP Stdio-only Option**: New `docker-compose.mcp-stdio-only.yml` for traditional stdio transport
- **Flexible Transport**: Choose between HTTP and stdio MCP transports in Docker

### 🐛 Bug Fixes

**Ticket Numbering in Subdirectories (MDT-071)**
- **Critical Fix**: Resolved duplicate ticket numbers when `.mdt-next` file is missing
- **Subdirectory Support**: Now correctly handles CRs in subdirectories like `docs/CRs/`
- **Path Resolution**: Uses `getCRPath()` to find correct CR directory before scanning
- **Verified Fix**: Tested with both root-level and subdirectory CR paths

### 📚 Documentation

**Streamlined README**
- **41% Reduction**: Reduced from 423 to 250 lines for better readability
- **Improved Quick Start**: MCP setup integrated directly into Quick Start section
- **AI-First Focus**: Clearer positioning as AI-powered development tool
- **Visual Workflow**: Added Mermaid diagram showing AI-human collaboration phases
- **Better Organization**: Moved Quick Start after value proposition for immediate clarity

**Enhanced Docker Guide**
- **71% Reduction**: Streamlined from 578 to 166 lines
- **bin/dc Documentation**: Added comprehensive guide for Docker wrapper script
- **Configuration Focus**: Practical usage patterns for CONFIG_DIR and CONFIG_DISCOVER_PATH
- **Quick Reference**: Problem-solution pairs for common troubleshooting scenarios

**Improved Ticket Templates**
- **Artifact-Specification Format**: Better structure for ADR-style tickets
- **Tables and Lists**: Replaced prose with scannable tables and bullet points
- **Specific File Paths**: All changes include exact file paths and line numbers
- **Measurable Criteria**: Clear acceptance criteria with specific test cases

### 🔧 Technical Details

**Start Script Improvements**
- **Portable Shebang**: All scripts use `#!/usr/bin/env bash` for cross-platform support
- **Better Package Detection**: Improved patterns for detecting package.json files
- **Production Fixes**: Corrected frontend startup to use `bun run preview`

**Section Validation**
- **Flexible Matching**: SimpleSectionValidator now includes `normalizeForMatching()` function
- **Smart Normalization**: Strips markdown syntax and numbering for comparison
- **Error Messaging**: Provides helpful suggestions when sections don't match

---

## v0.7.0 (2025-11-12)

### 🎉 Major New Features

**Complete Docker Containerization**
- **Full Docker Architecture**: Production-ready container deployment with multi-environment support
- **Simplified Docker Scripts**: `bin/dc` wrapper script for easy Docker Compose management
- **Multi-Stage Builds**: Optimized containers with proper dependency management
- **Volume Mounting**: Flexible project mounting with custom configurations
- **Health Checks**: Built-in container health monitoring and endpoints

**Advanced Configuration Management (MDT-073)**
- **CLI Configuration Tool**: Runtime configuration management via command-line interface
- **Environment Variable Support**: Dynamic path configuration through environment variables
- **Centralized Config Handling**: Robust fallback logic for configuration discovery
- **Production Config Management**: Persistent configuration in Docker environments

**Enhanced Project Discovery UI (MDT-076)**
- **"No Projects Found" Interface**: Comprehensive UI when no projects are configured
- **Configuration-Driven Discovery**: Step-by-step guidance for project setup
- **Smart Path Suggestions**: Intelligent recommendations for project paths

### 🚀 MCP Server Enhancements

**HTTP Transport Improvements**
- **Phase 2 Features**: Advanced MCP HTTP transport with session management
- **Streamable HTTP Support**: Implementation of 2025-06-18 MCP specification
- **Container Optimization**: HTTP transport eliminates docker-exec overhead
- **Enhanced Security**: Rate limiting, origin validation, and authentication options

**Tool Consolidation**
- **40% Token Reduction**: Continued optimization of MCP tools for efficiency
- **Section-Based Operations**: 84-94% more efficient than full document updates
- **Quiet Mode**: Reduced output for cleaner integration with AI assistants

### 🛠 Development Infrastructure

**Production Deployment**
- **Deployment Scripts**: Comprehensive npm scripts for production environments
- **Workspace Management**: npm workspaces for shared dependency resolution
- **Multi-Environment Support**: Development, staging, and production configurations
- **Build Optimization**: Improved build processes with proper TypeScript compilation

**Code Organization**
- **Shared Package Migration**: Consolidated shared code under `@mdt/shared` package
- **TypeScript Path Mapping**: Clean import structure across frontend and backend
- **Module Resolution**: Fixed ES module compatibility issues

### 🐛 Bug Fixes

**Docker Environment**
- **Permission Issues**: Resolved nginx and nodejs user permissions in containers
- **Module Import Fixes**: Fixed backend module resolution in Docker environments
- **Build Compatibility**: Resolved npm ci workspace compatibility issues
- **Production Dependencies**: Fixed dependency management for production builds

**Configuration System**
- **Hardcoded Path Elimination**: Replaced all hardcoded paths with configurable constants
- **Environment Variable Support**: Added robust fallback logic for configuration paths
- **CLI Production Fixes**: Ensured configuration CLI works in production environments

### 📚 Documentation

**Docker Guide**: Comprehensive Docker deployment documentation with examples
- Architecture overview and container configuration
- Development and production deployment patterns
- Troubleshooting common Docker issues
- Volume mounting and project configuration examples

**Configuration Documentation**: Complete guide for MDT-073 configuration management
- CLI tool usage and examples
- Environment variable configuration
- Production deployment configuration patterns

### 🔧 Technical Improvements

**Build System**
- **npm Workspaces**: Proper workspace configuration for monorepo management
- **TypeScript Compilation**: Complete server migration to TypeScript
- **Shared Dependencies**: Optimized shared package management
- **Production Builds**: Streamlined build processes for deployment

**Development Experience**
- **Auto-Discovery**: Improved project auto-discovery mechanisms
- **Development Scripts**: Enhanced npm scripts for development workflows
- **Environment Detection**: Better development vs production environment handling

---

## v0.6.0 (2025-10-18)

### Bug Fixes
- **Smart Link URL Duplication**: Fixed critical bug where ticket links would show duplicated base URLs (e.g., `http://localhost:3075http://localhost:3075/...`).
- **Project Creation SSE Events**: Resolved event ID mismatch issues when creating new projects that could cause UI inconsistencies.
- **Stale Closure in Ticket Updates**: Fixed state update prevention that could stop board view updates when tickets were modified.
- **API Endpoint Consistency**: Updated AddProjectModal to use correct `/api/directories` endpoint for directory discovery.
- **Navigation Race Conditions**: Resolved race conditions in smart link navigation that could cause broken links.

### Improvements
- **Smart Links Reliability**: Comprehensive fixes for URL duplication issues, ensuring ticket references display correctly without duplicated base URLs.
- **Project Management**: Enhanced project ID validation and duplicate detection to prevent configuration conflicts.
- **MCP Tool Optimization**: Finalized 40% token reduction improvements through tool consolidation and efficient section-based operations.
- **Link Classification**: Improved absolute URL recognition for ticket links, preventing conflicts with regular web URLs.
- **Automatic Git Worktree Exclusion**: Project discovery now automatically excludes git worktrees to prevent duplicate project detection and confusion.
- **File Watcher-based Project Lifecycle**: Improved automatic detection of project creation, deletion, and configuration changes without requiring manual refresh.

### Planning & Architecture
- ~~**MCP Transport Requirements**: Created requirements for future MCP Streamable HTTP transport implementation (MDT-071 - declined)~~.
- **Server TypeScript Migration**: Planned migration of server architecture to TypeScript for better type safety (MDT-072).
- **Docker Infrastructure**: Planned simplification of Docker containerization architecture (MDT-055).
- **Content Sanitization**: Planned MCP content sanitization with conservative security approach (MDT-068).

---

## v0.5.0 (2025-10-14)

### New Features
- **Smart Links**: Automatic conversion of ticket references (MDT-001) to clickable links with hover previews. Navigate between related tickets instantly.
- **Table of Contents**: Auto-generated ToC for all markdown documents with persistent button state. Quickly jump to any section within long tickets.
- **H1 Title Management**: Automatic standardization and management of H1 headers in tickets to maintain consistent formatting across projects.
- **Enhanced MCP Tools**: New `update_cr_section` tool for updating specific ticket sections (98% more efficient than full document updates).
- **Event History Dev Tool**: Advanced development tool for tracking and debugging real-time events and listener management.

### Improvements
- **Document View Enhancement**: Clickable labels and persistent sorting preferences in the documents view for better navigation.
- **Path Selector Logic**: Improved project switching logic with immediate ticket clearing to prevent cross-project data errors.
- **Cross-Project Operations**: Enhanced drag-and-drop between projects with proper view mode preservation.
- **Layered Architecture**: Complete backend refactoring to clean layered architecture improving maintainability and scalability.
- **Real-time Updates**: Enhanced file system change detection for more reliable markdown updates across all views.
- **Security Improvements**: Strengthened path validation and access controls for multi-project environments.

### Bug Fixes
- **Cross-Project Errors**: Fixed critical bugs causing data corruption when switching between projects rapidly.
- **Drag-and-Drop Issues**: Resolved stale closure problems that caused 404 errors during cross-project ticket operations.
- **Build Process**: Fixed ES module import issues and TypeScript compilation problems in shared libraries.
- **Mermaid Rendering**: Fixed diagram rendering and placeholder corruption issues.
- **Event Management**: Complete resolution of stale closure bugs throughout the application using useRef patterns.

### Technical Improvements
- **Component Architecture**: Applied useRef pattern consistently across all components to prevent React stale closure bugs
- **TypeScript Configuration**: Replaced ES module workarounds with proper TypeScript configuration
- **Build Optimization**: Removed tracked compiled JS files and improved shared library compilation
- **Event System**: Enhanced SSE event handling with better error prevention and cleanup

---

## v0.4.0 (2025-10-02)

### New Features
- **URL-based Routing**: Navigate directly to specific tickets and views using URLs. Share links to tickets or open them directly from the address bar.
- **Mermaid Diagram Support**: Render Mermaid diagrams in markdown documents with fullscreen viewing, adaptive scaling, and intuitive zoom controls.
- **Document Filtering**: Filter documents and tickets by multiple criteria for easier navigation in large projects.
- **Collapsible Directories**: Organize document view with collapsible directory trees for better navigation.
- **Section-based MCP Updates**: Efficient CR updates through MCP tools that modify specific sections instead of entire documents, saving up to 98% of tokens.

### Improvements
- **Document Sorting**: Added date display and sorting functionality for documents in the document view.
- **Frontend Logging**: Implemented autostart feature for early log capture during development.
- **MCP Documentation**: Comprehensive updates to MCP tools documentation with section-based operations.
- **Ticket Interface**: Consolidated description and rationale fields into unified Ticket interface.

### Bug Fixes
- **Date Sorting**: Fixed broken date sorting for ISO strings and missing lastModified fields.
- **Drag-and-Drop**: Resolved drag-and-drop issues with optimistic UI updates.
- **Event System**: Fixed bugs in event handling and project creation.
- **MCP Server**: Resolved ES modules import issues and stdout contamination.
- **Counter API**: Fixed syntax errors in counter API implementation.

### Technical Improvements
- Rate-limiting for status endpoint to improve performance
- Enhanced frontend logger with better debugging capabilities
- Upgraded dependencies and configurations
- TypeScript ES modules compilation fixes

---

## v0.3.0 (2025-09-11)

### New Features
- **Badge Components**: Enhanced visual display of ticket attributes with styled badges
- **Project Editing**: Added capability to edit project names and document paths
- **Backlog Management**: Hide/show functionality for backlog tickets in board view
- **MCP Development Tools**: New MCP server for real-time development log access
- **Shared Core Architecture**: Unified architecture across frontend and backend components

### Improvements
- **ScrollArea Enhancement**: Implemented auto-hide scrollbars with improved UX
- **Project Selector**: Enhanced hover effects and improved layout design
- **Sorting Fixes**: Resolved sorting issues for newly created tickets
- **On Hold Status**: Fixed drag-and-drop functionality and UI improvements for On Hold tickets
- **Documentation**: Updated ticket creation guides for better consistency

### Bug Fixes
- Fixed Rejected tickets appearing in wrong Kanban column
- Resolved On Hold ticket visibility issues in board view
- Improved drag-and-drop behavior for On Hold status tickets
- Removed non-functional cache clear button

---

## v0.2.1 (2025-09-09)

### Bug Fixes
- **On Hold Status**: Fixed visibility of tickets with "On Hold" status in the board view
- **Documentation**: Updated ticket creation guide for better clarity and consistency

### Known Issues
- **Cache Clean Button**: Currently non-functional, will be addressed in future release

---

## v0.2.0 (2025-09-09)

### New Features
- **Enhanced Ticket Viewer**: Comprehensive attribute display with structured block layout showing all ticket details
- **Relationship Attributes**: Full support for ticket relationships (depends on, blocks, related tickets)
- **Status Toggle Buttons**: Quick status changes directly from Kanban columns
- **Real-time Updates**: SSE-based live updates with optimistic UI
- **Improved Sorting**: Fixed list view sorting with proper date field handling

### Improvements
- **TicketCode Component**: Better ticket identifier formatting and display
- **MCP Documentation**: Comprehensive API documentation and browser console integration guide
- **Attribute Simplification**: Streamlined CR attributes for better usability
- **Markdown Compatibility**: Fixed ToC anchor compatibility with GitHub

### Bug Fixes
- Fixed frontend compilation errors after attribute changes
- Resolved Board component state synchronization issues
- Fixed list view sorting not working properly
- Fixed markdown anchor compatibility issues

---

## v0.1.0 (2025-09-07)

### Core Features
- **Kanban Board Interface**: Visual drag-and-drop ticket management
- **Multi-Project Support**: Manage multiple projects from single dashboard
- **Document Viewer**: Tree navigation with markdown rendering
- **MCP Server Integration**: Model Context Protocol for AI assistant integration
- **Project Configuration**: Dual-configuration system (global registry + local config)

### User Interface
- **Board/List/Docs Switcher**: Toggle between different view modes
- **Add Project Modal**: Complete project creation workflow
- **Duplicate Detection**: Smart ticket numbering with conflict resolution
- **Responsive Design**: Dark/light theme support

### Technical Infrastructure
- **File System Integration**: Real-time file watching and updates
- **Configuration Management**: TOML-based project and user settings
- **Markdown Storage**: All tickets stored as markdown with YAML frontmatter
- **TypeScript**: Full type safety throughout the application

### Documentation
- Comprehensive README with setup instructions
- MCP integration guides for AI assistants
- Project management documentation
- Development and testing guides
