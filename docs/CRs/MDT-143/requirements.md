# Requirements: MDT-143

**Source**: [MDT-143](../MDT-143-cli-entrypoint-alternative-to-mcp.md)
**Generated**: 2026-03-23

## Overview

This CR introduces a standalone `mdt-cli` entrypoint for reading and mutating CR data from a terminal without requiring MCP tools or the web UI. The requirement set treats CLI ergonomics as product behavior, so the canonical `commander` command tree, retained ticket and project shortcuts, project initialization, create flows with STDIN, attribute updates, and output formatting all remain explicit downstream obligations.

## Constraint Carryover

| Constraint ID | Must Appear In |
|---------------|----------------|
| C1 | architecture.md (CLI config defaults), tasks.md (default config bootstrap), tests.md (missing-config coverage) |
| C2 | architecture.md (attribute mutation contract), tasks.md (attr parser validation), tests.md (unsupported attribute rejection) |
| C3 | architecture.md (output rendering source), tasks.md (color mapping adapter), tests.md (CLI/web color parity) |
| C4 | architecture.md (project detection behavior), tasks.md (shared detector extraction), tests.md (deep subdirectory detection) |
| C5 | architecture.md (input-handling safety), tasks.md (create pipeline), tests.md (literal persistence and injection regression) |
| C6 | architecture.md (TTY and color gating), tasks.md (non-TTY branch), tests.md (no ANSI output snapshots) |
| C7 | architecture.md (structured-output contract), tasks.md (structured-output adapter), tests.md (deterministic JSON/YAML coverage) |

## Non-Ambiguity Table

| Concept | Final Semantic (chosen truth) | Rejected Semantic | Why |
|---------|-------------------------------|-------------------|-----|
| Key resolution precedence | Explicit project-qualified inputs win; numeric shorthand resolves only through detected project context | Numeric inputs may fall back to an arbitrary global project | Prevents accidental cross-project reads and matches the CR resolution table |
| Project auto-detection depth | Search parent directories until a config is found or the filesystem root is reached | Limit detection to a fixed shallow depth | AC-7 says commands must work from any subdirectory inside a project |
| Project command namespace | `list` and `ls` remain ticket-list commands; project inspection and discovery live under `mdt-cli project` | Keep a separate top-level `projects` command alongside `project` | One namespace avoids command sprawl and leaves room for project-specific operations |
| Canonical vs shortcut grammar | `ticket get|list|create|attr` and `project current|get|info|ls|list|init` are the supported command forms, while only `mdt-cli 12`, `mdt-cli t 12`, `mdt-cli project`, `mdt-cli project <code>`, `mdt-cli create`, and `mdt-cli attr` remain approved shortcuts | Make shortcut forms the only grammar and let help/documentation drift away from the real command tree | `commander` can own the real command tree while preserving the terminal ergonomics users asked for |
| Project command dispatch | Exact lowercase `ls` and `list` after `mdt-cli project` are reserved list aliases; other tokens such as `LS` and `LIST` remain available for project-code lookup | Treat all tokens case-insensitively, so `LS` and `ls` behave the same | Preserves an unambiguous escape hatch for project codes that collide with list aliases without requiring a bespoke parser |
| Current vs explicit project info | `mdt-cli project current` is the canonical current-project command, `mdt-cli project` remains its shortcut, and `mdt-cli project get|info <code>` is the canonical explicit lookup with `mdt-cli project <code>` as shortcut | Use `mdt-cli project` to list all projects when no code is supplied | Keeps the no-argument form focused on local context while aligning help output with the real command tree |
| Attribute mutation grammar | `mdt-cli ticket attr <ticket> <attr-op><value>...` is the canonical attribute-mutation form in v1, while `mdt-cli attr <ticket> <attr-op><value>...` remains a supported shortcut alias; scalar attrs use `=` and relation attrs may use `=`, `+=`, or `-=` | Also support `mdt-cli <ticket> attr ...`, markerless `mdt-cli <ticket> <attr>=<value>` writes, or implicit append semantics | The canonical tree stays on the `entity action` pattern while preserving a short write alias for terminal use |
| Project init behavior | `mdt-cli project init` bootstraps `.mdt-config.toml`, related project metadata, and the marker-delimited MDT working-state `.gitignore` block in the current folder (idempotent merge; unmanaged lines untouched) | Require a separate top-level init command, reuse ticket creation flow, or leave MDT working-state ignores to each repo's hand-maintained `.gitignore` | Aligns with the requested parity with `bun run project:create` and keeps generated MDT artifacts out of git status in new projects |
| `create` token parsing | Type and priority tokens are order-independent; slug becomes title only when no quoted title is supplied; explicit type/priority tokens must resolve to known canonical values (unknown explicit tokens are rejected with the valid set), while an omitted type keeps the Feature Enhancement default | Type and priority are positional, slug always overrides title, or unknown tokens silently coerce to defaults | Matches the CR examples, avoids ambiguous CLI usage, and mirrors the attr-side enum strictness (MDT-263) |
| STDIN create semantics | Piped content is written after generated frontmatter and H1, and template generation is skipped entirely | Piped content augments or merges with a generated template | The CR explicitly defines STDIN mode as "no template" |
| Path display basis | Relative paths are relative to the detected project root; absolute paths require explicit config | Relative paths are relative to the caller's current directory | Project-root-relative output stays stable across subdirectories |
| Color gating | ANSI color output is allowed only for interactive terminals when color is enabled and `--no-color` is not set | Always emit colors whenever config says `true` | Prevents broken pipes and unreadable redirected output |

