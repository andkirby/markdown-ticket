# Interactive document tables and CSV/TSV data

- **Date:** 2026-11-14
- **Direction clarified:** 2026-11-16 — standalone CSV/TSV documents are primary.
- **Status:** OPEN_PROPOSAL
- **Scope:** Research and proposed direction; no implementation or accepted architecture decision.

## Recommendation

**Make CSV/TSV a first-class tabular document kind.** An existing repository data file should appear in MDT's document tree and open directly in an interactive table viewer. Keep the file as the source of truth; sorting, filtering and column visibility are view state. This primary direction follows the user's 2026-11-16 clarification. Import and Markdown embedding remain optional follow-ups.

**Reuse an open-source table engine and parser; build MDT's document integration and controls.** Compare **TanStack Table** with **AG Grid Community** for this dedicated viewer. TanStack remains the initial candidate when native markup, existing styling and rich Markdown-cell reuse dominate. A dedicated tabular viewer can own its vertical and horizontal scroll area, making a ready-made grid a stronger candidate than in the original inline-Markdown assessment. Component selection remains provisional; the release snapshot below is dated 2026-11-14.

The requested read-only behaviour does not yet justify commercial AG Grid features. DataTables has useful ready-made controls, but its window-based FixedHeader still needs assessment against the actual viewer's scroll owner. Buying a grid does not remove file-loading, classification, navigation or refresh integration.

## Verified repository baseline

Source inspection and document measurements were performed on 2026-11-14. The supplied Smartflyer file is an external local example, not a tracked MDT fixture.

- Target document: **15 tables, 421 data rows**, verified using MDT's installed markdown-it parser. Thirteen eight-column matrices contain 398 rows. The largest tables have 95, 70, and 60 rows. Source: `docs/prd/cms/public-search-attributes-matrix.md` in the external `smartflyer/sf-api` repository.
- Across the four status columns: 94 yes cells, one warning, and 1,497 dash cells. Of 398 rows, 312 have four dashes. The sample's Rules define ✓ as yes, — as no, and ⚠ as configured but not advertised as working. A generic renderer must not infer that business meaning for every document.
- Rendering currently follows `markdown-it → DOMPurify → html-react-parser`; the parser replaces anchors with `SmartLink`. Sources: [processor](../../../frontend/src/components/MarkdownContent/useMarkdownProcessor.ts), [parser](../../../frontend/src/components/MarkdownContent/useHtmlParser.ts), [shared renderer](../../../frontend/src/components/MarkdownContent/index.tsx).
- The document viewer uses a Radix ScrollArea. Current `.prose table` styles include `display: block` and `overflow-x: auto`; no sticky rule or interactive table replacement exists in this path. Sources: [viewer](../../../frontend/src/components/DocumentsView/MarkdownViewer.tsx), [ScrollArea](../../../frontend/src/components/ui/scroll-area.tsx), [prose CSS](../../../frontend/src/styles/prose.css). The [surface contract](../../design/surfaces/markdown-content.spec.md) already calls for full-pane rich artifacts and horizontal overflow containment.
- [MDT-249](../MDT-249-list-view-column-sorting.md) rejected TanStack for one simple ticket-list sort. Repeated document tables with filtering, search, rich cells, and sticky headers create a different cost/benefit question. [MDT-268](../MDT-268-explore-navigation-and-inspection-controls-for-wid.md) already investigates wide-table inspection; [MDT-280](../MDT-280-smart-tables-build-vs-buy.md) covers the broader source/component decision without approving overlapping implementation work.
- CSV/TSV is not a current document capability. The [canonical kind classifier](../../../domain-contracts/src/ticket/subdocument.ts) and [frontend document types](../../../frontend/src/types/document.ts) support Markdown/HTML; [tree discovery](../../../server/strategies/PathSelectionStrategy.ts) includes `.md`, `.html`, `.htm`. [DocumentService](../../../server/services/DocumentService.ts) permits `.md` through the content reader and has no CSV/TSV entry in its raw-preview MIME map.
- [PathWatcherService](../../../server/services/fileWatcher/PathWatcherService.ts) watches document globs and accepts document events for `.md`, `.html`, `.htm`. CSV references need dependency invalidation and reload support; adding a parser alone will not deliver live tables. Reuse the existing [SSE ownership model](../../architecture/event-system/EVENT_SYSTEM.md).

