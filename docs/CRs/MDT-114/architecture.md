# Architecture: MDT-114

## Overview

A source-index pattern centralizes CommonMark section identity and exact unique
resolution in shared code. Original-source spans provide edits without serializing
the document. MCP adapters own fresh file snapshots, formatting and existing local
persistence. The user's bounded bugfix authorization covers this reversible design.

## Structure

Runtime (all existing):
- `shared/services/MarkdownSectionService.ts`
- `mcp-server/src/services/SectionManagement/PathResolver.ts`
- `mcp-server/src/services/SectionManagement/SectionRepository.ts`
- `mcp-server/src/services/SectionManagement/SectionEditor.ts`
- `mcp-server/src/services/SectionManagement/SectionService.ts`
- `mcp-server/src/services/SectionManagement/SectionPresenter.ts`
- `mcp-server/src/services/SectionManagement/ContentProcessor.ts`
- `mcp-server/src/utils/sanitizer.ts`
Tests (the first two were created by this ticket):
- `shared/services/__tests__/MarkdownSectionService.test.ts`
- `mcp-server/src/services/__tests__/sections.real.test.ts`
- `mcp-server/tests/e2e/tools/manage-cr-sections.spec.ts`
- `mcp-server/src/tools/handlers/__tests__/sectionHandlers.test.ts`
- `mcp-server/tests/e2e/helpers/mcp-client.ts`
Owner documentation:
- `shared/ARCHITECTURE.md`
- `docs/MCP_SERVER_GUIDE.md`

## Module Boundaries and Flows

MarkdownSectionService exclusively owns heading identity, canonical selector
encoding/parsing/normalization, uniqueness and source spans. PathResolver translates
shared resolution failures into MCP ToolError without an independent matching policy.
Repository validates current ticket identity through CRService, then reads raw
frontmatter/body afresh. Editor resolves against that exact snapshot, processes
input, edits selected body/heading spans and writes the captured filePath.

List: handler -> service -> fresh repository snapshot -> shared index -> presenter.
Get: handler -> service -> fresh snapshot -> shared unique resolution -> presenter.
Mutation: handler -> service -> editor -> fresh snapshot -> shared unique resolution
-> ContentProcessor -> shared span edit/selected rename -> existing metadata update
-> MarkdownService writer. Subsequent calls read again; no body cache survives.

## Invariants

- C1: UTF-16 offsets derive from original raw line starts, retaining Unicode,
  CRLF/mixed endings and final-newline state outside the selected span. Frontmatter
  is copied except its existing lastModified scalar; no document serialization.
- C2: H1 remains local title authority. Empty/header-only H1 replacement protects
  its body/descendants, including level-only ATX input. Substantive replacement
  retains existing subtree extent. Same-level initial replacement headings rename
  only the selected occurrence; append/prepend strip that initial heading as before.
- C3: existing markdown-it commonmark document-level heading tokens (level=0), ATX
  and Setext, supply maps. Code, HTML blocks and container-local headings are absent.
  Frontmatter is split before parsing; original source remains write authority.
- C4: exact case/number-normalized titles and optional level constraints; consecutive
  ancestor suffix matching supports short hierarchies. Escape literal slash,
  backslash and title-leading hashes. Empty headings use level-only segments.
  Normalized duplicate full paths refuse; there is no fuzzy/parent fallback.
- C5: resolution uses the shared index with a warmed 100-heading/20KB 50ms budget.
- C6: inputs remain text; existing size/escaped-newline compatibility is retained.

## Program Design

SectionMatch retains its original fields plus sourceSpan offsets, ancestor identity
and ambiguity metadata. `findSection(content, selector)` returns every candidate
(empty selector means discovery); `resolveSection` requires exactly one candidate.
Replace/append/prepend signatures remain; selected heading rename uses its source
span rather than a global regex. Read-only shared parsing is separate from MCP I/O.

Section extent ends at the next equal-or-lower heading. Append goes after its
subtree, prepend after its heading, replace overwrites the subtree body. Missing,
invalid and ambiguous targets fail before processing/writing, with canonical
candidate JSON and list/source-edit recovery guidance. Identical paths require
renaming source headings. The stdio test adapter retains raw isError and structured
validation issue paths/codes rather than relying on obsolete error prose.

## Post-review architecture correction (PV-1, PV-2)

Empty ATX headings are actual headings, so extraction, same-level detection and H1
protection recognize `#` and `# ` after trimming. The common sanitizer is shared by
Presenter text sanitization and transport Markdown sanitization. Literal Selector
JSON stays parseable through both, with HTML/Markdown metacharacters safely encoded;
ordinary prose, HTML and link sanitation remain active. Transports are unchanged.

## Post-review serialization framing (PV-3, PV-4)

List exposes one `Selector: "..."` JSON string value per indexed heading. Human
section and ticket-title labels flatten CR, LF, U+2028 and U+2029 after sanitization,
including separators introduced by entity decoding. Canonical title identity is
unchanged. JSON metadata escapes Unicode line separators as well as HTML characters;
multiline Setext titles cannot inject extra metadata records.

Sanitization processes ordinary source segments through the existing rules and
encodes valid JSON string metadata directly between them. No selector placeholder
is allocated or restored, so HTML stripping cannot create a selector token collision.
Malformed metadata remains ordinary sanitized text. Real service and stdio tests
cover both security modes, copied selectors, victim isolation, Unicode separators
and sanitizer-created marker lookalikes.

## Persistence, Cloud, Extension and Rollback

Verified shared/ARCHITECTURE.md, MarkdownService H1 authority, CRService/TicketService
and cloud-sync data-and-consistency/sync-use-cases. Section writes retain the current
local raw Markdown writer; updateCRAttrs would reserialize content and broaden
publication ownership. H1 edits affect the next local title read. This ticket adds
no cloud header publication for section writes, and no body goes to cloud.

The existing writeFile adapter remains. Fresh snapshots provide neither atomic
replacement, locking nor CAS against external editors. Revision/ref/preview APIs,
stronger concurrency and cloud publication are separate capabilities. No migration
or new dependency/configuration is needed. Rollback is a later reviewed reversal
of these exact source changes, never a reset of unrelated work during this run.

## Confidence and Verification

Raw token offsets, normalized selector collisions and output framing were the
least-confident seams. Real parser, isolated filesystem and default/enabled stdio
regressions now exercise those boundaries; independent review remains the semantic
completion gate. Historical prep extraction/size mandates are not active inputs.
