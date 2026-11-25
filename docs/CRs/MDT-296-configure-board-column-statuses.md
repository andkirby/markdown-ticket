---
code: MDT-296
creationId: e7759b9a-1d5b-44d9-a83c-829d8ad58771
status: Proposed
dateCreated: 2026-11-25T08:01:53.719Z
type: Feature Enhancement
priority: Medium
phaseEpic: MDT-294
relatedTickets: MDT-149,MDT-295
---

# Configure how board columns group ticket statuses

## 1. Description

### Requirements Scope

- Full — let projects control how canonical ticket statuses appear on the board.

### Problem

- The board has fixed groupings. On Hold shares In Progress and Rejected shares Done. Teams cannot promote either to a dedicated column through project configuration.
- Teams need to change which queues are prominent without moving or rewriting tickets.

### Affected Areas

- Project configuration and validation.
- Flat and swimlane boards, including mobile navigation and drop destination behavior.

## 2. Desired Outcome

### Success Conditions

- Projects can configure ordered, named columns that display one or more canonical statuses. A status can be displayed as a dedicated column or an identifiable group within another column.
- A project can give On Hold or Rejected its own column, then swap that slot to In Review once the status is available. The displaced status can be reassigned to its original group through the same configuration.
- A column with several statuses has predictable behavior for a general drop. The destination or prompt is explicit and independent of the display order of its statuses.

### Constraints

- Projects without overrides keep the built-in layout and existing visibility behavior for On Hold and Rejected.
- Layout changes preserve ticket status, dependency satisfaction, and epic lifecycle semantics.
- Each status has a unique effective placement. Partial overrides and invalid configuration have a documented fallback that keeps tickets discoverable.
- Flat, swimlane, and mobile layouts share the effective mapping and respect current project access permissions.

## 3. Open Questions

| Area | Decision to resolve |
| --- | --- |
| Configuration | Define the project format, defaults, validation messages, and fallback behavior |
| Presentation | Evaluate responsive behavior for more than four columns and visible grouping within a column |
| Drop policy | Reconcile explicit general-drop behavior with the existing column-default investigation in MDT-149 |

## 4. Acceptance Criteria

- [ ] A valid project configuration changes column order, labels, and placement. Flat and swimlane views agree, and every configured column is reachable on mobile.
- [ ] With In Review available, a project can replace a dedicated On Hold or Rejected slot with In Review and fold the displaced status back into In Progress or Done. Existing tickets keep their stored statuses.
- [ ] A missing or malformed override uses documented fallback behavior, and duplicate or unknown mappings produce a clear diagnostic.
- [ ] A general drop into a grouped column has a predictable, valid destination or presents the applicable status choices.

## 5. Verification

- Exercise legacy defaults, dedicated and grouped statuses, a slot swap, invalid configuration, cross-project isolation, and responsive navigation.
