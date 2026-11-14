# MDT-279 implementation plan

Baseline: `66da8642`; scope and acceptance: [ticket](../MDT-279-frontend-architecture-guardrails.md).

## Goals and sequence

1. Capture behavior and dependency baselines. Characterize supplied data, mutation denial/success/failure, sorting and standalone selection. Run the four named browser specs before production edits.
2. Remove Board's competing data owner. A controlled adapter consumes caller data; a standalone adapter calls the existing manager. Both render the same Board content. Keep the public import path and DOM/selectors stable.
3. Remove mirrored sorting. Read supplied preferences directly; only an unsupplied preference uses local state and the existing board storage slot.
4. Complete the isolated, four-hour dependency-cruiser comparison; record fixtures, real graph differences, limitations and a justified recommendation.
5. Verify the final candidate, reconcile the architecture owner, review scope and make focused commits.

## Ownership and design

| Concern | Before | Target |
| --- | --- | --- |
| Production caller | `ProjectRouteHandler → ProjectView → Board` | Same caller and import; route manager supplies data, error, refresh and mutation. |
| Controlled Board | Starts a second manager even for null/empty supplied state. | Adapter has no project acquisition/subscription hook. Explicit `selectedProject`, including null, selects controlled mode. |
| Standalone Board | Board's manager discovers/selects projects and reconciles writes. | A small standalone adapter owns exactly that manager; no separate store or provider. |
| Ticket snapshot | Caller plus hidden local manager. | Existing route or standalone manager only; Board retains pending presentation, not another snapshot. |
| Mutation | Callback or hidden manager, selected with function-identity branches. | Explicit callback; standalone uses its manager's awaited `updateTicket`, which already applies optimistic changes and reconciles on settlement. No changes to general manager/operation semantics. |
| Position ledger | Obtained indirectly from hidden manager; callback path bypasses position arguments. | Reuse `useTicketPosition` as Board interaction state. Preserve successful hold/restore behavior; do not retain a manager for these helpers. |
| Project switch | Pending Board presentation can outlive its project. | Key the shared content by project identity; old pending settlement cannot alter a newly mounted project's interaction state. Suppress unmounted failure presentation. |
| Sort | Copied prop plus timer; multiple readers use the copy. | One effective value drives grouping, Column, SwimlaneBoard and controls. Supplied changes call upstream persistence; fallback changes use the existing storage API. |

Prefer ordinary component composition and focused hooks over context, a new state library, a generic controller framework or a frontend-wide reorganization. Keep `Board.tsx` as the existing rendering owner; extract only ticket-move/pending behavior if necessary for cohesion. No extraction solely to move a red metric into a new file.

Standalone's current fire-and-forget optimistic wrapper cannot expose write rejection to Board. The adapter will use the same manager's awaited mutation instead, allowing the ticket's required rollback behavior without changing the shared mutation hook. Record this wiring correction separately from preserved success behavior.

## Preservation and verification

- AC-1–4: focused colocated Board tests, including null/empty controlled mode, immediate sort rerenders, standalone reload, single callback/denial, confirmation/failure, positions and pending-project isolation. Characterize existing working cases first; identify ownership/sort regression cases as the intended corrections.
- AC-5/8/11: pinned isolated trial, fixed fixture matrix, before/after graph, bounded effort and recommendation. No production gate, manifest/lockfile change or exception expansion.
- AC-6/9: `bun run fe:test`, `bun run lint:frontend`, `bun run validate:ts`, `bun run build:all`, `bun run check:modules`, `bun run test:modules`, route-rule probes and the ticket's four browser specs through the wrapper. Record command outcomes and baseline failures separately.
- AC-7: `ts-metrics --json --all` on every changed/new frontend artifact plus `ts-metrics --red frontend/src`; explain retained existing debt.
- AC-10: update [route architecture](../../architecture/frontend-routes-architecture.md) with verified Board ownership; lint Markdown and check local links.
- Review actual diff, test integrity, data authorities, dependency delta, unchanged permanent policy and unrelated dirty paths before committing.

Baseline observations: frontend suite 1,399 passed / zero failed; the four named browser specs 37 passed. Board MI 11.43 / CC 42 / CoC 108 (red); ProjectView 20.75 / 35 / 64 (existing red); route handler 18.55 / 27 / 43 (yellow).

## Mutation boundary and evidence

- Modify: `frontend/src/components/Board.tsx`, `ProjectView.tsx`, `routes/ProjectRouteHandler.tsx`; narrow Board helper/test files in `frontend/src/components/`; route architecture owner; MDT-279 ticket and its subdocuments.
- Create: focused Board helper/test files only where consumed; this plan, `result.md`, `dependency-cruiser.md` and reproducible isolated material in `poc/`.
- Delete: none planned.
- Preserve all unrelated dirty design, styling, ideas and MDT-278/280 paths. Root manifests, locks, permanent module rules/exceptions and CI are excluded.
- Execution logs/graphs: `/tmp/mdt-279-evidence/`; distill durable outcomes into ticket subdocuments. Trial installation: `/tmp/mdt-279-cruiser/`, pinned `dependency-cruiser@18.7.2`.
- Re-plan if a fix requires shared hook semantics, other roadmap refactors, broader route lifecycle changes or expanded permanent enforcement.

Documentation impact: UPDATE_REQUIRED. The route architecture owns route integration and single data authority; event-system and auth owners retain their existing contracts. No server restart or deployment is required.
