---
code: MDT-298
creationId: 36408586-1125-40e5-bcb7-ea29c2f912ca
status: Implemented
dateCreated: 2026-12-02T23:49:16.355Z
type: Bug Fix
priority: High
component: shared,cli
relatedTickets: MDT-209
implementationNotes: "One shared YAML codec: create, update and refs writes are quoted, re-parsed, schema-validated and atomically renamed; legacy invalid frontmatter stays readable with a diagnostic."
---

# Prevent invalid YAML and partial ticket attribute writes

## Problem
A normal `impl-notes` update containing a colon followed by a space writes invalid YAML, then returns an error after the ticket file has already changed. The ticket becomes unreadable until its frontmatter is repaired manually. This was observed through the native `mdt_ticket_attr` tool on 2026-12-02 while updating SMFL-045.

This is a failure of the supported mutation path, not an agent directly editing frontmatter. It is related to MDT-209's write-governance concerns but should not wait for that broader work.

## Observed reproduction
Use a disposable project/ticket; do not corrupt the now-repaired incident ticket.

1. Start with a valid ticket, including a `refs` string array.
2. Call `mdt_ticket_attr` with an `impl-notes` value containing `: `; the observed value began `Code and specs delivered: API 63ad5877e / PR1258, Site ecdb59715 / PR84.`
3. The writer emits an unquoted scalar:

```yaml
implementationNotes: Code and specs delivered: API 63ad5877e / PR1258, Site ecdb59715 / PR84.
```

4. The command returns `ATTR_UPDATE_FAILED`. Diagnostics include `Nested mappings are not allowed in compact mappings` and a misleading `Ticket SMFL-045 is ambiguous` error despite listing only that ticket path.
5. The failed operation has nevertheless persisted the invalid line. Quoting that scalar with YAML-compatible JSON quoting restored readability; native ticket get then succeeded.

The original incident was observed and repaired.

## Confirmed root cause (reproduced 2026-12-06 at 51fa480b)
Frontmatter is read and written by four code paths that follow different rules:

| Path | Location | Behavior |
|------|----------|----------|
| Read | `MarkdownService.parseYamlFrontmatter` | Hand-written line splitter: split on first colon, strip matching quotes, guess dates from key names containing `Date`/`Modified`/`Created`. Then calls `readReferenceFrontmatter`. |
| Read `refs` | `referenceFrontmatter.readReferenceFrontmatter` | Strict `yaml` `parseDocument`; throws on any document error once a `refs` key exists. |
| Write (create) | `MarkdownService.generateYamlFrontmatter` | String interpolation, no quoting. |
| Write (update) | `MarkdownTicketRepository.updateField` | Line replace/insert of `${field}: ${value}`, no quoting. |
| Write `refs` | `referenceFrontmatter.writeReferenceFrontmatter` | `yaml` + `JSON.stringify`; already correct. |

Direct reproduction against the shared source:

- `updateField(..., 'implementationNotes', 'Delivered: API v2')` on a ticket **without** `refs` parses (the line splitter tolerates it). The same call on a ticket **with** `refs: ["a"]` makes `parseYamlFrontmatter` return `null`: the strict `refs` reader throws on the unquoted colon-space scalar. This is why the failure appears only on some tickets and surfaces as a misleading identity error.
- A value containing a newline injects keys: `implementationNotes = "line one\nstatus: Implemented"` changes the parsed `status` to `Implemented`.
- `persistCRAttrs` writes with non-atomic `fs.outputFile`, then re-reads with `getCR`; nothing validates before the write.

16 of 264 top-level tickets in this repository's `docs/CRs/` currently fail a strict YAML parse (all through unquoted values), so existing files must stay readable during the fix.

## Fix direction
- One frontmatter codec in `shared` built on the `yaml` Document API (already a `shared` dependency): `parseDocument` to read (errors surfaced as diagnostics), `doc.set(field, value)` to edit, `doc.toString({ lineWidth: 0, flowCollectionPadding: false })` to write. This quotes values as needed, emits multi-line values as block scalars, and preserves field order, comments, unknown fields and the existing `refs: ["..."]` style. Create, update and `refs` writers all use it; only changed fields are rewritten.
- Field types come from `PersistedTicketFrontmatterSchema`, not from key-name guessing. Legacy unquoted values that strict YAML resolves to numbers/booleans (for example `phaseEpic: 2025`) still read as strings where the schema expects strings.
- Safe write in `persistCRAttrs`: read → edit document → serialize → re-parse and schema-validate → on failure throw with the real error and leave the file untouched → write temp file in the same directory and rename over the original.
- Legacy files: try strict parse first; on failure fall back to the current line parser for reading only and attach a diagnostic, so no existing ticket becomes unreadable. The next successful write normalizes the frontmatter. This fallback is a read-only migration aid, not a second writer.

## Expected behavior and acceptance
- Supported string attributes, especially implementation notes, round-trip exactly through valid YAML. Cover colon-space, quotes, hashes, leading YAML indicators (`-`, `[`, `{`, `*`, `&`, `!`, `|`, `>`), newlines, Unicode, and values such as `null`, `true` and `123` that must stay strings, using the existing test harness.
- A value containing a newline can never add, remove or change another frontmatter key.
- Tickets with and without `refs` behave identically for the same attribute value.
- Tickets whose existing frontmatter fails strict YAML remain readable through get/list, with a diagnostic; a later attribute write leaves them as valid YAML.
- Validate the resulting document before replacing the original. A rejected update leaves the original ticket bytes unchanged; a failure must not leave malformed or partially applied frontmatter.
- Preserve the body, unrelated attributes, unknown fields and ordered `refs`. Existing refs and tickets without refs remain readable through the normal get/list paths.
- CLI and native-tool paths use the shared mutation fix; do not add serialization business logic to the CLI or a second YAML parser.
- Add focused regression cases for the observed scalar and failed-write preservation. Errors identify the actual validation/write failure rather than manufacturing a ticket-identity ambiguity.

## Investigation entry points
- `shared/services/ticket/TicketMutationService.ts` — `persistCRAttrs` updates fields, writes the file, then calls `getCR`.
- `shared/services/ticket/MarkdownTicketRepository.ts` — `updateField` line-based writer; `writeContent` non-atomic write.
- `shared/services/MarkdownService.ts` — `parseYamlFrontmatter` line reader (also used at the second parse site near line 425); `generateYamlFrontmatter` interpolating writer.
- `shared/services/ticket/referenceFrontmatter.ts` — strict YAML parsing exposes the invalid scalar; its writer is the model for the codec.

## Incident evidence
SmartFlyer local ticket SMFL-045, its `plan.md` and `reflection.md` under the SmartFlyer project's `.tickets/SMFL-045/`. Only that ticket's generated notes were repaired; unrelated tickets were left unchanged.