# Reader interaction architecture proposal

Status: **Proposed**. Investigation for [MDT-289](../MDT-289-reader-interaction-ownership.md), against source commit `aed1eef8` on 2026-11-16. No production changes. Implementation follows MDT-248 acceptance and a fresh shared baseline.

## Recommendation

Use a **functional decision core, explicit reader commands and scoped browser effects**, composed with the existing state owners. The useful change is to make navigation ordering and resource lifetimes explicit. Extracting one large controller hook would leave those problems intact.

The critical distinction is **route committed versus display ready**: record main-history visits from the committed URL immediately, even while previous content remains painted; restore selection/scroll only when the destination source is ready. These are separate milestones, not one effect gated on displayed content.

## Backlog coverage

| Area | Ticket | Boundary |
| --- | --- | --- |
| Markdown and link resolution | [MDT-287](../MDT-287-markdown-link-resolution-ownership.md) | Shared resolution policy and explicit preprocessing/rendering stages |
| Documents workspace | [MDT-288](../MDT-288-document-workspace-ownership.md) | Derived tree operations, workspace commands and picker lifecycle |
| Reader interactions | [MDT-289](../MDT-289-reader-interaction-ownership.md) | Navigation, viewport effects, reference content and composition |
| Settings | [MDT-278](../MDT-278-improve-settings-navigation-and-visual-hierarchy.md) | Reuse the existing proposed workspace redesign; avoid a duplicate refactor ticket |

MDT-248 continues to own pin-editor delivery and acceptance. MDT-278 does not absorb it. Completed MDT-283 source/session work stays complete.

## Existing authorities to retain

| Owner | State or lifetime | Consequence for this refactor |
| --- | --- | --- |
| [useReaderSourceSession](../../../frontend/src/components/TicketViewer/useReaderSourceSession.ts:25) | Source qualification/acquisition, reference persistence wiring, main-history composition | Keep its ordering and acquisition contracts; do not make it a general interaction controller |
| [useMainPaneHistory](../../../frontend/src/components/TicketViewer/useMainPaneHistory.ts:53) | Main visits for one viewer-open lifetime, across ticket/repository promotion | Commands ask this owner to navigate/save; they do not copy its history into another reducer |
| [useSidePane](../../../frontend/src/components/TicketViewer/useSidePane.ts:38) and existing session storage | Per-project reference history, hidden/open state, titles and positions; durable session survives reader close | Preserve hide/reveal/discard and current-file idempotence; main visits remain independent |
| Existing ticket-document navigation/content/realtime hooks | Selected path, pending selection, content loading and live tree changes | Preserve their authority and wait conditions rather than adding another selection/content snapshot |
| [useReaderPaneLayout](../../../frontend/src/components/TicketViewer/useReaderPaneLayout.ts:8) | Actual-width layout and compact pane focus | Presentation lifetime remains separate from histories |
| [readerNavigatorContext](../../../frontend/src/components/TicketViewer/readerNavigatorContext.ts:12) | Navigator overlay target | Overlay target and compact active pane are distinct state; do not merge them |
| Existing delivery adapters, route builders and pane controls | Link/ticket delivery, URL construction, toolbar, navigation, outline and content rendering | Reuse these seams; MDT-287 separately owns link policy |

Route project codes, API project identity, filesystem paths and ticket API paths have different contracts. Keep conversions explicit through existing adapters; avoid a generic string called `path` that silently changes meaning across boundaries.

## Concrete problems and proposed boundaries

