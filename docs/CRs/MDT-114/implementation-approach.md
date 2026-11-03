# MDT-114: implementation and verification approach

Investigated 2026-11-02. **Proposal**, based on current source and focused execution.
This does not replace the ticket's requirements, approve implementation, or change its status.

## Recommendation

Keep `manage_cr_sections` as a section-editing tool. Give discovery, reads, and
writes one shared section model and resolver. Resolve exactly one target, then
edit its original source span. Never fall back to a parent or the first match.

Use the existing `markdown-it` dependency to recognize headings; retain the
original document for edits. Another strategy/class extraction is not a
prerequisite: the old prep service split already exists, but its components
still disagree on section identity.

The [editing-tool research](edit-tool-research.md) supports strict unique
targeting and actionable failures. Generic string replacement or patch syntax
would shift Markdown hierarchy work to callers without repairing these
inconsistencies.

## What still fails

The original affected file no longer exists. Current entrypoints are
[`SectionHandlers`](../../../mcp-server/src/tools/handlers/sectionHandlers.ts),
[`SectionService`](../../../mcp-server/src/services/SectionManagement/SectionService.ts),
and the shared [`MarkdownSectionService`](../../../shared/services/MarkdownSectionService.ts).

| Finding | Current evidence | Consequence |
| --- | --- | --- |
| Read/write path mismatch | A real-service probe reads `# Ticket / ## Acceptance / ### Functional`; replace, append and prepend all throw the two-level limit in [`PathResolver.validateFormat`](../../../mcp-server/src/services/SectionManagement/PathResolver.ts). Rejected calls leave the file unchanged. | The ticket's central defect remains. |
| Substring matching | Shared `findSection('Functional')` returns both Functional sections and Non-Functional. | Names are not reliable identifiers. |
| First hierarchical match wins | Two `## Same` headings under `# Ticket` produce one result for the full path, containing the first body. | The repository's uniqueness check cannot detect the hidden second match. |
| Incomplete discovery contract | All headings are returned, but in closing/postorder; [`SectionPresenter`](../../../mcp-server/src/services/SectionManagement/SectionPresenter.ts) prints local headings, not reusable full selectors. | The old claim that subsections are omitted is too broad; ordering and addressability are the current defects. |
| Markdown parsed as regex lines | A `## Example` inside a fenced code block becomes an editable section. The existing `markdown-it` parser correctly excludes it in the same probe. | Section boundaries can cut through examples. |
| Heading rename escapes the target | Replacing `## Second / ### Same` with `### Renamed` plus a body renames the first `### Same` elsewhere, while changing the second section's body. [`SectionEditor`](../../../mcp-server/src/services/SectionManagement/SectionEditor.ts) uses a document-wide first-match regex for renaming. | Resolving the correct section alone does not guarantee the correct edit. |
| Stale reads after writes | On the same SectionService instance: get Description, replace it, get it again. Disk contains the new body; get still returns the old body. | The read repository cache outlives the editor's separate cache invalidation. |
| Slash ambiguity | Given a literal `## API / CLI` and a nested `## API` → `### CLI`, the nested full path resolves to the literal heading. | Internal hierarchy must preserve segment boundaries and optional heading levels. |

The service probe used temporary files via `shared/test-lib/TestEnvironment`,
real section components and parser, and a stub CR identity lookup. It did not
start or restart application servers and is not MCP transport verification.

## Proposed ownership and flow

```mermaid
flowchart LR
    A[MCP schema and handler] --> B[Shared section operation]
    B --> C[Fresh identified document snapshot]
    C --> D[Heading index and unique resolver]
    D --> E[Read result or source-span edit]
    E --> F[Ticket persistence]
    B --> G[MCP presenter and error adapter]
```

- **Shared parsing/resolution/editing:** evolve MarkdownSectionService into the
  single owner of these pure operations. Internally retain ordered section
  records with heading level, raw title, ancestor segments, header span, and
  subtree/body span. Return all candidates before enforcing uniqueness. Keep
  transport strings, emojis, project lookup and filesystem writes outside it.
