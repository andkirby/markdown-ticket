---
code: MDT-294
creationId: c71ea6b6-4ae0-47a6-b961-e52ec5eb6339
status: Approved
dateCreated: 2026-11-25T08:00:58.861Z
type: Feature Enhancement
priority: Medium
level: epic
---

# Make board workflows configurable and reviewable

## 1. Description

### Requirements Scope

- Full — improve agent handoff to reviewers, board column configuration, and status selection when dropping a ticket.

### Problem

- Agents reaching the user review step have no canonical status to surface tickets awaiting a review decision.
- The board hard-codes which statuses share a column, so teams cannot adapt the layout to their workflow.
- A general drop on Done opens a separate chooser even when the user already knows the desired resolution.

### Affected Areas

- Ticket workflow and agent-facing status updates.
- Project configuration and flat, swimlane, and mobile board views.
- Board drag-and-drop and keyboard-accessible status selection.

## 2. Desired Outcome

- Give reviewers a distinct queue after In Progress in the agent-oriented layout. A compact layout can show the same queue as a visible group within In Progress.
- Let project configuration place canonical statuses in their own columns or group them with other statuses. Changing the layout preserves saved ticket statuses.
- Let a user drop directly on a named resolution while retaining the chooser for a general drop.

## 3. Delivery Scope

| Child | Outcome |
| --- | --- |
| [MDT-295](MDT-295-agent-review-handoff.md) | A canonical In Review status and an explicit automated transition at the review handoff |
| [MDT-296](MDT-296-configure-board-column-statuses.md) | Ordered project-level mappings with support for dedicated and grouped canonical statuses |
| [MDT-297](MDT-297-done-status-drop-targets.md) | Exact status targets in Done that follow the configured mapping |

- [Research and external precedents](MDT-294/research.md)

## 4. Acceptance Criteria

- [ ] An agent finishing a verified handoff can queue the ticket for human review. The reviewer can send it back for changes or approve completion through the existing closure rules.
- [ ] A project can switch between dedicated In Review, On Hold, or Rejected columns and grouped layouts through configuration. Each status remains discoverable and existing ticket statuses are preserved.
- [ ] Users can select Implemented, Partially Implemented, or Rejected directly during a drag when the status is mapped to Done, including access to the same choices via keyboard.

## 5. Verification

- Exercise agent handoff and human review end to end, including a retry and a return for changes.
- Verify configured layouts, status visibility, and exact status writes on the flat and swimlane boards, with mobile and read-only coverage.