## Primary-source findings

### Table engines

| Candidate | Sorting and filtering | Sticky headers and pinning | React/Markdown ownership | Licence and fit |
|---|---|---|---|---|
| **TanStack Table v9** | Sorting, column/global filters, and faceting are opt-in logic. Faceting supplies choices/counts; MDT must build controls. [Features](https://tanstack.com/table/latest/docs/guide/features), [faceting](https://tanstack.com/table/latest/docs/framework/react/guide/column-faceting) | MDT supplies header CSS/layout. Column pinning supplies state/offset APIs and supports sticky CSS or split tables; it does not implement document-sticky headers. [Pinning](https://tanstack.com/table/latest/docs/framework/react/guide/column-pinning) | Headless: MDT owns markup, events, styling, and rich React cells. Best alignment with preserving existing `SmartLink` rendering. [Overview](https://tanstack.com/table/latest/docs/overview) | [MIT](https://github.com/TanStack/table/blob/main/LICENSE). **Preferred starting point**, accepting responsibility for accessible controls and scroll layout. |
| **DataTables React + ColumnControl + FixedHeader** | ColumnControl supplies ordering controls, typed searches, and search lists. Core supports column/global search. [ColumnControl](https://datatables.net/manual/extensions/columncontrol/), [search](https://datatables.net/manual/search) | FixedHeader moves the header into a floating table. Current source listens to window scroll and appends its floating parent to `body`; its public options have offsets, not a custom scroll container. [Behaviour](https://datatables.net/manual/extensions/fixedheader/), [source](https://github.com/DataTables/FixedHeader/blob/master/js/FixedHeader.ts), [options](https://github.com/DataTables/FixedHeader/blob/master/js/interface.ts) | Official React adapter supports reactive `data` and React cell renderers. Its docs warn against React and DataTables controlling the same body DOM. [Data](https://datatables.net/manual/components/react/data), [DOM ownership](https://datatables.net/manual/components/react/datatable) | Core, wrapper, ColumnControl, FixedHeader are MIT. Some other extensions are commercial. [Core/Plus](https://datatables.net/license/), [wrapper](https://github.com/DataTables/React/blob/master/package.json), [ColumnControl](https://datatables.net/manual/extensions/columncontrol/installation), [FixedHeader](https://datatables.net/manual/extensions/fixedheader/installation). **Fallback if ready-made UI outweighs adaptation cost.** |
| **AG Grid Community / Enterprise** | Community includes sorting, text/number/date filters, floating filters, and Quick Filter. Excel-style Set Filter, Multi Filter, and Advanced Filter require Enterprise. [Feature comparison](https://www.ag-grid.com/license-pricing/), [filters](https://www.ag-grid.com/react-data-grid/filtering/) | Normal layout owns an internal scroll viewport. `autoHeight` grows with rows and uses page scrolling; docs do not establish document-sticky headers in that layout. Column pinning is a separate feature. [Layout](https://www.ag-grid.com/react-data-grid/grid-size/), [pinning](https://www.ag-grid.com/react-data-grid/column-pinning/) | React cell components can preserve rich content, but MDT would integrate it into a grid-owned layout and interaction model. [Cell components](https://www.ag-grid.com/react-data-grid/component-cell-renderer/) | Community is MIT; Enterprise needs a commercial EULA. [Licensing](https://www.ag-grid.com/react-data-grid/community-vs-enterprise/). **Compare directly for the clarified standalone tabular document viewer.** |

TanStack **v9 is stable**, released on 2026-08-04, and supports React 18+. A new evaluation should use v9 documentation rather than copy v8 examples. V9 uses `useTable` and explicitly registered features; v8's `useReactTable` examples have different setup. [Release announcement](https://tanstack.com/blog/announcing-tanstack-table-v9), [migration guide](https://tanstack.com/table/latest/docs/framework/react/guide/migrating), [installation](https://tanstack.com/table/latest/docs/installation).

DataTables React v2 prefers `<Column>` child render functions; `slots` is deprecated. The child JSX is used for display while the original value supplies sorting/search/type detection. This is useful separation for rich Markdown cells, provided the original value is searchable text rather than an HTML string or React object. [Column rendering](https://datatables.net/manual/components/react/columns).

AG Grid Quick Filter uses case-insensitive words across columns, requiring every word to match. Complex object values need `getQuickFilterText`. It is distinct from the Enterprise Set Filter's list of selectable values. [Quick Filter](https://www.ag-grid.com/react-data-grid/filter-quick/), [Set Filter](https://www.ag-grid.com/react-data-grid/filter-set/).

### Current package and maintenance snapshot

These are live **npm `latest` dist-tags**, not performance or integration endorsements. Versions and dates were retrieved from each registry document on 2026-11-14. GitHub repository API checks reported all listed source repositories **unarchived and enabled**. A recent release or an unarchived repository does not establish suitability.

| Package / source project | npm latest | Published (UTC) | Compatibility / maintenance evidence |
|---|---|---|---|
| `@tanstack/react-table` / [TanStack/table](https://github.com/TanStack/table) | **9.3.1** | 2026-10-12 | React `>=18`; [npm metadata](https://registry.npmjs.org/@tanstack/react-table), [repository state](https://api.github.com/repos/TanStack/table), [release](https://github.com/TanStack/table/releases/tag/%40tanstack/react-table%409.3.1). |
| `datatables.net-react` / [DataTables/React](https://github.com/DataTables/React) | **2.0.0** | 2026-10-07 | React/React DOM `^18.3.1 \|\| ^19`, DataTables `^3.0.0`; [npm metadata](https://registry.npmjs.org/datatables.net-react), [repository state](https://api.github.com/repos/DataTables/React), [release](https://github.com/DataTables/React/releases/tag/2.0.0). MDT declares React/React DOM `^18.3.1` in [package.json](../../../package.json). |
| `datatables.net` / [DataTablesSrc](https://github.com/DataTables/DataTablesSrc) | **3.1.5** | 2026-10-30 | [npm metadata](https://registry.npmjs.org/datatables.net), [repository state](https://api.github.com/repos/DataTables/DataTablesSrc), [release](https://github.com/DataTables/DataTablesSrc/releases/tag/3.1.5). |
| `datatables.net-fixedheader` / [FixedHeader](https://github.com/DataTables/FixedHeader) | **5.1.2** | 2026-10-02 | [npm metadata](https://registry.npmjs.org/datatables.net-fixedheader), [repository state](https://api.github.com/repos/DataTables/FixedHeader). |
| `datatables.net-columncontrol` / [ColumnControl](https://github.com/DataTables/ColumnControl) | **2.1.3** | 2026-10-30 | [npm metadata](https://registry.npmjs.org/datatables.net-columncontrol), [repository state](https://api.github.com/repos/DataTables/ColumnControl). |
| `ag-grid-react`, `ag-grid-community` / [ag-grid/ag-grid](https://github.com/ag-grid/ag-grid) | **36.3.0** | 2026-11-04 | React 18 is in the published wrapper's peer range; [React npm metadata](https://registry.npmjs.org/ag-grid-react), [Community npm metadata](https://registry.npmjs.org/ag-grid-community), [repository state](https://api.github.com/repos/ag-grid/ag-grid), [release](https://github.com/ag-grid/ag-grid/releases/tag/release-36.3.0). |
| `papaparse` / [mholt/PapaParse](https://github.com/mholt/PapaParse) | **5.7.1** | 2026-11-11 | MIT; [npm metadata](https://registry.npmjs.org/papaparse), [repository state](https://api.github.com/repos/mholt/PapaParse), [release tag](https://github.com/mholt/PapaParse/releases/tag/5.7.1). |
| `csv-parse` / [adaltas/node-csv](https://github.com/adaltas/node-csv) | **7.0.3** | 2026-09-25 | MIT; [npm metadata](https://registry.npmjs.org/csv-parse), [repository state](https://api.github.com/repos/adaltas/node-csv). |

Do not use a monorepo's GitHub `/releases/latest` as its npm version: TanStack's returned latest release record belonged to a different adapter/devtools package. The Papa Parse GitHub latest-release endpoint also lagged its npm latest tag during this check. Resolve package versions from the package registry and inspect matching release tags.

### Sticky headers: the layout constraint

MDN specifies that a sticky element attaches to its nearest ancestor with a scrolling mechanism (`overflow: hidden`, `scroll`, `auto`, or `overlay`), even when another ancestor actually scrolls. It also needs a non-`auto` inset such as `top`. [CSS position](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/position).

**Interpretation for MDT:** adding `position: sticky` to the current header is insufficient evidence. The current table's horizontal overflow can trap vertical stickiness inside that table rather than the document viewport. Moving `overflow-x: auto` to a wrapper can retain the same trap. Prove the combination of horizontal overflow, Radix document scrolling, toolbar offset, and header boundary before committing to a layout. Each header should remain only while its own table is in view.

For a standalone CSV/TSV document, prefer one table viewport that owns both axes beneath the document toolbar. Headers can then stay pinned within that viewport. This removes the need to follow a table through surrounding Markdown, but it still needs geometry, keyboard and narrow-pane proof. The preceding inline-scroll constraint continues to apply to tables inside Markdown.

TanStack provides data/state logic, so this CSS problem remains MDT's responsibility. DataTables' current implementation is window-based; a maintainer also acknowledged custom scroll-container support as pending in a September discussion. Treat an `adjust()` scroll-listener workaround as a prototype requiring popover-position and focus checks, not a documented turnkey integration. [Current source](https://github.com/DataTables/FixedHeader/blob/master/js/FixedHeader.ts), [maintainer discussion](https://datatables.net/forums/discussion/81939/fixedheader-feature-request-should-support-a-custom-scroll-container).

### CSV/TSV parsing candidates

CSV may contain quoted delimiters, embedded line breaks, and doubled quote escapes. Splitting strings on commas/tabs/newlines does not implement that format. RFC 4180 documents the CSV conventions; TSV should use an explicit tab delimiter with the selected parser's quoting contract. [RFC 4180 section 2](https://www.rfc-editor.org/rfc/rfc4180#section-2).

| Parser | Verified capabilities | Proposed use |
|---|---|---|
| **Papa Parse** | Parses strings or browser `File` inputs; supports explicit delimiter, quoting/escape settings, newline detection, workers/streaming, and `{data, errors, meta}` results. Errors include code/message/row. Typing defaults off. [Docs](https://www.papaparse.com/docs). Source strips a leading BOM from string input and parsed headers. [Source](https://github.com/mholt/PapaParse/blob/master/papaparse.js) | Strong candidate for a browser-first file import and preview. Keep `dynamicTyping: false`, specify comma or tab when format is known, and inspect errors rather than treating returned rows as full success. |
| **csv-parse** (Node CSV project) | Stream, callback, and sync APIs; configurable delimiters/quotes; MIT. [Overview](https://csv.js.org/parse/). Has a [browser ESM distribution](https://csv.js.org/parse/distributions/browser_esm/), [BOM option](https://csv.js.org/parse/options/bom/), [field casting](https://csv.js.org/parse/options/cast/), and [contextual errors](https://csv.js.org/parse/errors/). | Preferred candidate if the backend/shared layer owns referenced-file parsing. Use `bom: true`, explicit delimiter, and schema-controlled conversion. Browser distribution includes Node polyfills, so compare actual bundled cost if used in the frontend. |

Both candidates support quoted delimiters/newlines through their parser options; csv-parse documents that delimiter and record-delimiter characters inside values require quoting. [Field delimiter](https://csv.js.org/parse/options/delimiter/), [record delimiter](https://csv.js.org/parse/options/record_delimiter/), [quote handling](https://csv.js.org/parse/options/quote/). Papa exposes quote/escape and delimiter settings directly. [Papa configuration](https://www.papaparse.com/docs#config).

**Interpretation:** select one canonical parser after deciding the loading owner. A separate parser for import previews and referenced files creates avoidable disagreement about malformed records. Keep raw strings as the base representation so identifiers, leading zeroes, long numbers, and ambiguous dates survive. Use explicit column metadata for number/date/status sorting and filters. Reject or visibly report duplicate/empty headers, inconsistent field counts, malformed quotes, and unsupported encoding; do not silently drop bad records. Record indexes and physical line numbers differ when quoted fields span lines.

For the initial browser-oriented spike, start with **Papa Parse** for both selected `File` objects and authenticated fetched text. Keep **csv-parse** as the alternative if parsing is deliberately placed in a backend/shared service. This is a proposed ownership choice; neither package was installed or exercised here.

### Keeping data outside Markdown

| Source mode | Value | Cost or limitation | Proposed priority |
| --- | --- | --- | --- |
| Standalone CSV/TSV document | Open the repository file directly from the document tree in a dedicated interactive table viewer. | Adds document-kind, discovery, routing, authenticated loading and refresh coverage. No import step is needed for an existing file. | Primary direction, clarified 2026-11-16 |
| Browser file preview | Open an arbitrary CSV/TSV for temporary exploration. | Session-local data; reopening a document cannot resolve another user's selected file. Persisting it requires a separate explicit action. | Optional convenience |
| Embedded relative repository file reference | Display a separate data file inside Markdown while keeping narrative and versioned data beside each other. | Adds embed syntax and dependency invalidation beyond standalone document loading; an ordinary link can open the data document first. | Optional follow-up |

### Tabular document behaviour

- Treat CSV and TSV as two source formats for one product-level tabular document kind; defer the exact internal enum name to architecture.
- Discover files within the existing configured document paths. Open them through the same project/path navigation model as Markdown and HTML; assess filename tabs, recent/favourite documents, history, direct links and split/reference panes for parity.
- Show a table-specific toolbar with search, filters, visible/total row counts and reset. Keep headers visible and offer column pinning within the dedicated table viewport.
- Start with read-only viewing and use the first record as headers under an explicit parsing policy. Keep cell values as text by default; report malformed data and ambiguous headers. Headerless files and richer type/schema configuration can be scoped separately.
- Preserve the on-disk file and original row order. Display controls do not rewrite or reimport data. External changes refresh the open viewer through MDT's event model; deletion and parse failure have explicit states.
- Allow a normal relative Markdown link to navigate to the tabular document. Inline embeds and upload/import flows are optional extensions.
- Extend the canonical document-kind classifier, document discovery/content access, viewer dispatch and watcher/event handling together. Classification alone is insufficient: the current Documents View dispatch falls back to Markdown for non-HTML files. Sources: [classifier](../../../domain-contracts/src/ticket/subdocument.ts), [DocumentsLayout](../../../frontend/src/components/DocumentsView/DocumentsLayout.tsx), [document types](../../../frontend/src/types/document.ts).

For the sample, an explicit `Entity` column would allow one generated CSV/TSV to replace the 13 repeated matrix structures and enable a clearly labelled all-entities view. Separate files per entity are also valid when generators or ownership differ. Choose one generated representation as the table input; avoid independently maintained Markdown and CSV copies. The sample is currently generated from schema/code, so its upstream generator remains authoritative; this investigation does not migrate it.

CSV has broad interchange support; TSV is convenient when values contain many commas. Both still need correct quoting/escaping for their selected delimiter and embedded newlines. Neither preserves Markdown cell formatting or supplies a type schema by itself. Preserve strings and add column metadata only where explicit typing is useful. A proposed embed fence/directive is MDT-specific; choose syntax later and retain an ordinary source link for readers without the extension.

For repository references, resolve relative to the owning document into a project-relative identity and use MDT's authenticated file access path. Keep configured-path/project containment rules, explicit byte/record limits and readable load/parse errors. CSV cells remain text. Cache and invalidate by project plus canonical data path; a changed referenced file must refresh every dependent open table, even when its Markdown file did not change. Missing/deleted/replaced sources must never leave old rows presented as current data. Source refresh must preserve valid user filters while invalidating state that depends on removed columns or a replaced schema.

## Proposed integration and behaviour

These are design recommendations, not claims about current MDT functionality:

1. **Evaluate the tabular viewer first, with reusable table behaviour.** Parse standalone CSV/TSV into a column/row model while preserving document identity and source values. Where useful, reuse the engine and controls for enhanced Markdown tables later; keep rendered cell nodes separate from plain searchable/sortable values. Markdown table enhancement belongs after sanitization and must recursively reuse the existing link parser so `SmartLink`, code, emphasis and allowed rich HTML survive.
2. **Separate standalone viewing, preview, persisted import and embedding.** Opening an existing repository data file requires no copy or conversion. A browser `File` preview supports transient exploration. A persisted import copies a snapshot into a project-owned file. An embed references a separate data file inside Markdown. Keep standalone viewing independent of the optional workflows and preserve normal link navigation.
3. **Preserve the source's cell format.** Keep rich content for Markdown cells. Render CSV/TSV values as plain text while retaining raw strings for explicit sorting/type rules. A file extension should not turn arbitrary cell text into HTML.
4. **Keep controls compact and table-local.** Sort buttons in headers; optional filter controls with counts and a clear reset; text search for descriptions/names; exact-value multi-selects for low-cardinality status/type columns. Display `shown / total` and an empty-result message. Preserve original source order until the user sorts and offer a reset. An optional “any ✓/⚠” shortcut could help; never default-hide the all-dash rows, which may contain admission guards or other meaningful records. Use this sample's documented legend; treat generic symbols as source text unless explicit metadata defines their meaning.
5. **Keep state scoped.** Stable table/row/column IDs, independent filters per table, and reset on source/schema replacement prevent state leaking between documents. A synchronized filter across the 13 matching matrices may be useful, but it needs an explicit shared-schema and scope decision. A table's global search means all its columns, not automatically every table in the document. A future combined CSV could use an explicit `Entity` column; do not merge Markdown tables heuristically.

### Suggested priorities and best practices

| Priority | Capability | Useful behaviour |
| --- | --- | --- |
| First slice | Sticky header and row identity | Keep headers visible while the reader scrolls through that table; pin the Attribute column during horizontal scrolling where pane width permits. Use opaque header/corner surfaces and release the header at the table boundary. |
| First slice | Search and exact column filters | Search Attribute/Source/Notes; offer exact choices for ✓, —, ⚠ and Owner. Combine columns with AND and choices within one column with OR. Keep empty cells distinct from a dash. |
| First slice | Sorting and reset | Clickable accessible header buttons; explicit direction; stable row identity; preserve original order until sorting is requested. Reset returns to source order. Do not infer numbers or dates from identifiers. |
| First slice | Visible state | Show filtered/total row counts, active-filter indicators, a no-matches message and clear-all. The sample-specific “any ✓/⚠” view reduces 398 rows to 86 but remains optional. |
| Next | Width and inspection controls | Hide/show verbose Source or Notes columns, show full cell values, offer a focus/fullscreen table view, and return to the prior document position. Preserve a usable first column and readable wrapping in split/narrow panes. |
| Next | Copy/export and remembered views | Label current-result versus full-source export, include entity context when combined, and retain source values. Scope remembered filters/sizing by project/document/table/schema. |

Keep the reader as the inline vertical scroll owner. First prove a layout that supports header pinning plus horizontal overflow. If native sticky cannot satisfy both, compare a pane-aware synchronized header with an explicit focused-table viewport; do not silently introduce 15 independent vertical scroll boxes. A floating header must avoid duplicate accessible controls and keep widths, horizontal offset and focus synchronized. This remains an unproven implementation choice.

For CSV export consumed by spreadsheets, assess the parser's documented `escapeFormulae` option; exported source strings can otherwise be interpreted as formulas. This is an export concern, not a request to evaluate formulas inside MDT. [Papa unparse options](https://www.papaparse.com/docs#unparse-config-default).

### Accessibility, browser find, and print

For read-only data, preserve native `<table>`, `<th>`, and `<td>` semantics and identify headers/caption. WAI's sortable-table example puts a real button in each sortable header and `aria-sort` on the currently sorted header; normal button keyboard handling suffices. Label filter controls and provide visible focus. The example is illustrative and explicitly requires assistive-technology testing before production. [WAI table guidance](https://www.w3.org/WAI/tutorials/tables/), [sortable table example](https://www.w3.org/WAI/ARIA/apg/patterns/table/examples/sortable-table/).

TanStack's virtualization is optional and separate; its guide prefers normal rendering for small tables. AG Grid normally removes offscreen cells from the DOM. **Inference:** browser find, text selection, and browser printing cannot be assumed to cover data absent from the DOM. Pagination and active filters can similarly hide rows. Render all rows at the measured scale, and define whether printing uses the current filtered result or the original dataset. [TanStack virtualization](https://tanstack.com/table/latest/docs/framework/react/guide/virtualization), [AG Grid DOM virtualization](https://www.ag-grid.com/react-data-grid/dom-virtualisation/).

AG Grid documents a separate print layout that renders all rows/columns and warns that ordinary scrolling-grid printing includes only visible cells. Its accessibility guidance also discusses DOM ordering and disabling virtualization for screen readers. These are additional integration responsibilities when choosing that grid. [Printing](https://www.ag-grid.com/react-data-grid/printing/), [accessibility](https://www.ag-grid.com/react-data-grid/accessibility/).

## Build, reuse, or buy

| Approach | Assessment for this scope |
|---|---|
| Build table processing and CSV parser from scratch | Avoid. The required sort/filter/facet state and quoted-file handling are already covered by maintained OSS. A tiny native React sort remains reasonable for the earlier single-sort scope, but the new scope has multiple interacting features. |
| Reuse OSS engine/parser; build MDT adapter and controls | **Recommended category.** TanStack + the chosen canonical parser preserves layout/content ownership while reusing processing logic. Document classification, loading and refresh remain explicit MDT work. |
| Reuse a ready-made OSS grid | Compare AG Grid Community directly with TanStack for the standalone document viewer, which can own the grid viewport. DataTables is plausible when built-in controls matter most; its scroll-container mismatch needs proof. |
| Buy commercial grid features | Reconsider only if requirements add Excel-style set/multi filters, advanced analytical grouping, or vendor support that justifies the licence. The requested basic filters/sorting do not establish that need. [AG Grid feature/licence comparison](https://www.ag-grid.com/license-pricing/) |

## Evidence needed before implementation commitment

- Prove direct CSV/TSV discovery, opening, navigation and external-file refresh/deletion as another document kind.
- Compare sticky headers and horizontal scrolling in a dedicated tabular viewport; separately prove inline-table header boundaries in the actual Markdown reader at desktop/mobile widths.
- Demonstrate preservation of links, code, emphasis, allowed HTML, multiline cells, and duplicate column labels; malformed/complex table structures should retain a readable fallback.
- Exercise sorting/filter combinations and reset against the largest real tables, including text mixed with symbols and empty values. Measure rendering and input response before adding virtualization.
- Parse comma/tab files with BOM, quoted delimiters/newlines/quotes, empty values, duplicate headers, malformed rows, leading-zero IDs, and long numbers. Check Bun and browser builds for the chosen parser path.
- Verify keyboard/screen-reader behaviour, browser find, selection/copy, print output, referenced-file refresh, and missing-file recovery. No runtime, browser, accessibility, or bundle-size validation was performed by this research.
