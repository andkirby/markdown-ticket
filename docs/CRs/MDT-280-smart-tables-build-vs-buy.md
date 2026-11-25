---
code: MDT-280
creationId: 04c4940a-019e-4040-9f9f-60fca82e87a2
status: Proposed
dateCreated: 2026-11-14T15:52:44.902Z
type: Research
priority: Medium
relatedTickets: MDT-268,MDT-249
---

# Research smart tables and CSV/TSV sources: build versus buy

## 1. Description

### Requirements Scope

- `none` — research and a build-versus-buy decision; implementation requires a follow-up decision.

### Research Objective

- Select an approach for first-class CSV/TSV documents that open directly as interactive tables in MDT.
- Retain the original investigation into enhancing tables inside Markdown; compare shared table behaviour without requiring an import or embed workflow for standalone data files.
- Compare building the table behavior, reusing stable open-source GitHub/npm projects, and adopting a commercial component.
- Identify the smallest useful delivery scope and the integration work each option still requires.

### Research Context

- User pain: headers disappear during scrolling; long tables lack filtering and sorting.
- Representative source: `docs/prd/cms/public-search-attributes-matrix.md` in the external `smartflyer/sf-api` repository.
- Inspected sample: 15 tables, 421 data rows; 13 attribute matrices share eight columns and contain 398 rows. The largest table has 95 rows.
- 312 of 398 matrix rows have “—” in all four status columns; “show rows with any ✓ or ⚠” is a useful candidate view.
- MDT-268 already investigates wide-table navigation and inspection; reuse its reader constraints and coordinate overlapping UX before implementation.
- Current baseline: MarkdownContent renders markdown-it HTML, sanitizes with DOMPurify, then converts it to React. Tables have horizontal overflow styling but no interactive table engine.
- User extension: investigate keeping table data outside Markdown via CSV/TSV import or relative source references.
- User clarification, 2026-11-16: render `.csv` and `.tsv` directly as another document kind. Standalone tabular documents are the primary source direction; import and inline embedding become optional follow-ups.

### Scope

- In scope: sticky headers during reader-pane scrolling; pinned identity columns; search; column filters; sorting; reset to source order; row counts; column visibility; focus/fullscreen; copy/export; keyboard and narrow-pane behavior.
- In scope: first-class CSV/TSV discovery and direct document viewing, existing navigation/history/link behaviour, parser selection, typing policy, errors, source identity, live updates and file access boundaries.
- In scope as optional follow-ups: file selection/import and embedded relative sources in Markdown. These must not become prerequisites for opening an existing CSV/TSV document.
- In scope: source-cited package/version/license/maintenance evidence, build-versus-buy comparison, integration seams, and proposed validation gates.
- Out of scope: production implementation, moving or modifying the Smartflyer source, spreadsheet editing/formulas, remote data synchronization, or purchasing a license.

## 2. Research Questions

| ID | Research Question | Success Criteria | Priority |
| --- | --- | --- | --- |
| RQ1 | Which interactions make the example matrices easier to inspect? | Prioritized behavior list with concrete examples for ✓/—/⚠ filtering, search, sort, clear/reset, source order, and visible/total row counts. | High |
| RQ2 | How can headers and the first column stay visible in MDT readers? | Compare document scrolling and focused-table scrolling; identify the overflow-ancestor constraint and required proof in Documents View, ticket, split/reference, fullscreen, and narrow layouts. | High |
| RQ3 | Which stable table projects fit MDT? | Compare at least three maintained candidates using official docs, GitHub and npm stable release evidence; distinguish built-in behavior, extensions, custom work, and commercial feature gates. | High |
| RQ4 | How should CSV/TSV work as another document kind? | Describe direct discovery/opening, filename/format classification, navigation, source authority, reload/delete behaviour and file access; distinguish optional imports and embeds. | High |
| RQ5 | Which parser and data semantics are appropriate? | Compare at least two parsers against quoted separators/newlines, UTF-8 BOM, TSV, empty/duplicate headers, malformed records, leading-zero identifiers, symbols, dates, and useful diagnostics. | High |
| RQ6 | Where should integration live? | Identify a shared table model for Markdown and CSV/TSV, preserve rich Markdown links/code, and record required renderer, document-service, discovery and event changes. | High |
| RQ7 | Should MDT build, reuse OSS, or buy a component? | Compare TanStack and ready-made grids against a dedicated tabular document viewport as well as inline Markdown; document license boundaries, integration work and maintenance burden without unmeasured cost claims. | High |
| RQ8 | What must be proven before selecting a component? | Define a bounded comparison spike and observable pass/fail gates for sticky geometry, filtering/sorting correctness, accessibility, find/print/export, source refresh and realistic larger imports. | Medium |