| Current evidence | Proposed boundary | Benefit |
| --- | --- | --- |
| [Promotion](../../../frontend/src/components/TicketViewer/index.tsx:498), [Back/Forward](../../../frontend/src/components/TicketViewer/index.tsx:525) and [main open](../../../frontend/src/components/TicketViewer/index.tsx:610) repeat ticket/repository route decisions | A small pure target-to-route policy used by navigation commands | One conversion rule; consistent source identity and fewer branch-specific fixes |
| [URL history commit](../../../frontend/src/components/TicketViewer/index.tsx:432) and [display/scroll readiness](../../../frontend/src/components/TicketViewer/index.tsx:678) are intertwined with the host | Explicit route-observation and target-qualified viewport boundaries | Keep early history recording while preventing restoration onto stale content |
| [Capture-phase scroll](../../../frontend/src/components/TicketViewer/index.tsx:399), animation frames, focus/Escape and layout effects sit beside rendering | Cohesive viewport and reader-chrome adapters with scoped cleanup | Browser resources have visible owners and lifetimes |
| [Reference acquisition](../../../frontend/src/components/TicketViewer/TicketSidePane.tsx:252) owns cache, cancellation, loading, previous-document fallback and rendering in one component | A reference-content owner consumed by the pane view | Requested source and displayed last-good source remain explicit; lifecycle can be verified independently |
| Reference and main panes already share controls but have different history, error and restoration semantics | Keep distinct views; share proven leaf presentation only | Avoid a universal pane with a growing set of mode flags |

At this source revision, TicketViewer has 1,176 lines / cognitive complexity 364; TicketSidePane has 562 lines / cognitive complexity 118. These identify coordination hotspots. Success is simpler ownership and lower combined complexity across all changed/new production files, not only shorter entry files.

## Proposed composition

Names below describe responsibilities, not a mandatory new module per box. Select exact files/interfaces during implementation preflight.

```mermaid
flowchart TB
  Host[Reader composition] --> Views[Distinct pane views and shared controls]
  Host --> Commands[Reader navigation commands]
  Host --> Source[Existing source and session coordinator]
  Commands --> Policy[Pure target and route decisions]
  Commands --> Models[Existing main and reference histories]
  Commands --> Effects[Router and scoped viewport effects]
  Source --> Models
  Route[Committed URL] --> Visits[Record main visit]
  Visits --> Models
  Ready[Matching displayed source is ready] --> Effects
  Content[Reference content owner] --> Views
  Models --> Views
```

1. **Derived targets, not a new store.** Project existing route/history data into a small discriminated target: ticket document versus repository document. Keep `MainPaneLocation`, URL formats and persisted reference-session schema intact. Reuse existing path utilities and builders behind the target policy.
2. **Commands with narrow capabilities.** Main open, Back/Forward and promotion orchestrate existing owners through explicit operations such as reading position, stepping history and navigating. Pass the capabilities each operation needs rather than a bag of setters or the entire viewer state. Reference hide/reveal/discard and chrome actions need not share the main-navigation lifetime.
3. **Viewport effects qualified by source.** A restore request carries the destination identity and a generation tied to its pane/viewer lifetime. Cancel superseded work on navigation, project change and close. Reuse existing cancellation/generation techniques; main and reference work must not invalidate each other through one global epoch.
4. **Reference content with its current lifetime.** Retain the component-lifetime, project-partitioned cache and injected fetch/parser adapters. Keep requested target separate from displayed last-good document. Preserve hidden-pane acquisition, stale-response rejection, title callbacks, toast/inline-error behavior and live scroll-map reads. No additional global content cache.
5. **Distinct presentation and interaction lifetimes.** Keep resize/fullscreen, compact focus, navigator/settings/trace dismissal, inert state and announcements in cohesive React/DOM boundaries. Reuse existing controls and provider placement. Do not add DOM wrappers or change selectors merely to pass refs.

The present main restore uses an apply-and-hold animation-frame loop, with up to 300 height-wait attempts and five held frames; reference restore uses a different, single-frame effect. Preserve each algorithm initially. Sharing an effect implementation is justified only after its timing contracts are shown to match.

## Navigation ordering to preserve

| Operation | Required order and ownership |
| --- | --- |
| Main Back/Forward | Capture outgoing scroll; ask main history for its target; convert/navigate using the target, even if the old ticket is still painted; observe the committed URL; apply pending ticket selection when its tree exists; restore position when matching content is ready |
| Promote reference to main | Capture reference position; resolve its ticket/repository target; dispatch existing navigation/restore intent; consume the reference once and announce promotion; finish restoration against destination content |
| Open or reveal reference | Use the existing delivery seam and session owner; reopening the current document reveals it without appending a visit; content and viewport owners follow that reference target |
| Close/reopen | Clear viewer-open main history and cancel departed DOM/request work; retain the project reference session and preserve the existing ticket-open hydration gate |
| Switch project | Qualify acquisition and cancel departed source effects; select the appropriate project reference session; preserve main history's viewer-open lifetime and existing persistence ordering |

