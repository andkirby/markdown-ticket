# MDT-114 Technical Debt Analysis

2026-11-02. Scope: seven runtime section files and their tests/owner docs.
No new blocking responsibility diffusion or duplicated resolver is present.
Shared owns index/grammar/uniqueness/spans; MCP owns fresh file snapshots and
presentation. No feature capability remains dependent on January prep tasks.

## Follow-ups outside this ticket

- Existing local section writer in SectionEditor bypasses TicketService cloud
  header publication. H1 title changes are locally authoritative; projection
  integration requires a separate persistence contract preserving source bytes.
  Evidence: SectionEditor.modify, CRService.getTicketService,
  TicketService.publish projection path, architecture.md Persistence and Cloud.
- Existing MarkdownService.writeFile performs direct writes. Fresh snapshots do
  not establish cross-process serialization/CAS or crash-safe atomic replacement.
  Expected revisions, preview/diff and stable section references remain separate
  capabilities as explicitly scoped by the user.
- ContentProcessor preserves historical escaped-newline conversion and trimming.
  A generic lossless content protocol is outside this path-resolution bugfix.

No follow-up is claimed as implemented, and none changes this ticket's acceptance
requirements. No new ticket was created, no inline warning was added to product UX.


## Independent review reconciliation

Initial review found empty-H1 descendant deletion (PV-1) and output sanitization
corrupting selector JSON (PV-2). Task 2 recognizes empty ATX payloads across input
extraction, same-level detection and H1 protection. The existing sanitizer now
safely encodes literal selector JSON in both text and Markdown passes, with one-pass
collision-safe restoration. New real parser/filesystem and enabled stdio regressions
pass. These findings are repair work in this ticket, not deferred debt. Final
independent review and explicit user closure approval remain lifecycle gates.


PV-3/PV-4 were also repaired in this ticket: labels serialize on one line after
sanitization, selector JSON escapes Unicode separators, and direct segment encoding
removes selector placeholders entirely. Default/enabled stdio and HTML-created
marker regressions pass. These are not deferred follow-ups. The retained follow-up
scope remains cloud projection integration and stronger persistence concurrency.
