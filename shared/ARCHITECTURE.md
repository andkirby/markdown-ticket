# Architecture: @mdt/shared

Shared owns reusable application operations, policy, contracts adapters and named
I/O adapters used by REST, CLI and MCP. Canonical schemas/types belong to
`domain-contracts`; shared is not a pure domain package.

## Owners and public imports

| Owner | Responsibility |
| --- | --- |
| `models/` | Canonical contract re-exports and existing ticket/config normalization |
| `services/ProjectService.ts`, `services/project/` | Catalog/discovery, canonical project identity, worktree-aware scans, registry and project config operations |
| `services/project/ProjectConfigService.ts` | Project-file mutation and named read contracts; synchronous project updates, selector writes, document patches and legacy migration |
| `services/project/ProjectConfigLoader.ts` | Compatibility delegate for discovery's distinct tolerant migration read |
| `services/TicketService.ts` | Stable public facade and existing local/cloud creation, recovery, projection and identity-observation orchestration |
| `services/ticket/TicketQueryService.ts` | Ticket read/list/filter/sort/pagination and external-reference presentation |
| `services/ticket/TicketMutationService.ts` | Complete mutation validation/persistence ordering and attribute-batch composition, reusing epic/derived/reference rules |
| `services/ticket/TicketRepository.ts` | Ticket-specific persistence port |
| `services/ticket/MarkdownTicketRepository.ts` | Identified Markdown reads, byte-preserving field edits, rendering, exclusive creation/replay, rename and removal |
| `services/ticket/ticketFile.ts` | The single ticket-file writer: atomic replace, no-overwrite create, one-step rename, change-since-read conflicts and their retry |
| `services/ticket/ticketFileName.ts` | The one place a ticket file name `<key>-<slug>.md` is built (create and rename): canonical key, safe user slug, path kept inside the tickets directory |
| `services/ticket/ticketFileDiagnostics.ts` | Per-file read problems (legacy frontmatter, ticket-named file without frontmatter); logged once per change, or collected for the CLI to render |
| `services/search/SearchService.ts` | Project scoring and ticket matching/ranking/ties/deduplication/limits, including retained unified grouping semantics |
| `services/ticket/TicketLocationResolver.ts`, identity/subdocument helpers | Existing physical ticket routing, ambiguity rejection and subdocument policy |
| `services/cloud-sync/` | Existing typed protocol clients, credentials, creation/projection journals, recovery, stream clients/read model; server owns activation |
| `tools/` | Existing project/config tooling over shared operations |
| `test-lib/` | Isolated filesystem/process fixtures and test launch utilities |

Existing `@mdt/shared/services/TicketService.js`, ProjectService and model imports
remain valid. The ticket facade constructs concrete collaborators for backward
compatibility and supplies capability dependencies and the existing publication
operation. New collaborators accept narrow injected operations/ports, without
Express objects or runtime watcher/client ownership.

## Persistence boundaries

Rejected complete ticket validation precedes any canonical write/publication.
Accepted local persistence and cloud publication remain separate steps, with the
existing explicit recovery/journal outcomes. Markdown content stays authoritative;
projections, diagnostic caches and journals do not become ticket bodies.

ProjectConfigService retains separate entrypoint contracts: ordinary reads validate
ticketsPath and may migrate legacy config; discovery reads preserve their distinct
migration cleanup; selector display is tolerant and selector write reload rejects
invalid existing data except missing files. Synchronous project operations and
registry-before-local ordering remain. An obsolete document section is treated by
its existing operation-specific policy. Global/user config, registry sharing, pins,
favorites and trace stores retain their separate authorities and storage semantics.

`utils/configWriteCoordinator.ts` provides one process-local resource queue for
participating global/user/selector configuration writers. Server global/user
adapters, `tools/config-cli.ts` and the server's SystemService use it around
read → validate/mutate → atomic replacement. `ConfigManager.set` reads inside
the queue; explicit whole-snapshot replacement retains its existing semantics.
Existing parent-directory aliases resolve to one resource key, failures release
the queue, and independent config resources progress independently.

