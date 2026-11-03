---
code: MDT-272
creationId: 2269d79f-4768-4d84-a268-b228bdc168bc
status: Proposed
dateCreated: 2026-11-03T20:58:47.749Z
type: Feature Enhancement
priority: Medium
relatedTickets: MDT-269,MDT-089,MDT-168,MDT-183,MDT-248
dependsOn: MDT-271
phaseEpic: MDT-251
---

# Add persistent owner notifications for application updates

## 1. Description

### Requirements Scope
- `full` — outcome requirements; final UX and architecture are deferred.
- Parent epic: [MDT-251 — Make MDT available as an app](./MDT-251-mdt-app.md).
- Source research: [MDT-269](./MDT-269-research-self-update-and-notifications.md), [findings](./MDT-269/research.md).
- Gap register: [gap-analysis.md](./MDT-269/gap-analysis.md).
- Planning status: Proposed; this ticket does not establish delivered behavior.

### Problem
- Existing Sonner feedback disappears; the diagnostic event history is not a persistent user inbox.
- Update availability, check failures and a stale open tab need different feedback and audience rules.

### Affected Areas
- `frontend/`, `server/`, `shared/`, `domain-contracts/`, browser preferences and SSE access policy.

### Gap Analysis

| Gap | Current state | Required outcome |
|---|---|---|
| G5 | Toasts and bounded in-memory diagnostic events only | Persistent, deduplicated update notices with explicit read/dismiss/snooze behavior |
| G6 | Global SSE events without project IDs can reach scoped readers | Owner audience enforced on snapshot, live event and browser cache |
| G7 | No build-mismatch/reload notice | Users can distinguish a newer available release from new code already serving |

## 2. Desired Outcome

### Success Conditions
- Owners can find pending update information after a toast expires, inspect notes/instructions and manage per-version visibility.
- Existing Sonner handles brief manual-action feedback; a typed notification model permits later producers without converting every ticket event into a notice.

### Constraints and Scope
- Update notices serve the native local installation track; Docker-specific notices, image checks and container update controls are out of scope.
- Depend on authoritative release discovery and running build identity.
- Installation-wide notice facts survive backend restart outside the checkout; personal read/dismiss/snooze is browser-only and scoped by installation/notice.
- Reuse existing SSE with snapshot/resync, preserving lazy file watchers.
- Exclude update execution, cross-device accounts, OS/browser push, email and migration of all existing toasts.
- Owner update notices are private. Shared-viewer reload notices are deferred until a separate audience decision.

## 3. Open Questions

| Decision | Required resolution |
|---|---|
| UX placement | Choose badge/list/settings entry and accessible action flow through a UX spec |
| Retention/snooze | Define bounded history, retention and snooze choices before implementation |
| Identity/auth transitions | Define browser state isolation for installation change, owner logout and access downgrade |

## 4. Acceptance Criteria

- [ ] AC-1: A newer release appears as a persistent owner notice containing current/target version, check freshness, notes and installation-appropriate guidance; it remains discoverable after transient feedback expires and page reload.
- [ ] AC-2: Repeated snapshots, repeated SSE events, reconnect and backend restart produce one active notice for the same installation/channel/target release.
- [ ] AC-3: Read, dismissed and snoozed states have documented distinct effects; they persist across browser reload, do not suppress a newer release, and do not hide current release status from update settings.
- [ ] AC-4: Two tabs on the same origin observe personal notice-state changes without initiating extra upstream release checks; another installation does not inherit those changes.
- [ ] AC-5: A successful manual check produces brief feedback without duplicating notices. Repeated background failures update dated status without repeated error toasts; unavailable never renders as up-to-date.
- [ ] AC-6: Initial load and reconnect fetch authoritative state; an event lost during disconnect is recovered. No new browser polling fallback or per-notice SSE connection is introduced.
- [ ] AC-7: Anonymous/scoped readers cannot read owner notices through any snapshot method, SSE payload or cached UI. Owner logout/downgrade immediately clears visible protected state; projectless global events do not bypass the audience check.
- [ ] AC-8: Browser read/dismiss/snooze preferences never write backend user/global configuration; release facts and operation facts never rely solely on browser storage.
- [ ] AC-9: When the frontend's embedded build differs from a verified running backend build, the owner sees a separate reload notice; checking for a release alone never claims the running application updated.
- [ ] AC-10: Reload is explicit and preserves or warns about active unsaved input through an established dirty-state policy; no background event forces navigation/reload.
- [ ] AC-11: Notice actions are keyboard-operable with accessible names/focus behavior; severity is understandable without color, live announcements do not repeat on deduplicated events, and browser notification permission is never requested.
- [ ] AC-12: Actions use validated/allowlisted destinations; unsupported installations show manual guidance and no enabled execution control. Existing unrelated success/error toasts and project SSE updates continue working.

## 5. Verification

- Browser journeys cover available/check-failed/reload states, reload persistence, dismissal/snooze, newer release, multi-tab and installation isolation, reconnect and unsaved input.
- Negative API/SSE/browser tests cover anonymous access, scoped read sessions, owner logout/downgrade and global event filtering.
- Test accessibility and existing toast/file-update regressions. Do not infer browser readiness from component-only tests.
