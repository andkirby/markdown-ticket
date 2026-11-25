---
code: MDT-297
creationId: eae0bda8-2a92-4094-83d8-b4f19318788c
status: Proposed
dateCreated: 2026-11-25T08:02:07.556Z
type: Feature Enhancement
priority: Medium
phaseEpic: MDT-294
dependsOn: MDT-296
---

# Add direct status drop targets to Done

## 1. Description

### Requirements Scope

- Full — let a user select the exact resolution during a drag on the board.

### Problem

- Dropping a ticket on Done opens a resolution dialog. Users who already know the outcome need a second action to apply it.

### Affected Areas

- Drag-and-drop on flat and swimlane boards.
- Existing resolution chooser, accessible status actions, and mutation feedback.

## 2. Desired Outcome

### Success Conditions

- While dragging an eligible ticket to Done, the user can choose a clearly labeled Implemented, Partially Implemented, or Rejected drop target.
- Dropping on an exact target applies that status through the existing mutation path in one action. Dropping on the general Done area opens the resolution chooser.
- The same status choices are reachable by keyboard and through a touch-friendly action.
- If project configuration moves a resolution into a different column, Done offers only the applicable resolutions.

### Constraints

- Show direct drop targets only during an applicable drag. Use names and a visible active target to make the outcome clear.
- Honor the same allowed statuses and write permissions as the existing status change action.
- Preserve cancellation, failed-update rollback, and swimlane membership during status-only changes.

## 3. Open Questions

| Area | Decision to resolve |
| --- | --- |
| Interaction | Choose target placement and hover behavior that keep the card list usable and support moves within a grouped column |
| Accessibility | Confirm how users reach equivalent choices without dragging |

## 4. Acceptance Criteria

- [ ] Each exact Done drop target writes its named status once and skips the dialog.
- [ ] A general drop on the built-in Done column opens the existing chooser. Cancelling leaves the ticket unchanged.
- [ ] Exact targets and the chooser reflect eligible resolutions in the effective column mapping. A Rejected column removes Rejected from Done's choices.
- [ ] Keyboard and touch users can select the same statuses. Read-only users cannot mutate tickets, and rejected writes restore the prior presentation.

## 5. Verification

- Check each named target and the general drop on flat and swimlane boards, then verify alternative input, remapping, cancellation, and failure handling.