Ticket files are written only through `services/ticket/ticketFile.ts`
(attribute/status edits, section edits, create, rename,
`MarkdownService.writeMarkdownFile`). Content goes to a `.tmp` file beside the
ticket and is renamed over it; a failed write removes the temp file. A new name
(create, rename) is published with a hard link of the complete temp file, so
it never replaces a file that appeared after any check (`EEXIST`). Without hard
links the name is first claimed with an exclusive empty file that the temp file
replaces. Rename writes the retitled file under the new name, then removes the
old one: a refused rename leaves the source unchanged, and an interruption
between the two leaves both files, reported as `ticket_key_ambiguous` with both
paths until the same rename is run again (it removes the old file, or an empty
claim; `mdt-cli ticket rename` does this). A lookup that sees both names while a
live rename holds their locks waits for it and looks again, so only an
interrupted rename or a real duplicate is reported as ambiguous. Rename edits the body's first H1 outside code fences, never the
frontmatter.

Create and rename build the file name only through
`services/ticket/ticketFileName.ts`. The key must be a canonical ticket key; a
user-supplied slug is kept as given (non-ASCII included) unless it is empty,
contains a path separator or a control character, is a dot segment, or is
longer than 176 UTF-8 bytes (so the name and its lock and temp names fit the
255-byte limit). Such a name is refused with `TicketFileNameError` (code
`invalid_ticket_file_name`, REST 400, CLI exit 1) before anything is written;
create checks it before a number or cloud reservation is taken. The resolved
path must also stay directly inside the tickets directory.

A mutation passes the content its change was computed from and is refused with
`TicketWriteConflictError` (code `ticket_write_conflict`, REST 409) if the file
no longer holds those bytes; it is then recomputed on the latest content up to
three times. Every attempt must find the ticket identity (key and
`creationId`) the first lookup found: a different ticket placed at the path is
rejected, never changed. This holds for attribute and status edits, section
edits (`MarkdownService.writeFile` with an identity), rename, and delete (which
checks under the ticket lock before removing the file). A file that is not
valid UTF-8 is never rewritten (`TicketFileEncodingError`); like frontmatter
the codec cannot rewrite safely, it surfaces as `ServiceError`
`VALIDATION_ERROR` with `details.reason: 'ticket_write_rejected'` (REST 422).

The check-and-replace step runs under `withTicketLock`, which coordinates
server, CLI and MCP processes on one host or a shared mount. Each writer
creates its own `<ticket>.<host>-<pid>-<start>-<random>.lock` entry and proceeds
only when no other entry has a live owner. A waiting writer creates its entry
only once the others are gone, and when entries collide the oldest stays while
the others withdraw, so contention cannot starve every writer. A lock is taken
over only when its owner is provably dead: same host identity (host name, plus
boot id and pid namespace on Linux) and no process with that pid, or one with a
different start time (when the start time cannot be read, as on Windows, a running pid counts
as the owner). Age alone never breaks a lock, and an entry from another host or
container is never broken. A writer waits up to 3 s for a live owner, then
fails with a conflict that names the lock file; a leftover from another host is
deleted by hand once no writer runs there. Local creates hold the
`.mdt-create` lock of the tickets directory while they scan the next number and
create its file, so concurrent processes never share a key. Lock files from
earlier versions (`<ticket>.lock`) are ignored. Writers that bypass MDT
(editors, git, agents editing files) are detected up to the check; a change
landing between the check and the rename is replaced.

Atomic replacement prevents torn config replacement. The queue does not lock
another backend/CLI process or external editor, detect revisions, coordinate
file-symlink/hard-link aliases, or provide a transaction spanning registry/local
files or cloud state. Project-file operations retain their separate synchronous
owner; this is not a generic persistence transaction service.

## Build and testing

`bun run build:shared` builds the package before consumers; `bun run dev:full`
includes it. `bun run --cwd shared test` exercises the owning package. File-backed
integration uses `shared/test-lib`; see its [guide](test-lib/write-tests-guide.md).
The repository's `check:modules` gate prevents shared transport/reverse imports and
search dependencies on ticket mutation/storage internals.

## Markdown section operations

`services/MarkdownSectionService.ts` owns document-level CommonMark heading indexes,
canonical escaped selectors, exact normalized matching, uniqueness and original-source
span edits. MCP SectionManagement adapts this shared contract to fresh file snapshots
and formatted tool responses. Section content includes descendants until the next
heading of equal or lower level. No body cache or independent write-only selector
policy is authoritative. Section writes retain the existing local Markdown writer;
this path adds neither cloud publication nor cross-process compare-and-swap.
