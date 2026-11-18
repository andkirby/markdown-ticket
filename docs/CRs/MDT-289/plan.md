# MDT-289 implementation plan

Mode Execute. Baseline reader sources: `5e0619b7`, unchanged while MDT-287/288 evolve in this shared checkout. The user's latest full-list implementation instruction, relayed by coordinating root `thr_xxy5ta2w6v`, supersedes this ticket's earlier investigation-only sequencing hold. It does **not** accept MDT-248 or its pending native pin-editor/human UAT. Root owns final combined checks, status changes and commits. No staging, commit, restart, deploy, install or workspace switch.

## Preflight, decisions and authorities

Read the ticket/proposal, refactor Execute and documentation references, frontend/React/modal/style conventions, current source/session/history/content/layout/delivery owners and real-owner tests. Existing source/session/history owners remain unchanged unless a verified source-readiness fact must be exposed; do not copy their state into a controller. Route builders and path adapters retain their contracts. Settings integration props `settingsOpen` and `onConfigureReaderPins` stay unchanged; root/Settings teammate own the route/settings side. Narrow updates to MDT-248 architecture and ticket-viewer interactions are approved by root; shared route-owner edits stay with root.

The host repeats route conversion in open, promotion and both history directions. It mixes early URL visit commitment with selection readiness and browser scroll/focus effects. The reference pane owns request/cache/fallback state beside browser effects and markup. Separate these responsibilities, retaining the existing MainPaneLocation and PaneDoc models and distinct main/reference timing algorithms.

Derived target policy maps file/route/history data to existing MainPaneLocation and destination builders. Commands save outgoing positions before history/open navigation. Promotion captures reference position, dispatches navigation/restore, then consumes the reference and announces it. Committed URLs record visits even while a previous ticket is painted; applying ticket selection waits for the matching tree.

Viewport restore requests carry target identity and a pane-local generation. Main retains the existing height-wait budget (300 frames) and five held frames. Reference retains its single-frame/live-map restoration. Work is cancelled when superseded, closed or the project changes; matching displayed source/content readiness gates application. Source-qualified viewport is explicit ticket scope. Code investigation found repository main currently lacks the ticket branch's readiness gate; characterize and record any narrow correction separately from extraction. No URL/storage/history semantics change is planned.

Reference acquisition retains the current component-lifetime project-partitioned cache, existing fetch/parser, hidden-pane acquisition, cancelled-response rejection, title callbacks and previous-document-on-error fallback. Requested path and last-good displayed document stay distinct. No new global/cache/session authority. Chrome owns existing inert/navigator/Escape/focus/announcement effects and frame geometry owns split persistence/fullscreen; neither owns histories. Views remain distinct and reuse existing shared toolbar/navigation/content leaves, classes, selectors and provider placement.

## Exact mutation intent

Modify production:

- `frontend/src/components/TicketViewer/index.tsx`
- `frontend/src/components/TicketViewer/TicketSidePane.tsx`

Create adjacent production modules:

- `frontend/src/components/TicketViewer/readerTargets.ts`
- `frontend/src/components/TicketViewer/useMainReaderNavigation.ts`
- `frontend/src/components/TicketViewer/useMainPaneViewport.ts`
- `frontend/src/components/TicketViewer/useReferenceDocumentResource.ts`
- `frontend/src/components/TicketViewer/useReferencePaneViewport.ts`
- `frontend/src/components/TicketViewer/useReaderChrome.ts`
- `frontend/src/components/TicketViewer/useReaderFrame.ts`
- `frontend/src/components/TicketViewer/ReaderMainContent.tsx`
- `frontend/src/components/TicketViewer/ReaderReferenceContent.tsx`
- `frontend/src/components/TicketViewer/ReaderHistoryButton.tsx`
- `frontend/src/components/TicketViewer/ReaderSplitControls.tsx`
- `frontend/src/components/TicketViewer/ReaderMainToolbar.tsx` (pre-create refinement: existing main toolbar markup consumes a small source/history/navigation view interface)
- `frontend/src/components/TicketViewer/ReaderHeader.tsx` (pre-create refinement: existing ticket/repository header and frame actions, no extra DOM wrapper)

Create tests:

- `frontend/src/components/TicketViewer/referenceTransitions.mdt289.test.tsx`
- `frontend/src/components/TicketViewer/readerTargets.test.ts`
- `frontend/src/components/TicketViewer/useMainReaderNavigation.test.tsx`
- `frontend/src/components/TicketViewer/useMainPaneViewport.test.tsx`
- `frontend/src/components/TicketViewer/useReferenceDocumentResource.test.tsx`
- `frontend/src/components/TicketViewer/useReaderChrome.test.tsx`

Documentation/artifacts: this plan, `docs/CRs/MDT-289/result.md`, `docs/CRs/MDT-289-reader-interaction-ownership.md` authorization note/checklist, `docs/CRs/MDT-248/architecture.md` implemented owner section only, `docs/design/surfaces/ticket-viewer.interactions.md` internal ownership note only. Proposal remains historical proposed investigation. No deletions. Logs/metrics/temp test-inclusive config under `/tmp/mdt-289-evidence/`, distilled into result. Existing tests, source/session/content/history/layout owners, Settings, CSS, routes/config and unrelated dirty docs remain outside mutation scope.

## Evidence and gates

Executed unchanged reader baseline:

```sh
bun test --isolate --timeout 60000 frontend/src/components/TicketViewer
```

Exit 0: **147 pass, 0 fail, 406 assertions, 20 files**. Existing absent-server config warnings retained. Root shared baseline: frontend **1,477/0**; combined 15-spec browser **91 pass / 2 known MDT-248 pin failures**, exit 1. Keep those failures/assertions verbatim and human acceptance pending.

`ts-metrics --json --all` on both existing sources: host MI **0**, CC **218**, CoC **364**; reference MI **11.07**, CC **87**, CoC **118**, both RED. Compare complete changed/new production and tests, not entry sizes alone; no new production module may be RED.

| AC | Evidence planned |
| --- | --- |
| AC-1 | This ownership/order/lifetime contract, exact paths, explicit authorization supersession and shared baseline |
| AC-2 | Canonical policy tests plus real useMainPaneHistory/route commands for capture→step→navigate and promotion |
| AC-3 | Controlled animation-frame tests for matching content, stale route, close/project/supersession; unchanged history-owner tests |
| AC-4 | Existing reference fallback/cache tests plus hidden/pending failure/cancellation characterization and resource-owner tests |
| AC-5 | Existing reader UI/browser contracts plus chrome/inert/Escape/focus effects and frame preservation |
| AC-6 | Complete diff review: narrow responsibilities, no duplicate snapshots/resource owners/DOM wrappers/dependencies |
| AC-7 | Repeat all TicketViewer real-owner tests; root repeats frontend and combined reader/browser lanes |
| AC-8 | Exact-path lint, temporary test-inclusive TypeScript, per-file ts-metrics/tsg and shared RED inventory; root build/graph/fixtures/Knip; doc lint/local-link and claim review |

Use existing tests unchanged. Add characterization before extraction and distinguish any demonstrated defect from preservation. Document limits of happy-dom geometry and retain browser as its authority. Stop for a new observable contract choice or changes to public URL/persistence/access/history semantics. Complete local coherent patch and hand off pending combined gates without claiming MDT-248 accepted.
