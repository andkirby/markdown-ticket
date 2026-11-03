---
code: MDT-114
status: Implemented
dateCreated: 2026-01-02T12:53:55.868Z
type: Bug Fix
priority: High
phaseEpic: MDT-229
implementationDate: 2026-11-03
---

# Fix manage_cr_sections tool section path resolution and ambiguous subsection handling

## 1. Description

List, get and writes disagree on section identity. Three-level paths read but writes
reject them; substring and first-match behavior misidentify duplicate subsections;
fenced code is mistaken for headings; cached reads can remain stale after writes.

**Current mode**: bounded bugfix, normal feature artifacts. The prep service split
already exists in source. January prep plans, audits and guides are historical.
See [assessment](MDT-114/assess.md) for refreshed evidence and scope.

## 2. Decision

Use one shared Markdown heading index and unique resolver for discovery, reads and
writes, with escaped reusable canonical selectors. Edit original source spans from
one fresh snapshot. Missing or ambiguous targets fail without mutation; suggestions
are recovery guidance, never fuzzy/parent fallback.

## 3. Alternatives Considered

Documenting workarounds leaves unsafe targeting. Repeating prep extraction adds no
identity guarantee. Generic patch tools, sectionRef/revision protocols and dry-run
are separate capabilities. Existing markdown-it avoids a new dependency.

## 4. Artifact Specifications

Shared MarkdownSectionService owns parsing, selector identity and source spans.
MCP SectionManagement owns file snapshots, adapter errors, output and persistence.
Existing transports, H1/title authority, subtree extent, content processing and
frontmatter compatibility remain; no cross-process CAS guarantee is introduced.

## 5. Acceptance Criteria

- All actual document sections are discoverable in source order with selectors.
- Copying an unambiguous selector works unchanged for get/replace/append/prepend.
- Duplicate full paths, malformed or missing targets refuse with actionable errors.
- Functional never matches Non-Functional; fenced headings never become sections.
- Selected heading/body/subtree edits preserve bytes outside the declared spans.
- Fresh list/get observes writes and external changes on subsequent calls.
- Simple case/number/heading forms remain supported when uniquely resolved.
- Typical CR section resolution remains below the existing 50ms budget.

## 6. Verification

Real parser tests, filesystem integration via shared/test-lib, and isolated MCP
stdio E2E cover discovery, reads, mutations, ambiguity errors and preserved bytes.
Baseline evidence and immutable completion evidence are linked from lifecycle state.

## 7. Deployment

Build shared and MCP after source changes. Do not restart existing servers in this
run. Final user approval is required before marking Implemented.