Promotion consumes the reference when navigation is dispatched, as today; this proposal does not change it to wait for destination fetch success. Capture-phase scroll must remain ahead of click handlers because a route/content swap can clamp the outgoing scroller before ordinary scroll listeners record it.

## Alternatives

| Approach | Assessment |
| --- | --- |
| One large `useReaderController` | Moves existing coupling and produces a wide interface. Reject. |
| One global reducer/store or a state-machine library | Replaces established owners with different lifetimes and adds migration cost. No demonstrated need. |
| A universal configurable pane | Main/reference histories, loading fallbacks and viewport timing differ. Reuse existing controls first. |
| Composed owners, pure policy and explicit commands | Makes coordination testable while preserving current authorities. Recommended. |

## Delivery as one coherent ticket

1. **Preflight after MDT-248 acceptance:** characterize exact callers, failures, effect ordering and mutation paths; execute one shared baseline. Verify target readiness/failure cases before moving effects.
2. **Navigation:** consolidate target/route decisions and main commands, with real-owner tests for route commits, Back/Forward and promotion. Preserve route builders and source/session APIs.
3. **Viewport and chrome:** give restoration/capture, cleanup and dismissal/focus responsibilities explicit owners; verify navigation while loading, compact/fullscreen and close/reopen behavior.
4. **Reference resource and composition:** isolate request/cache/fallback ownership; reduce host/pane coordination and reuse existing presentation. Characterize any shared view seam before extracting it.
5. **Close the delivery:** run shared final verification and compare all changed/new production files together; update implemented architecture/surface owners only after code is verified.

These are commits/tasks within MDT-289, not new tickets per hook. Focused verification accompanies each step; the full baseline/final evidence is shared.

## Evidence and unresolved characterization

Executed against unchanged production source at `aed1eef8`:

| Lane | Command | Result |
| --- | --- | --- |
| Reader units/components | `bun test --isolate --timeout 60000 frontend/src/components/TicketViewer/TicketViewer.test.tsx frontend/src/components/TicketViewer/TicketSidePane.test.tsx frontend/src/components/TicketViewer/reader-uat.test.tsx frontend/src/components/TicketViewer/useMainPaneHistory.test.tsx frontend/src/components/TicketViewer/useReaderSourceSession.test.tsx` | 68 passed, 0 failed; 224 assertions across 5 files |
| Reader browser journeys | `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts tests/e2e/ticket/reader-document-navigation.spec.ts --workers=1` | 50 passed, 2 failed; exit 1 |

The two browser failures reproduce existing pin-editor evidence from [MDT-283](../MDT-283/result.md):

- [Held drag/cancel case](../../../tests/e2e/ticket/reader-document-navigation.spec.ts:72): after drop, Save pins remains disabled instead of enabled (assertion line 95).
- [Settings return case](../../../tests/e2e/ticket/reader-document-navigation.spec.ts:108): reordered Document 1 remains `requirements.md` instead of `tasks.md` (assertion line 123).

Keep both cases and assertions. Their acceptance remains with MDT-248; this snapshot is useful investigation evidence, not a green implementation baseline. Logs are local diagnostics under `/tmp/mdt-reader-design-evidence/`; the commands and results above are the durable record.

Before implementation, characterize repository/HTML display readiness against ticket readiness, reference failure while prior content remains displayed, and frame/fullscreen reset behavior across close/reopen. These are open preservation questions, not confirmed defects or permission to change behavior. Add meaningful owner-level transition tests where existing coverage is insufficient.

Final verification includes reader browser journeys, owning frontend units, types/lint/build, dependency scan/fixtures and combined complexity/retained-debt review. Preserve independent histories, A/B/A project isolation, URL/anchor behavior, storage formats, DOM/accessibility and Escape/focus priority. No runtime library addition is proposed.
