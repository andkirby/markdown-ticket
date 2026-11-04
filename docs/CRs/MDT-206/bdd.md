# BDD: MDT-206

## Overview

The BDD scenarios cover the swimlane board as a user-visible board layout selected from the app header. They are grouped around mode switching, lane composition, status-only drag/drop, epic lifecycle actions, lane visibility controls, and the toolbar ticket search (round 7).

## Acceptance Strategy

- Browser E2E exists and is required: Playwright under `tests/e2e/board/`.
- Scenarios stay architecture-agnostic; constraints such as synchronized scrolling, terminal progress math, semantic CSS, and legacy epic badge compatibility are closed through `mdt:tests`.
- The initial eight-scenario budget is historical; current scenarios include subsequent UAT rounds and are listed in `bdd.trace.md`.

## Test-Facing Contract Notes

- New selectors must be registered in `tests/e2e/utils/selectors.ts`; tests must not guess class names.
- Navigate directly to the isolated project route in each Playwright test.
- Cross-epic drag coverage must assert no valid drop highlight and no persisted status or `phaseEpic` mutation.
- Epic close guard coverage may use an injected failing update path or backend response, but it must assert the user-visible blocker names.

## Execution Notes

Planned E2E file:

```bash
bun run test:e2e -- tests/e2e/board/swimlane-board.spec.ts --project=chromium
```

---
Use `bdd.trace.md` for canonical scenario records and coverage links.

## UAT round 10: live epic grouping

- **live_epic_level_change_updates_board** (BR-2.6): Given an open board with an ordinary ticket, when its persisted level changes to epic, then it becomes a lane and ceases to be a card without reload; demotion removes the lane and restores the ticket card.
- **live_epic_membership_change_updates_board** (BR-2.6): Given an open board and valid epic lanes, when a child's persisted `phaseEpic` is assigned, reassigned or cleared, then its card moves to the appropriate lane and affected counts and progress update without reload.
- In both scenarios, use actual file-change events and assert that other simultaneous metadata changes and external references remain accurate. Verify independent observing clients and a subsequent reload agree with the live state.

Review clarification (2026-11-03): `live_epic_membership_change_updates_board` begins with the epic open and **no child yet**; create the child, then assign it both before and after the creation list read settles. Verify a second observing board and an open epic reader: authored body stays unchanged, while returning to the epic board shows current membership. Verify the reader updates its own persisted metadata/body under reordered detail reads.
