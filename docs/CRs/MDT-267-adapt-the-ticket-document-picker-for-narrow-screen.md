---
code: MDT-267
creationId: d8dc8406-0b7e-4b0d-a9c2-d8a5e7ac2a35
status: Proposed
dateCreated: 2026-11-02T08:08:38.056Z
type: Feature Enhancement
priority: Medium
relatedTickets: MDT-248
---

# Adapt the ticket document picker for narrow-screen use

## 1. Description

MDT-248 delivers a searchable, owner-scoped document picker as a collision-aware popover in both reader panes. Its early UX mockups also proposed a bottom sheet below 640px. That alternate presentation is a follow-up; the shipped popover remains functional on narrow screens.

## 2. Desired Outcome

Evaluate and implement a narrow-screen picker presentation with adequate touch targets and useful tree/search space. Preserve the same document hierarchy, source paths, selected/other-pane markers, keyboard/focus/Escape handling and opposite-pane actions. Do not create a second navigation state machine.

## 3. Acceptance Criteria

- Agree a breakpoint/presentation against actual available reader space.
- Keep both Main and Reference access, history and selected documents intact.
- Verify touch, keyboard, search, long names, compact reader and fullscreen on short/narrow viewports.
- Update canonical surface specs, live styleguide and tests to the approved presentation.

## 4. Context

Follow-up from MDT-248 closure. Current functionality is documented in docs/design/surfaces/ticket-viewer.spec.md and ticket-side-doc.spec.md. The sheet shown in older mockups is a design exploration, not a shipped claim.