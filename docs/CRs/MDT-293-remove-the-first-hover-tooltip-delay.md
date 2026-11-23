---
code: MDT-293
creationId: d9ca72b6-03b5-40d8-ada1-fb7005814e8c
status: Implemented
dateCreated: 2026-11-23T09:39:13.385Z
type: Bug Fix
priority: Medium
implementationDate: 2026-11-23
---

# Remove the first-hover tooltip delay

## 1. Problem

- In the header view switcher (Board, Epics, List, Docs), the first tooltip can take about a second. Moving directly to another button is faster; clicking elsewhere brings back the wait.
- These buttons use native `title` tooltips. The browser/OS controls their hover delay; no content is being loaded. The app's existing tooltip uses a 50 ms hover delay.
- Use the shared tooltip in the view switcher. Other native tooltips are out of scope.

## 2. Acceptance criteria

- [x] The first view label and the first label after an outside click open within 150 ms of hover, without a warm-up hover.
- [x] Moving between view buttons updates the tooltip. Keyboard focus shows the label, Escape dismisses it, and the buttons still navigate.

## 3. Verification and review

- The Chromium regression failed before the change (no app tooltip). It now covers first hover, adjacent hover, cold hover after a click, focus, and Escape using the browser clock. All 16 switcher E2E tests and 13 related unit tests passed; frontend TypeScript and scoped ESLint passed.
- Review accepted: native titles were removed only from the switcher. The same four buttons retain their labels, pressed states, and navigation. No shared timing or dependency changes.