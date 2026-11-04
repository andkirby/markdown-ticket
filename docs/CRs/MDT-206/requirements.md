# Requirements: MDT-206

**Source**: [MDT-206](../MDT-206-epic-swimlane-board.md)
**Generated**: 2026-08-08

## Overview

MDT-206 adds an epic swimlane board layout selected from the existing app header view switcher. The feature must preserve flat-board behavior, show epics as lane headers instead of cards, keep ticket drag-and-drop status-only, and surface MDT-205 epic lifecycle guard errors through the lane header action.

## Constraint Carryover

| Constraint ID | Must Appear In |
|---------------|----------------|
| C1 | `architecture.md` layout invariants; `tests.md` Playwright layout assertions |
| C2 | `architecture.md` helper ownership; helper tests |
| C3 | `architecture.md` epic classification rule; regression tests |
| C4 | `architecture.md` CSS boundary; implementation review |

## Non-Ambiguity Table

| Concept | Final Semantic (chosen truth) | Rejected Semantic | Why |
|---------|-------------------------------|-------------------|-----|
| Board layout mode | `flat` and `swimlanes` are board layout modes persisted in browser storage and selected by the icon-only app-header view switcher. | Swimlanes becomes a separate route or a Board-local inline toggle. | Design 3 treats Swimlanes as a peer view while sharing the board route/container. |
| Epic lane eligibility | A lane appears for explicit `level: epic` tickets that are visible and usable, plus a final `No epic` lane. | Infer all `phaseEpic` strings as lane owners. | MDT-205 makes explicit `level: epic` the primary signal. |
| Ticket lane key | A child ticket belongs to the matching explicit epic by `phaseEpic` ticket code; missing/unusable targets fall to `No epic`. | Dragging a ticket can reassign `phaseEpic`. | Cross-epic reassignment is out of scope and must be intentional. |
| Epic progress | Terminal children are `Implemented`, `Rejected`, and `Partially Implemented`. | Only `Implemented` counts as terminal. | The CR names all three statuses as terminal for progress. |
| Epic lifecycle | Lane header actions update the epic ticket status through the existing update path. | Epics are dragged as cards in swimlane mode. | In swimlane mode the epic is the lane, not card content. |
| Swimlane card badges | Swimlane cards hide attribute badges by default and expose a local Show badges toggle. | Force the global board badge settings to hide badges everywhere. | The compact swimlane scan is local to swimlanes; flat board cards keep existing behavior. |
| Epic ticket opening | An icon button beside the lifecycle action and the clickable epic key both open the existing epic ticket viewer. | Add a new epic detail modal. | Reusing the ticket viewer avoids a parallel epic surface in this pass. |
| Lane label layout | The lifecycle action sits directly under the progress bar; the collapse chevron sits on the status-and-count row aligned right; the title word-wraps; no color dot precedes the title; the epic key uses the shared TicketCode component. | Pin actions to the lane bottom, ellipsis the title, or render a bespoke lane key. | A dense, scannable lane header that matches ticket-card key typography. |
| Lane scroll model | The outer board provides synchronized two-axis scroll; each lane column scrolls independently within a per-lane max-height. | A single synchronized surface that forces the whole lane to grow with the longest column. | Long lists in one status must not stretch the lane or the board. |
| Lane collapse | Clicking the whole lane label toggles collapse; collapsed lanes reflow to a horizontal full-width summary bar (title + key + status + count + progress + actions) with the body hidden. | A dedicated chevron-only button, or a collapsed lane that leaves a tall sticky label column behind. | A dense, scannable list of collapsed epic summaries (design3 §8). |
| Epics URL | Swimlanes has a deep-linkable `/prj/:code/epics` route, mirroring `/list`. The layout is derived from the URL at render time. | A localStorage-only layout with no URL; or `/swimlanes` (internal name users never see). | `/epics` matches the user-facing label and the domain noun (the lane axis is epics). |
| Default View | The Settings → Default View preference (Board, Epics, List) is the authoritative source for the bare-project-path landing redirect; the switcher keeps it in sync. | A write-only preference ignored by routing, or a separate `lastBoardListMode` key that drifts. | "Default View" = "the view I land on", which is what users expect. |
| Control sizing | Icon-button controls use the `--sz-control` (32px) token for the hit target and `--sz-icon` (16px) for the glyph. | Hardcoded px per component (30×28px button, 14px icon). | One tokenized standard, documented in the styleguide. |
| Collapse default + persistence | All lanes are collapsed by default; the expanded-lane set persists to localStorage across reloads. | Expanded-by-default with no persistence, or a collapsed-set that grows stale. | A compact first-load view; the user's expand choices survive reload. |
| Show closed | A toolbar toggle (off by default) hides epic lanes whose epic is Implemented so the board focuses on active work. | Always showing closed epics, or hiding them with no way to reveal. | Active work is the default; closed epics are opt-in. |
| Collapsed key-before-title | In the collapsed bar, the epic key block sits before the title on a single line. | Title-then-key inside a column, forcing two lines. | A scannable one-line summary per collapsed epic. |
| Toolbar search (swimlane) | A search field in the swimlane toolbar (beside Hide empty / Show badges / Show closed) filters the **epic lane list by the epic ticket's own key or title** — matching runs on **epic tickets only**. An epic lane stays when its epic key/title matches (showing all its tickets); every other lane, **including the No-epic lane**, is removed while the query is active. Matching is by **title only** (case-insensitive substring) or **ticket key**, accepting `ABC-012` (full zero-padded), `12` (bare number), and `ABC-12` (simplified, normalized to zero-padded). Presentation-only: no ticket mutation, epic progress unchanged. | Matching **child tickets** (title/key of tickets inside lanes) — the search narrows the epic list, not the cards inside it; that is the header global filter's job. Also: searching fields other than title/key. | A "narrow the board to the epics I care about" control — the lane list is the filter target, and the query means "which epic", never "which ticket". |
| Column collapse (swimlane) | Swimlane status columns collapse from their header into a 44px rail (status dot + click-to-expand), hiding that column's drop zones in every lane. State is keyed by primary status in the shared `mdt-settings-collapsed-columns` key, so a status collapsed in one view collapses in the other. Column collapse and lane collapse are independent. | A per-view column-collapse key, or a collapsed column that keeps accepting drops. | "Collapsible like the Board page" means the same memory and mechanism — no second source of truth. |

---
Use `requirements.trace.md` for canonical requirement rows and route summaries.

## UAT round 10: live epic grouping

**BR-2.6** (additive): When an external ticket-file change updates an epic's `level` or a child's `phaseEpic` while the board is open, the board shall reconcile the affected ticket from authoritative data and update epic lanes, cards, child counts and progress without a page reload. Promotion, demotion, assignment, reassignment and clearing must reflect the latest persisted state. Existing live status updates and external-reference refresh behavior remain intact.

Review clarification (2026-11-03): BR-2.6 includes a child **created after the board opens**, then assigned to an already-open epic, including assignment while the creation refresh is pending. All add/change/delete events must converge on latest persisted state, including absent/cleared values, simultaneous status and refs. The existing epic reader displays authored Markdown and metadata, not a generated child list: child assignment does not rewrite the epic body. Reader updates to its own file must respect ticket/project selection and response ordering.
