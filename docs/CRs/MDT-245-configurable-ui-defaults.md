---
code: MDT-245
status: Proposed
dateCreated: 2026-09-05T13:21:08.027Z
type: Feature Enhancement
priority: Medium
---

# Standardize MDT control tooltips

Choose one tooltip mode for MDT's interface: **Native** uses browser tooltips and browser timing; **MDT** uses themed tooltips with a 200 ms first-hover delay. Proposed default: **MDT**. Native is a fallback, not an off switch.

## Architecture

- **One preference.** Store the mode in this browser and apply it across MDT routes and projects. No server configuration, numeric delay setting, or `ticketsPath` change.
- **One tooltip per trigger.** Each participating control supplies one label or description. The shared implementation renders either a native `title` without mounting Radix tooltip behavior, or the MDT tooltip without a native duplicate. The choice is global; wiring is explicit, not a document-wide `title` rewrite.
- **MDT timing stays local.** The shared tooltip owns the 200 ms delay and the 300 ms window to switch within a group. Keyboard focus opens it without waiting. Menus keep their own state and dismissal behavior.
- **Scope.** Cover MDT-owned tooltips, including those already using the shared tooltip. Start with the view switcher, Sort, and Density, then migrate remaining interface tooltips before calling the mode global. Preserve semantic titles (such as iframe names) and authored content; rich previews and hover cards are not tooltips.

## Acceptance criteria

- [ ] Switching Native ↔ MDT takes effect without a reload and persists after reload and across projects in the same browser. Each in-scope trigger shows only the selected tooltip type, including controls migrated in either direction. Semantic titles and authored content are unchanged.
- [ ] In Native mode, the browser controls timing and no Radix tooltip mounts for an in-scope trigger. In MDT mode, a cold group waits 200 ms; moving to a sibling within 300 ms of closure skips the wait; moving to a cold group does not.
- [ ] MDT tooltips appear on keyboard focus without waiting, dismiss on Escape without moving focus, and stay readable in narrow layouts. In either mode, controls retain accessible names, tab order, actions, and touch usability. Important explanations do not depend on hover.
- [ ] In MDT mode, opening Sort or Density clears visible and pending tooltips in its group; closing the menu does not replay them. In both modes, menu dismissal, focus, and selection still work.

[Technical notes, verification, and deferred proposals](MDT-245/technical-notes.md)