- **Application orchestration:** one fresh snapshot per call, used for both
  resolution and editing. Remove long-lived body caching; per-call indexing is
  sufficient for ticket-sized files. Reuse current ticket identity/worktree
  routing and ambiguity rejection. A revision-aware writer is a separate
  capability, not something existing persistence already guarantees.
- **Presentation:** list records in source order with copyable canonical paths;
  get and error suggestions use those same paths. Keep current text responses
  for compatibility. Typed internal outcomes distinguish invalid selector,
  missing section and ambiguity; map execution failures through the existing
  ToolError/MCP `isError` convention.

Shared already owns reusable operations and persistence adapters according to
[`shared/ARCHITECTURE.md`](../../../shared/ARCHITECTURE.md). If section mutation
orchestration moves out of MCP, expose it through TicketService and its mutation
collaborator rather than creating another file writer. Existing content edits
bypass that facade; title edits also need an explicit check against the existing
H1 authority and cloud projection publication behavior. This is an integration
check, not a reason to redesign cloud synchronization.

### Resolution contract

1. Build the index once from genuine document headings. Use top-level block
   headings, excluding headings inside code, HTML, blockquotes and lists. Cover
   ATX H1–H6 and Setext H1/H2; missing intermediate heading levels are valid.
   `markdown-it` exposes [source line maps on tokens](https://raw.githubusercontent.com/markdown-it/markdown-it/14.3.3/lib/token.mjs);
   derive offsets in the original source, preserving CRLF and Unicode. Do not
   render or serialize the document.
2. Store hierarchy as segments. Serialize a canonical string with heading
   prefixes and escaping for literal `/` and `\\`; parse with one inverse grammar.
   Normalize whitespace around separators, and accept full paths or an ancestor
   suffix only when it identifies exactly one record. No two-level depth limit.
3. Try the exact canonical/raw heading identity first. Retain documented simple
   forms such as `Description`, `1. Description` and `## 1. Description` through
   explicitly normalized aliases, accepted only when unique. Preserve numbers
   and levels in canonical identity; honor a supplied heading level. Do not use
   substring containment to select a mutation target.
4. Missing/ambiguous selectors write nothing. Similarity may rank suggestions,
   but suggested selectors must resolve through the same resolver. A failed
   child path must never become a parent edit.
5. Identical sibling headings can have identical full paths. Reject these as
   ambiguous and describe the collision; do not advertise either path as unique.
   Addressing them individually needs an explicit selector extension. Do not
   silently introduce unstable line-number or occurrence targeting.

This preserves the documented friendly forms, but callers depending on arbitrary
substring matches will need a canonical path. Record that compatibility change
in requirements and tool guidance before implementation.

### Edit contract

- Keep current section extent: its body includes descendant sections, ending at
  the next heading of equal or smaller level. Thus parent replace replaces its
  subtree; append inserts at the subtree end, prepend after its heading.
- Rename only the selected header span, and only when a replacement starts with
  a same-level heading. Preserve existing H1 header-only preservation behavior
  with explicit fixtures; do not let a global regex choose the heading.
- Preserve the source outside the declared edit span, including frontmatter and
  line endings. Any existing timestamp adjustment must be a separate declared
  metadata patch. Do not extend automatic whitespace or escaped-newline repairs;
  characterize the existing MDT-067/H1 compatibility behavior before changing it.

## Implementation slices

| Slice | Deliverable | Gate |
| --- | --- | --- |
| 1 | Regression fixtures for current path, ambiguity, stale-read and rename failures | Tests fail for the observed behavior using real section parsing. |
| 2 | Shared heading index, unique resolution and canonical selector round-trip; remove competing depth/lookup rules | Every unambiguous listed path works for get and all three writes. |
| 3 | Fresh snapshot orchestration and selected-span edits; source-ordered list and working suggestions | Targeted changes only; subsequent reads see the committed result. |
| 4 | Tool description/docs updates and isolated real MCP regression journey | Response envelope and persisted bytes agree. Build shared and MCP after code changes. |

The large January prep plans are historical guidance, not current prerequisites.
Do not add a validator/strategy hierarchy solely to satisfy their old metrics.

## Tests that prove the change

| Layer | Required scenarios and assertions |
| --- | --- |
| Pure shared engine, no mocks | Full/suffix paths through H6; skipped levels; spacing and case policy; numbered aliases; Unicode; literal slashes/escapes; Functional versus Non-Functional; repeated names in different branches; identical full paths. Every emitted unique selector resolves to the same source span. |
| Markdown/source fixtures | Fences using backticks and tildes, indented code, HTML blocks, blockquotes/lists, ATX closing markers and Setext headings; LF/CRLF/mixed endings, blank/empty sections, trailing whitespace and no final newline. Compare unchanged source outside the edit span exactly. |
| Service with real parser and isolated files | For each operation use a fresh copy of the same fixture. List → get → mutate → read disk → get again on the same instance. Verify the intended duplicate-name branch, unchanged siblings and frontmatter, selected-header rename, parent extent and H1 compatibility. External edits between calls must appear on the next read. |
| Rejections | Missing/malformed/ambiguous targets leave bytes unchanged and make no persistence/publication call. Feed every proposed unique error selector back into get. Test a missing child whose parent exists. |
| MCP transport | Extend `mcp-server/tests/e2e/tools/manage-cr-sections.spec.ts` using the real parser and isolated stdio server. Exercise list/copy/get/replace/append/prepend and `isError` on ambiguity. Add an HTTP smoke only for the shared envelope; no browser is needed. |
| Performance | Separate representative ticket benchmark for the existing <50 ms resolution goal; record document size, heading count, warm-up and measured distribution. Avoid a fragile wall-clock unit assertion. |

**Executed baseline:** `bun run --cwd mcp-server jest --runInBand src/tools/handlers/__tests__/sectionHandlers.test.ts`
passed **23/23**. Those tests mock MarkdownSectionService, so they do not prove
path resolution or correct physical section edits. The existing E2E scenario
named “hierarchical sections” addresses `1.1 Background` by a simple name and
does not exercise a hierarchical selector. MCP E2E and the full suite were not
run during this investigation.

## Follow-up capability: guarded agent editing

Keep this separate from MDT-114's existing API scope: optional discovered
`sectionRef` plus `expectedRevision`, and optionally dry-run/diff, would improve
duplicate addressing and read-edit safety. Bind references to the document
revision; reject stale input without writes. Preview and apply must use the same
engine and base revision. Retry of append/prepend after an uncertain response
must re-read or use idempotency to avoid duplicate insertion.

A hash check and atomic rename alone do not provide compare-and-swap against
external editors. Serialize cooperating writers and define a storage/locking
contract before claiming stronger concurrency guarantees. The immediate fresh
snapshot/cache fix makes sequential calls correct; it does not establish that
stronger guarantee. See the [primary-source comparison](edit-tool-research.md).


## Lifecycle validation refresh (2026-11-02)

Historical observations above were rechecked against current SectionManagement
source, shared MarkdownSectionService, current tests and owner docs in the lifecycle
run. They remain investigation/proposal context, not acceptance evidence. The prep
split exists; old complexity mandates and parent fallback are superseded by current
requirements/architecture. See assess.md, requirements.trace.md, architecture.md,
tests.md and .pipeline-state.json for current decisions and evidence.

Only the MCP error-result convention and markdown-it token-map behavior are used
as external design facts here. MCP's current published tools specification was
rechecked at https://modelcontextprotocol.io/specification/2025-11-25/server/tools;
markdown-it heading/lheading rules were checked in the installed existing package
and upstream source https://github.com/markdown-it/markdown-it/blob/master/lib/rules_block/lheading.mjs.
Other compared editor contracts above remain research context, not adopted
requirements. No revision/CAS/dry-run guarantee is promoted. Local persistence and
cloud projection implications are explicitly recorded in architecture.md.