## Configuration

| Setting | Description | Default | When Absent |
|---------|-------------|---------|-------------|
| `cli.ticket.absolutePath` | Controls whether ticket paths print as relative or absolute | `false` | Paths print relative to the project root |
| `cli.display.color` | Controls whether interactive terminal output may use badge colors | `true` | Interactive output may use colors; redirected output stays plain text |

## UAT Refinements (2026-03-30)

- BR-1 expanded: ticket detail view shows 1st-level subdocuments from ticket CR directory
- BR-4 expanded: default 10-ticket limit (newest-first), --all/--limit flags, --files/--info output modes, ticket ls alias, positional filter arguments
- BR-5 expanded: per-element output format with color spec (code described, id gray, title white, description normal, path gray)
- BR-10 expanded: pipe-separated old→new confirmation format; no-op exits 0 with unchanged message
- BR-11 expanded: per-element color assignments (ticket title white, ticket key light-cyan, project code dark cyan, project ID gray, file paths gray)
- BR-18 added: positional list filter behavior (AND cross-field, comma+fuzzy within field) on status, priority, type, assignee, epic
- BR-19 added: --guide flag at global and per-namespace scope, generated from commander tree

## UAT Refinements (2026-05-22)

- BR-22 added: `--json` and `--yaml` structured output for supported ticket and project commands
- C7 added: structured modes are deterministic and agent-safe (no ANSI, no separators, stable schema, same object for JSON/YAML)
- Edge-9 added: `--json` and `--yaml` are mutually exclusive
- Edge-10 added: structured modes return parseable error envelopes on failure

## UAT Refinements (2026-07-09)

- BR-4 refined: list `status=` filter tokens resolve through the shared attr input gate so a status alias means the same canonical status for filtering and mutation
- BR-10 refined: attr enum resolution (status, priority) runs through a single shared input gate shared with MCP; unknown enum values are rejected with the valid set + alias map; relation values split on commas; the accepted field list and `ticket attr --help` derive from one metadata source
- C2 refined: the accepted-field list is owned by a single metadata module consumed by both the help renderer and the parser
- Edge-2 refined: unknown status/priority enum values are rejected with the valid set and alias map
- Bug fixes: `open` alias no longer means Proposed for `list` but Approved for `attr`; relation values (`related`/`depends`/`blocks`) split on commas again after a refactor regression left the branch unreachable

## UAT Refinements (2026-04-03) — project-context robustness

- BR-1 refined: `ticket get` accepts `-p, --project <code>` to resolve the ticket within the given project from any cwd; explicit `--project` wins over cwd detection; unknown project rejects with `Project <code> not found` and exit 1; behavior identical when omitted
- BR-10 refined: `ticket attr` accepts the same `-p, --project <code>` option with the same precedence and rejection semantics
- Edge-11 added: `ticket get|attr -p <code>` with an unknown project code rejects with `Project <code> not found` and exit 1
- C8 added: non-interactive consumers must be able to address a project explicitly — MCP CR tools accept a `project` parameter, fall back to detected cwd context only when it is absent, and return a structured actionable error naming the missing `project` parameter when neither is available
- C9 added: DSH plugin tool schemas mirror the CLI flag surface — `mdt_ticket_get` and `mdt_ticket_attr` accept an optional `project` passed through as `-p`; tool names and other schema fields stay stable (presets depend on them)

