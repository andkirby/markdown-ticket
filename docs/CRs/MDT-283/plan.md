# MDT-283 reader source/session refactor

Baseline: `1ed1ac10`. Scope and acceptance: [ticket](../MDT-283-reader-session-ownership.md).

## Decision and maintenance cost

READY for the bounded preservation slice below. The user requested implementation
of the next epic child; MDT-282 dependency readiness passes. TicketViewer currently
mixes source qualification, repository loading and reference persistence into a
1,253-line presentation/composition surface. Its reader models are already split,
but their lifetime wiring has no directly testable production boundary; the
existing persistence probe mirrors host effects instead of consuming that wiring.

Extract `useReaderSourceSession` beside TicketViewer. It qualifies incoming ticket
metadata against the route, delegates ticket acquisition to `useTicketRealtime`,
loads repository main content through the existing fetch/parser, and composes
`useSidePane` plus its project store and `useMainPaneHistory` with their existing
lifetimes. Clear persisted and live reference state through one discard command.

TicketViewer remains the route/selection applier and owns promotion, scroll DOM,
keyboard/focus, announcements, layout, disclosures and pane rendering. Existing
ticket-document navigation/content/realtime hooks remain their authorities. This
is a source/session boundary, not a replacement reader controller or cache.

Local precedent: `useTicketRealtime`, `useReaderPaneLayout` and the MDT-279 Board
boundary separate resource ownership from presentation. Adapt that composition
pattern. Retaining the scattered wiring leaves the test seam missing; moving all
reader callbacks/state into a controller only relocates the whole responsibility.

## Ownership and preservation

| Concern | Authority and invariant |
| --- | --- |
| Route ticket | The route key qualifies supplied metadata before `useTicketRealtime`; delayed prior-source reads cannot become the next ticket |
| Repository main | Existing `defaultFetchContent`/`parseDocument`; preserve cancellation, loading/error presentation and current fetch dependencies |
| Reference session | `useSidePane` and project-keyed `sidePaneSessions`; hydrate hidden, retain independent histories, preserve storage format/cap and project isolation |
| Main history | `useMainPaneHistory`; active for the current viewer-open, including ticket/repository route transitions; close clears main visits only |
| Navigation and presentation | Existing route builders, selection/content/realtime hooks and TicketViewer handlers; preserve promotion/Back, both-pane delivery, scroll and Escape behavior |

The only production caller is `ProjectOverlays → TicketViewer`; its props, rendered
tree, selectors, providers and DnD hierarchy stay unchanged. Preserve relative
ordering of ticket acquisition, reference hydration/save, repository loading and
main-history lifetime effects. Presentation effects remain in the host; the models
must initialize/reset before its existing location-commit effect runs.

MDT-248 is still in UAT r21. Its pending pin-editor/drag acceptance is not this
ticket's scope. No concurrent source edits are present in the affected files.
Do not change its tasks, acceptance status, settings/pin code, tests or assertions.

## Executed baseline

| Check | Result |
| --- | --- |
| `bun run fe:test` | 1,417 passed, zero failures, 3,144 assertions; 140 files |
| `bun run test:e2e -- tests/e2e/ticket/side-doc-pane.spec.ts tests/e2e/ticket/reader-document-navigation.spec.ts --workers=1` | 50 passed, two existing pin-reordering failures; all side-pane/source/history/promotion/browser journeys passed |
| `ts-metrics --json --all frontend/src/components/TicketViewer/index.tsx` | File-level MI 0 / CC 228 / CoC 388, existing RED |

The browser failures are `reader_pinned_documents_drag_reorder` (Save pins stays
disabled after drop) and `reader_pinned_documents_settings` (drag does not reorder
the first path). They reproduce before production edits and concern MDT-248's
pending pin editor. Keep these failures visible in the candidate comparison;
neither skip them nor weaken their assertions to accept this refactor.

## Mutation and artifact boundary

- Modify production: `frontend/src/components/TicketViewer/index.tsx` only.
- Create production: `frontend/src/components/TicketViewer/useReaderSourceSession.ts` only.
- Create tests: colocated `useReaderSourceSession.test.tsx`, exercising the real
  coordinator with delayed I/O and existing models/stores.
- Update owner claims: `docs/architecture/frontend-routes-architecture.md`, the
  current ownership table in `docs/CRs/MDT-248/architecture.md`, and the host
  integration row in `docs/design/surfaces/ticket-side-doc.spec.md`.
- Update tracking: MDT-283 ticket and MDT-281's reader delivery/checklist only.
- Durable artifacts: this plan and `docs/CRs/MDT-283/result.md`. Raw execution logs,
  metric JSON and optional baseline screenshots: `/tmp/mdt-283-evidence/`.
- Delete production: none. Preserve all unrelated dirty design/STYLING/idea and
  MDT-278/280 files. No dependency/lockfile, gate, server or deployment changes.

Documentation impact: UPDATE_REQUIRED. The three named owners describe route and
reader integration; their responsibility pointers must include the new coordinator.
Surface behavior, MDT-248's historical rounds and UAT scope remain unchanged.

## Acceptance and verification

- AC-1: this baseline, owner/caller map, effect order and exact mutation boundary.
- AC-2: one consumed coordinator; existing models/stores/transport adapters remain
  authoritative. Review the complete diff for duplicate state or new frameworks.
- AC-3: focused real-coordinator tests for route/source mismatch, delayed reads,
  project transitions, reference persistence/discard and main close/reopen; existing
  browser journeys prove promotion/Back, hand-off, bilateral delivery and scroll.
- AC-4: rerun the owning reader tests, full frontend suite and both named browser
  specs unchanged. Compare the exact two baseline failures with any candidate failure.
- AC-5: measure every changed/new production and test file; compare their combined
  complexity and the frontend red inventory. New production files must stay outside
  red; explain the host's retained debt rather than hiding it in an extracted file.
- AC-6: frontend graph scan and fixtures, root/frontend types, frontend/tooling lint,
  affected build prerequisites and full build, Markdown/local-link checks and final
  owner-claim comparison. Classify any pre-existing aggregate failures separately.

Re-plan if preservation requires changing the underlying history, navigation,
session-store, realtime or pin-editor semantics. Report measured readiness and
remaining MDT-248 acceptance separately; this child cannot close that feature.
