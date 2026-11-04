# Architecture: MDT-206

## Overview

MDT-206 adds a second board layout while preserving the existing flat board. `App.tsx` is the route table; `ProjectRouteHandler` composes `useViewModeRouting`, which derives the board layout from the URL and owns view preferences; `Board.tsx` remains the orchestrator for filtered tickets, sort preferences, optimistic status updates, and update errors; a new `SwimlaneBoard` owns epic grouping, lane controls, progress, and guarded lane-column drops.

## Pattern

Pattern: sibling layout component with pure lane-model helpers.

Rationale: the flat `Column` component is status-column specific. Swimlanes add a second axis, so the epic lane model belongs in a dedicated component instead of branching `Column` into two responsibilities.

## Runtime Flow

```mermaid
flowchart LR
  App["App.tsx route table"] --> Handler["ProjectRouteHandler"]
  Handler --> Switcher["ViewModeSwitcher icon group"]
  Handler --> Mode["useViewModeRouting: URL and view preferences"]
  Mode --> Board["Board.tsx"]
  Board --> Tickets["displayTickets"]
  Tickets --> Swimlane["SwimlaneBoard"]
  Swimlane --> Helpers["helpers.ts lane model"]
  Swimlane --> Cards["TicketCard via local draggable wrapper"]
  Swimlane --> BadgeToggle["local Show badges state"]
  Swimlane --> EpicOpen["open epic ticket icon"]
  EpicOpen --> Viewer["existing ticket viewer route"]
  Swimlane --> Drop["lane-column useDropZone"]
  Drop --> BoardDrop["Board handleDrop(status, ticket)"]
  Swimlane --> EpicAction["lane lifecycle action"]
  EpicAction --> Update["onTicketUpdate(epic, status)"]
```

## Module Boundaries

- `frontend/src/App.tsx`: route table only. `frontend/src/components/routes/ProjectRouteHandler.tsx` composes the project page; `routes/hooks/useViewModeRouting.ts` owns URL-derived mode and persisted view preferences, per the frontend-routes owner doc.
- `frontend/src/components/ViewModeSwitcher/`: owns the icon-only Board / Swimlanes / List / Docs peer control with semantic labels.
- `frontend/src/components/Board.tsx`: owns passing display tickets and update callbacks into `SwimlaneBoard`, and preserving the flat board branch unchanged when mode is `flat`.
- `frontend/src/components/SwimlaneBoard/index.tsx`: owns rendered swimlane UI, lane controls, lifecycle controls, and lane-column drop targets.
- `frontend/src/components/SwimlaneBoard/helpers.ts`: owns pure epic classification, lane-key resolution, progress calculation, and lane visibility helpers.
- `frontend/src/components/SwimlaneBoard/swimlane-board.css`: owns semantic swimlane classes and Design 3 token consumption.
- `frontend/src/components/TicketCard.tsx`: owns optional badge-row rendering; default remains visible for existing flat-board callers, swimlanes pass `showBadges=false` until the local toolbar toggle is enabled.
- `tests/e2e/utils/selectors.ts`: owns stable test selectors for swimlane controls and lanes.
- `tests/e2e/board/swimlane-board.spec.ts`: owns user-visible acceptance coverage.

## Invariants

- Epics are never rendered as cards in swimlane mode.
- Cross-epic drops must fail in both `canDrop` and the drop handler.
- Lane progress uses `Implemented`, `Rejected`, and `Partially Implemented` as terminal statuses.
- `No epic` is the trailing fallback lane for tickets with no valid explicit epic target.
- Swimlane ticket-card badges are hidden by default and toggled only through swimlane-local presentation state.
- The epic open icon calls the existing ticket open path; it does not introduce a second epic detail surface.
- Flat board behavior is unchanged when board mode is `flat`.
- Styling uses semantic classes and existing tokens; no Alpine/mock-data architecture is copied from `design3.html`.

## Error Philosophy

Epic Activate/Close actions use the existing ticket update path. If MDT-205 rejects close because children remain non-terminal, the lane header action surfaces the same error message/details through the existing toast path. UI pre-computation may disable the Close button when blockers are known, but server rejection remains authoritative.

## UX Notes

The durable design specs now match the implementation boundary: Swimlanes is a peer control in the app header, but Board and Epics share the board container, with layout derived from their distinct project routes (`/prj/:code` and `/prj/:code/epics`).

## Rollback

Remove the `SwimlaneBoard` import/render branch from `Board.tsx` and the Swimlanes item from `ViewModeSwitcher`; the existing flat board remains the default branch and can continue to render without the swimlane files.

## Extension Rule

Future epic detail modal, side-rail, or zoom-filter work must compose around `SwimlaneBoard`; it must not move lane grouping or status mutation ownership out of the Board/Swimlane boundary.

## UAT round 10: live-update boundary

The board groups the ticket state supplied by `useProjectManager`; the swimlane helper is not the owner of file synchronization. The watcher emits partial ticket metadata, and `useSSEEvents` routes changes to `useProjectManager`. The current canonical detail fetch applies only `refs` and `externalRefs`, leaving `level` and `phaseEpic` stale. Reconcile authoritative board-relevant fields at that existing boundary, preserving project-selection and per-ticket stale-response guards, optimistic-update behavior, and external-reference resolution. Do not treat a partial SSE payload containing a code as a complete ticket. Any eventual implementation must handle field removal and overlapping changes, and avoid clobbering newer state with an older response.

### Round-10 reviewed implementation decision (2026-11-03)

Use the existing **unified list** as the authoritative board snapshot for every ticket add/change/delete, rather than blending a partial SSE patch, a detail response and a list response. The unified read retains canonical/projected capabilities, resolved external refs and worktree metadata; a local-only detail must not replace projected entries. Invalidate pending reads immediately at event receipt, debounce only the next read, and namespace request deduplication by selection/invalidation generation. Reject outdated lists, including A-to-B-to-A selection. While local writes are pending, retain optimistic state and reconcile after all writes settle; never skip an arbitrary first SSE echo. Deletion and clears are snapshot replacements. Reconnect refreshes tickets as well as projects.

The existing reader displays Markdown and metadata for its selected ticket; there is no dynamic epic-child panel. Child assignment leaves authored epic Markdown intact. Its own full-detail reads require cleanup/generation guards for identity, event ordering and deletion; metadata list changes must not restart older content fetches or overwrite newer reader content. No new SSE fields or automatic Markdown edits are required.

Same-project registry refreshes retain current ticket/optimistic state. Clearing the board belongs to a changed project identity, not a replacement project object from discovery.

The production project route passes the selected manager `updateTicket` into the existing `ProjectView.updateTicketOptimistic` callback slot. That path updates local state immediately, awaits the PATCH, and participates in the same snapshot write barrier. `ProjectView` standalone fallback is not the production route mutation owner. Selection clearing belongs to `useTicketReconciliation`, keeping same-ID refresh policy with ticket state.
