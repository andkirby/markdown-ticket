---
code: MDT-278
creationId: 1ec3acaa-2821-423a-957c-6c7ed4f34e74
status: Implemented
dateCreated: 2026-11-09T13:43:51.095Z
type: Feature Enhancement
priority: Medium
relatedTickets: MDT-248,MDT-167,MDT-168,MDT-238
implementationNotes: Implemented accepted Settings workspace and bounded storage coordination/accent API, with integrated lifetime/focus fixes. Result docs/CRs/MDT-278/result.md. Full frontend1586/0, server104/0, shared18/0, browser117pass/two original MDT-248 failures, final Settings9/0. Builds/types/lint and graph gates pass; baseline boundary/Knip/OpenAPI debt and user acceptance remain explicit.
implementationDate: 2026-11-18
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
- In scope: the accepted autosave prerequisite—coordinate existing config writers within this process and add a narrow selector-accent mutation that preserves unrelated state. Existing storage authorities and access policy remain unchanged.
- Out of scope: delivering pinned document tabs or their focused settings editor; MDT-248 owns that work.
- Out of scope: redesigning configuration storage ownership, changing access enforcement, or building a declarative registry; MDT-168 and MDT-238 own those concerns. The Settings shell reuses the existing pin editor with local Apply/Cancel presentation; MDT-248 pin acceptance remains separate.

## 2. Desired Outcome

- Users can recognise where a setting belongs and reach it without searching unrelated groups.
- Browser-local, owner-wide and project settings have clear scope and permission cues.
- Settings remain usable on narrow and short viewports, with long labels and keyboard navigation.
- Existing values, feature commit boundaries and contextual return behaviour survive the redesign; ordinary scalar choices use the accepted autosave model.

## 3. Accepted Decisions

| Area | Decision |
| --- | --- |
| Navigation | Seven task categories and bounded catalog search; canonical target focus and one route-backed return entry |
| Scope | Per-row browser, installation, owner-wide and captured-project scope; capability filtering before indexing |
| Feedback | Ordinary scalar autosave with draft/revision/retry; local Apply/Cancel for compound editors; explicit access commands |
| Delivery | Reuse existing writers, domain descriptors/schemas and feature editors; bounded config-write coordination and accent PATCH are prerequisites |

## 4. Acceptance Criteria

- [x] Capture and audit representative existing Settings tasks before proposing a replacement.
- [x] Agree the redesigned navigation and hierarchy with the user before implementation.
- [x] Preserve access checks, saved values and contextual entry points, including pinned ticket documents.
- [x] Verify relevant empty/loading/error/read-only, keyboard, narrow and short viewport states.
- [x] Update canonical settings specs, mockups and production styleguide examples.

## 5. Verification

- Design review traces finding a setting through editing, saving/cancelling and returning to the originating task.
- Browser and focused automated regression checks verify approved flows and existing preference/configuration persistence.
- The [Settings search follow-up](MDT-278/followup-result.md) records verification of the main-area layout, keyboard focus, and return to browsing.
- User acceptance is recorded separately from automated test results.

## 8. Clarifications

### UAT Session 2026-11-21

- Grouped card badges, ticket identity and project colors in Appearance with a live card and project chip. Added Markdown sizing and a link testing area.
- Agreed one Close command. The project editor opens above Settings and returns to the selected project. Project details shows access level and links to the project's controls in Access.
- Added BR-3.1 through BR-3.4 in the current requirements, scenarios, architecture, tests and tasks. The [UAT brief](MDT-278/uat.md) records the execution plan.
- Refined BR-3.1 to separate Appearance by use. Ticket card controls have their own preview. The project card and chip show the same project accent alongside shared color controls.