## UAT Refinements (2026-09-03)

- BR-16 refined: `project init` also ensures the target folder's `.gitignore` contains a marker-delimited managed MDT block, creating `.gitignore` when absent and merging into an existing one without altering unmanaged content. The canonical entry list, its evidence, and the git policy per file live in [docs/MDT_WORKING_STATE_FILES.md](../../MDT_WORKING_STATE_FILES.md) (single durable source; the shared scaffold constant must mirror it). The block ends with a `{ticketsPath}/{CODE}-*.md` negation so ticket files stay trackable when a slug collides with an ignore pattern, omits broad dot-file patterns that swallow tool configs, and leaves the spec-trace store under `{ticketsPath}/.trace/` trackable.
- Edge-12 added: init into a folder with an existing user-authored `.gitignore` preserves every unmanaged line, appends the managed block exactly once, and a second init run leaves the file unchanged (idempotent merge, no duplicate block)
- C10 added: the MDT ignore entry list is owned by one shared constant consumed by every entrypoint routing through `ProjectManager.createProject` (`mdt-cli project init`, `project:create` script flow, web-driven creation), so scaffolded ignores cannot drift between interfaces; the list is phrased canonically in docs/MDT_WORKING_STATE_FILES.md; the block is marker-delimited and re-mergeable

## UAT Refinements (2026-10-26) — strict create tokens (MDT-263)

- BR-6 refined: `ticket create`/`create` honors only known type/priority tokens. Every part of a `/`-combined type/priority token, and every standalone single-word dash-less token that would not serve as the title (any title already determined from a quoted/multi-word token or an earlier bare word), must resolve through the canonical token maps derived from domain-contracts (own-property lookup); unknown explicit tokens reject with `INVALID_CREATE_TOKEN`, the valid value set, and exit 1, creating no ticket. A token with a slash is a type/priority token when it is a single word, or when each part that contains a space is a known value (`Technical Debt/high`, MDT-300 AC-14); a slash in any other multi-word token is title text. Omitted type stays Feature Enhancement and omitted priority stays Medium. Dashed (slug-position) and quoted/spaced title tokens are never enum candidates.
- Edge-2 refined: the "unrecognized create token" clause is now explicit — an unknown **explicit** type or priority token (e.g. `chore/low`, `spike`, `feature/urgent`) rejects with the valid type and priority sets plus alias lists, in plain mode and in `--json`/`--yaml` error envelopes (`ok=false`, `error.code=INVALID_CREATE_TOKEN`); inherited object property names (`constructor`, `__proto__`) never resolve as enum tokens.

## Review Notes

- The requirements intentionally lock project detection to filesystem-root search even though the current MCP helper shows a bounded search depth. Architecture should treat the existing implementation as insufficient, not as the target behavior.
- The `project` namespace now owns current-project inspection, project listing, project-code lookup, and project initialization. Architecture should avoid reintroducing a parallel top-level `projects` command unless the CR is revised again.
- The parser decision is now explicit at the product boundary: `commander` owns the canonical command tree, while only the approved shortcut forms remain outside that tree.
- CLI read/list/current-project behaviors should consume the shared entity-service boundary (`ProjectService`, `TicketService`) rather than treating backend helpers such as `ProjectManager` as the public read/query API.
- Ticket creation is canonical under `ticket create`, with `mdt-cli create` retained only as an alias for the same path.
- Attribute mutation is intentionally stricter than ticket lookup: v1 supports canonical `mdt-cli ticket attr <ticket> <attr-op><value>...` plus the `mdt-cli attr ...` shortcut alias, but not ticket-key-prefixed write shortcuts.
- Relation attributes now have explicit operator semantics: `=` replaces the whole list, `+=` appends with duplicate suppression, and `-=` removes values. Scalar attributes stay `=` only.
- Error handling stays user-facing: invalid keys, missing arguments, and missing project context are behavioral outcomes that must remain explicit in CLI output and later tests.
- Structured output is a parallel agent-facing representation. It must not be derived by scraping human output; command handlers should build a shared result object and hand it either to the human formatter or the structured serializer.
- JSON and YAML must expose the same data shape. Prefer stable normalized fields over display-only text, while still including display labels where they help LLM agents explain results.

---
*Canonical requirements and route summaries: [requirements.trace.md](./requirements.trace.md)*
*Rendered by /mdt:requirements via spec-trace*
