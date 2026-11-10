---
code: MDT-278
creationId: 1ec3acaa-2821-423a-957c-6c7ed4f34e74
status: Proposed
dateCreated: 2026-11-09T13:43:51.095Z
type: Feature Enhancement
priority: Medium
relatedTickets: MDT-248,MDT-167,MDT-168,MDT-238
---

# Improve Settings navigation and visual hierarchy

## 1. Description

### Requirements Scope

- `full`

### Problem

- User review on 2026-11-09 found the current Settings interface difficult to scan and in need of a separate UX redesign.
- Reader pinned-document customization needs a focused editor now; its delivery must not depend on rebuilding the whole Settings interface.
- Existing browser-local preferences, owner-managed configuration, and project sharing controls need clear grouping and scope cues.

### Affected Areas

- Settings navigation, grouping, labels, control presentation and responsive layout.
- Design specifications and executable styleguide settings examples.

### Scope

- In scope: audit the current Settings experience, propose clearer information hierarchy and navigation, and implement the user-approved redesign.
- In scope: make each setting's scope, edit permissions, save behaviour and validation feedback understandable.
- Out of scope: delivering pinned document tabs or their focused settings editor; MDT-248 owns that work.
- Out of scope: changing configuration storage, access enforcement, or building a declarative registry; MDT-168 and MDT-238 own those concerns.

## 2. Desired Outcome

- Users can recognise where a setting belongs and reach it without searching unrelated groups.
- Browser-local, owner-wide and project settings have clear scope and permission cues.
- Settings remain usable on narrow and short viewports, with long labels and keyboard navigation.
- Existing values and established save/cancel behaviour survive the redesign.

## 3. Open Questions

| Area | Decision needed |
| --- | --- |
| Navigation | Which grouping and navigation arrangement best supports the audited tasks? |
| Scope | How should owner-wide, browser-local and project-specific controls be distinguished? |
| Feedback | Which save, dirty-state and error patterns should be shared? |
| Delivery | Which improvements can reuse the current contracts independently of MDT-238? |

## 4. Acceptance Criteria

- [ ] Capture and audit representative existing Settings tasks before proposing a replacement.
- [ ] Agree the redesigned navigation and hierarchy with the user before implementation.
- [ ] Preserve access checks, saved values and contextual entry points, including pinned ticket documents.
- [ ] Verify relevant empty/loading/error/read-only, keyboard, narrow and short viewport states.
- [ ] Update canonical settings specs, mockups and production styleguide examples.

## 5. Verification

- Design review traces finding a setting through editing, saving/cancelling and returning to the originating task.
- Browser and focused automated regression checks verify approved flows and existing preference/configuration persistence.
- User acceptance is recorded separately from automated test results.