## 3. Validation Approach

### Research Method

- RQ1–RQ2: inspect the supplied matrix, MarkdownContent, prose CSS, reader scroll ownership, MDT-268, and the existing MDT-249 table behavior.
- RQ3/RQ7: compare TanStack Table, DataTables React and AG Grid Community/Enterprise using first-party documentation, release metadata, source and licenses.
- RQ4–RQ6: inspect document discovery/content/event boundaries; compare Papa Parse and the CSV project's csv-parse against the listed data cases.
- RQ8: document a proposed spike using the real matrix plus CSV/TSV equivalents and a larger synthetic fixture; record actual results only when executed.

### Data Sources

- [Wide-table reader research](MDT-268-explore-navigation-and-inspection-controls-for-wid.md).
- [List-view sorting precedent](MDT-249-list-view-column-sorting.md).
- [Markdown surface contract](../design/surfaces/markdown-content.spec.md).
- `frontend/src/components/MarkdownContent/`, `frontend/src/styles/prose.css`, `frontend/src/components/DocumentsView/`, `frontend/src/components/TicketViewer/`.
- `server/services/DocumentService.ts`, document discovery services and event-system owner documentation.
- The supplied Smartflyer document is an external local evidence source; the repository ticket must remain understandable without access to that checkout.
- [Research findings and comparison](MDT-280/research.md) capture the source inspection, package/release evidence, CSV/TSV options, proposed UX, build-versus-buy recommendation and remaining proof.

### Success Metrics

- Every candidate's package name, stable version evidence, license and feature limitations are traceable to primary sources.
- Findings distinguish source inspection and literature review from prototype/browser/performance proof.
- The recommendation names both reusable functionality and MDT-specific work.
- No runtime or scale claim is marked verified without recorded execution evidence.

## 4. Acceptance Criteria

### Research Completion

- [x] Representative document and current renderer baseline inspected.
- [x] RQ1 answered with a prioritized interaction proposal in research.md.
- [x] RQ2 answered with scroll-ownership alternatives and the remaining geometry proof; no layout is validated yet.
- [x] RQ3 answered with stable GitHub/npm candidates and license/feature comparison.
- [x] RQ4 answered with CSV/TSV source lifecycle and portability tradeoffs.
- [x] RQ5 answered with parser and data-semantics recommendations; parser execution remains unverified.
- [x] RQ6 answered with repository integration boundaries.
- [x] RQ7 answered with a provisional build/reuse/buy recommendation and adoption conditions.
- [x] RQ8 answered with a bounded validation plan; no browser/prototype/performance proof was executed.
- [x] Primary source direction clarified by the user: standalone CSV/TSV documents, 2026-11-16.
- [ ] Reader-scroll and source-lifecycle spike completed where its results affect component selection.
- [ ] Component choice and implementation scope accepted; this ticket remains Proposed.

### Decision Outcomes

- If an existing component fits: propose follow-up implementation scope around the component and MDT adapters.
- If no component fits: identify the specific missing behavior and justify a bounded custom implementation.
- If fit remains inconclusive: keep the recommendation conditional and execute the focused spike before committing to a component.

### Artifacts Produced

- Primary-source research report covering Markdown tables, CSV/TSV sources and build-versus-buy options.
- Proposed MVP and deferred enhancements, with links to relevant existing work.
- Validation plan and explicit record of unexecuted browser/performance lanes.

## 5. Dependencies & Next Steps

### Prerequisites

- Local source and first-party documentation are available.
- No server restart, license purchase or production data migration is required for the research.

### Blocked By

- No blocking ticket dependency identified.
- Component adoption remains subject to reader-scroll and source-lifecycle proof.

### Next Steps After Research

- Reconcile scope with MDT-268 before creating overlapping implementation work.
- Evaluate a tabular document viewer first; keep imports/embeds optional and confirm the component direction against this clarified scope.
- Run a focused comparison spike where the remaining evidence affects the choice.
- Create feature/architecture work only for the accepted scope.
