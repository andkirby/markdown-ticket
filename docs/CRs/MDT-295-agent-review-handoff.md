---
code: MDT-295
creationId: 9cb64dfa-c0ac-4186-8365-0f1e5acd3ddf
status: Proposed
dateCreated: 2026-11-25T08:01:38.028Z
type: Feature Enhancement
priority: Medium
phaseEpic: MDT-294
---

# Add In Review status for agent handoffs

## 1. Description

### Requirements Scope

- Full — represent a verified implementation awaiting a human review decision as a canonical ticket status.

### Problem

- The implementation workflow can reach its human review milestone while the ticket still appears as work in progress.
- Agent and UI status surfaces need a shared value so the handoff is visible from any normal ticket entry point.

### Affected Areas

- Ticket status contracts, persistence, board and list display, CLI, native tools, and MCP.
- The MDT workflow's handoff, retry, and human closure steps.

## 2. Desired Outcome

### Success Conditions

- An MDT workflow automatically sets In Review when it reaches the human review handoff with the required verification and independent review completed.
- Reviewers can find queued tickets in the board, list, and status filters. The built-in board surfaces In Review visibly within In Progress, and the agent-oriented layout can give it its own column immediately after In Progress.
- A review can lead to further work in In Progress or to resolution under the existing approval policy. In Review remains active for dependency satisfaction and epic closure.

### Constraints

- Use the canonical status through supported ticket update operations and existing access rules.
- A retry of the same handoff is idempotent and respects a ticket that has since advanced or returned for changes.
- A stopped, failed, or incomplete run leaves the ticket in its current workflow state. Human approval continues to govern automatic workflow closure.
- Existing ticket files and deployments remain readable. Determine how historical free-text review-like statuses should be handled during compatibility review.

## 3. Open Questions

| Area | Decision to resolve |
| --- | --- |
| Handoff | Identify the durable workflow signal, evidence pointer, and status guard used for resume and retry |
| Integration | Decide how directly operated agents outside the managed workflow signal readiness |
| Presentation | Confirm the compact review group and how the agent-oriented layout is selected |

## 4. Acceptance Criteria

- [ ] Authorized users and agents can write and read In Review through the supported UI, CLI, native, and MCP paths, and other board sessions see the status update.
- [ ] A verified run entering human review queues the ticket exactly once. Failed, interrupted, and stale runs leave the current ticket status intact.
- [ ] A request for changes can return the ticket to In Progress, and subsequent verified work can re-enter review.
- [ ] In Review leaves dependent work and an epic's closure governed by existing completion rules.

## 5. Verification

- Run status round-trip checks across the normal ticket interfaces and a workflow handoff scenario covering success, retry, changes requested, and explicit closure.
