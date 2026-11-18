# Settings redesign — audit, research and design decisions

MDT-278, updated 2026-11-10. **The user accepted the workspace/autosave/focused-editor direction. Revised visual details and runtime implementation remain subject to review and verification.**

[Canonical composition](../../design/surfaces/settings.spec.md) · [Interaction contract](../../design/surfaces/settings.interactions.md) · [Mockups](../../design/surfaces/settings.mockups.md) · [Architecture proposal](settings.architecture-proposal.md) · [Current editable file](../../../designs/mdt-current-project-scopes.fig).

This document owns audit findings, research and rationale. It does not duplicate the canonical UX contract or claim runtime readiness.

## Existing-design audit

The initial expert walkthrough reviewed Settings at `http://localhost:3070/prj/SMFL`, all four tabs, current components and configuration sources. No values were edited. This was a walkthrough/source review, not a user study.

| Finding | Evidence | Design response |
| --- | --- | --- |
| Finding a setting requires guessing | Four broad tabs; no settings search | Fixed sidebar search and stable task categories |
| Technical names replace explanations | Raw keys and “Boolean.” in Advanced | Plain labels/help, with original keys retained as search aliases/details |
| Ownership is unclear | Browser, personal installation and shared configuration mix together | Scope shown beside each coherent group; no storage-based navigation tree |
| Scanning is expensive | Wide label/control separation; long groups | Bounded content column, quiet cards, aligned rows |
| Save behavior varies without a clear model | Immediate preferences and explicit backend Save rows | Commit policy based on the edit: immediate, valid-input, compound Apply, explicit action |
| Named access is mixed with project sharing | Long creation checklist before existing grants | Project summary in Projects; named grants first in Access; focused creation form |
| Documentation had source drift | Legacy Smart Links/Card Density entries; missing newer controls | Canonical Settings docs now describe the revised target and explicitly distinguish the existing modal runtime |

The original running app differed from newer source: Advanced showed ten config fields and no build-identity section. Active MDT-248 work has since added/changed reader settings and contextual entry code in the working tree. Those changes were preserved and are not readiness evidence for MDT-278.

Representative tasks: theme/default view; ticket-type icon; badge visibility; hover previews; one project's visibility; named access; pin configuration and return to the reader.

## Research

Primary product documentation checked during this design work. Applying these patterns to MDT is a design inference.

| Reference | Pattern used |
| --- | --- |
| [VS Code settings](https://code.visualstudio.com/docs/configure/settings) | Search, direct setting destinations, scope distinction and immediate ordinary preference changes |
| [Notion workspace settings](https://www.notion.com/en-gb/help/workspace-settings#search-your-settings) | Search opens the canonical setting and highlights the row |
| [Linear preferences](https://linear.app/docs/account-preferences) | Task-based grouping, concise labels and descriptions |
| [GNOME popovers](https://developer.gnome.org/hig/patterns/containers/popovers.html) | Small, low-complexity anchored editors; keep larger compound work in focused dialogs |

The user supplied a Settings reference with search in the sidebar, a bounded reading column, quiet grouped rows and compact trailing controls. These are adopted in the revised OpenPencil workspace while retaining MDT's semantic Light/Dark modes and ownership rules.

## Alternatives and accepted direction

| Direction | Assessment |
| --- | --- |
| Add search to existing tabs | Small migration, but broad tabs and Advanced remain difficult to navigate |
| One searchable list | Useful for results; weak default browsing and project orientation |
| First-round scope-grouped sidebar with explicit Save rows | Clarified ownership, but produced more categories and retained Save clutter |
| Revised task-based workspace with commit policies | Accepted direction: seven task categories, group-level scope, ordinary autosave and focused compound editors |

The revised design supersedes the first-round Save-row treatment. First-round exports/source are archived outside the current review index.

## Decisions recorded

- A dedicated visual workspace, with search in its sidebar and a bounded content column.
- Seven destinations: General, Appearance, Board & reading, Links & previews, Projects, Access, System.
- Scope remains explicit at the card/row; browser and owner-wide settings do not become project settings when a project is selected.
- Ordinary toggles/selections save immediately. Number/text/hex fields commit valid completed input on Enter or blur.
- Pinned-document editing and project sharing use focused dialogs with Apply. Named access uses explicit feature commands. The main Settings surface has no Save bar or per-row Save buttons.
- Color selection uses a small immediate popover. Compound forms are not compressed into popovers.
- Existing domain schemas, storage files, permission checks and reader pin ownership remain authoritative. MDT-238's registry rebuild is independent.
- Full-page presentation preserves the originating reader owner and its focus/history/scroll; the architecture proposal isolates this responsibility in a Settings navigation hook.

## Current deliverable and limits

The current `.fig` contains revised workspace, search, mobile, popover/dialog, short-height and feedback references plus research/architecture boards. The preview index records completed static checks.

No runtime application code, configuration values, authorization or server lifecycle was changed by this revision. File-write serialization, scalar autosave state, route/focus integration, styleguide implementation and runtime verification remain required work. Their ownership and gates are explicit in the architecture proposal.
