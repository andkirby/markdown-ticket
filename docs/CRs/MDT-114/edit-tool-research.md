# LLM editing-tool contracts: implications for MDT-114

Researched 2026-11-02. External documentation/source findings, followed by design recommendations; this note does not establish current MDT implementation behavior or change the ticket's accepted scope.

## Verified primary-source findings

| Tool/contract | Targeting and failure behavior | Practical limit |
|---|---|---|
| OpenAI `apply_patch` | The Responses API supplies file operations with paths and V4A diffs; the application implements execution. Return one result per call, with `completed` or `failed` and useful diagnostics. The guide recommends focused diffs, file context, re-reading after conflicts, and tests/linters. | The guide delegates atomicity policy to the harness; it does not establish universal exact-one-match or revision-check guarantees. [Official OpenAI documentation](https://developers.openai.com/api/docs/guides/tools-apply-patch#implementing-the-patch-harness) |
| Anthropic `str_replace` | `old_str` must match exactly, including whitespace and indentation. The application should require exactly one occurrence. Zero/multiple matches return an error; multiple-match feedback asks for more context. | Exact source matching detects changed target text, but is not itself a whole-file concurrency protocol. [Text editor contract and examples](https://platform.claude.com/docs/en/agents-and-tools/tool-use/text-editor-tool#handle-unique-text-replacement-carefully) |
| MCP reference filesystem `edit_file` | Provides `oldText`/`newText` edits, a diff, and `dryRun`; its README recommends previewing first. [Filesystem tool README](https://github.com/modelcontextprotocol/servers/blob/main/src/filesystem/README.md#tools) | Current `applyFileEdits` first replaces one exact substring occurrence, then tries whitespace-trimmed line matching and stops at the first match. It stages edits in memory before writing, restores the detected LF/CRLF convention, and skips writing on dry-run. It has no expected-revision argument or revision comparison in this function. This implementation is **not** an exact-one-match safety model. [Source: `applyFileEdits`](https://github.com/modelcontextprotocol/servers/blob/main/src/filesystem/lib.ts#L690-L775) |
| MCP result conventions (2025-11-25) | Tool/business validation failures belong in results with `isError: true`; actionable feedback lets the model correct and retry. `structuredContent` carries JSON; if an `outputSchema` is supplied, results must conform. Serialized JSON in text content is recommended for older clients. | A JSON schema describes shape, not selector uniqueness or write safety. Those remain application rules. [MCP tools specification](https://modelcontextprotocol.io/specification/2025-11-25/server/tools#structured-content) |

A useful concurrency precedent is Google Docs `requiredRevisionId`: if the supplied revision is no longer current, the request is rejected without processing it. This differs from its separate `targetRevisionId` merging behavior. [Google Docs WriteControl](https://developers.google.com/workspace/docs/api/reference/rest/v1/documents/batchUpdate#WriteControl)

The filesystem links track `main`, inspected on the research date; their behavior can change. No general editing standard found here mandates Markdown section selectors or lossless source-span editing.

## Architectural inference for MDT-114

1. **Resolve exactly one section, or write nothing.** Use one resolver for `list`, `get`, and every mutation. Each advertised canonical selector must resolve back to the same section. Keep simple-name compatibility only when unique. Missing/ambiguous paths must never silently select the first match, a fuzzy match, or a parent. Alternatives belong in error suggestions. This deliberately challenges the ticket's existing “then parent section” fallback pattern. [Current ticket](../MDT-114-fix-managecrsections-tool-section-path-resolution-.md#key-patterns)
2. **Treat paths as addresses with a grammar.** For the immediate bug fix, make the displayed hierarchical string accepted unchanged, with documented whitespace/case rules and delimiter escaping. A structured selector such as `[{"level":2,"title":"Acceptance"},{"level":3,"title":"Functional"}]` avoids slash/heading-prefix ambiguity if the API is extended. It still requires uniqueness: duplicate siblings can share a full title path. A discovered opaque ID is an alternative only when tied to the document revision; array indexes/line numbers alone are unstable addresses.
3. **Parse for identity; splice original source for mutation.** Retain original heading/body/subtree spans and edit only the operation's declared span. Define whether replacing a section includes descendants. Preserve all bytes outside it, including frontmatter, blank lines, trailing newline, and mixed line endings; do not serialize the whole document through a formatter. Keep parser offsets consistent with string/byte indexing, especially around Unicode. This is an MDT recommendation, not a guarantee of the compared tools.
4. **Make stale-state safety explicit.** A future `expectedRevision` from `list`/`get` can guard mutations and preview-to-apply transitions. Compare it in the write critical section and serialize cooperating MDT writers. Atomic file replacement provides crash safety, not compare-and-swap against arbitrary external editors; a real cross-process guarantee needs cooperative locking or a versioned storage boundary. Do not claim a re-read/hash check alone closes that race. Decide this API/storage extension separately from the path bug fix.
5. **Return recovery data.** Missing, ambiguous, malformed, and stale targets should carry distinct error codes, `isError: true`, candidate selectors copied from discovery, and a concrete next action. Successful mutations should identify the resolved target and changed span; a revision/diff can support verification. If adding dry-run, use the same resolution/edit pipeline and return its base revision. Append/prepend retries after an uncertain outcome require a re-read or an idempotency mechanism to prevent duplicate additions.

## Focused verification recommendations

- Round-trip every selector emitted by `list` through `get` and all three mutations; prove only the selected duplicate-title subtree changes.
- Assert zero writes for zero/multiple matches, malformed paths, fuzzy near matches, and failed child paths with valid parents. Exercise literal `/`, heading markers, Unicode, skipped levels, and duplicate siblings.
- Use source-preservation fixtures: YAML, LF/CRLF/mixed endings, no final newline, nested sections, and heading-like text inside fenced code. Decide and test supported heading forms against the chosen Markdown grammar. [CommonMark heading rules](https://spec.commonmark.org/0.31.2/#atx-headings), [fenced blocks](https://spec.commonmark.org/0.31.2/#fenced-code-blocks)
- If revisions/preview are added: stale read, two concurrent writers, preview followed by an external edit, dry-run with zero writes, and append retry after a lost response.
- Test the MCP response envelope, schema conformance, and that every suggested selector actually resolves. Keep this bug fix's acceptance evidence separate from any deferred concurrency/API work.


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
