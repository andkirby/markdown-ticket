# Settings workspace — review mockups

Related: [spec](settings.spec.md), [interaction contract](settings.interactions.md). These OpenPencil frames record the 2026-11-10 design. The executable Settings workspace and current spec cover the later UAT previews, single Close action and project access layout.

The requested visual authoring medium is OpenPencil. [Current editable file](../../../designs/mdt-current-project-scopes.fig) → **Settings · MDT-278 proposal**. [Preview index](../../../designs/settings-278/README.md).

The workspace shell has one design owner. The screens below illustrate content, scope, editor and breakpoint differences using the same navigation/search/control families.

| State | Reference frame |
| --- | --- |
| Default, ordinary automatic saving | 01 · General |
| Browser and owner-wide appearance groups | 02 · Appearance |
| Browser preferences plus entry to focused pin editor | 03 · Board & reading |
| Owner-wide toggles without row Save actions | 04 · Links & previews |
| Saved project summary and explicit change entry | 05 · Projects |
| Named grants before creation | 06 · Access |
| Installation/browser diagnostic grouping | 07 · System |
| Cross-category search with one canonical editor | 08 · Search |
| Narrow category index | 09 · Mobile settings index |
| Narrow input and local save feedback | 10 · Mobile General |
| Narrow search results | 11 · Mobile search |
| Small immediate color editor | 12 · Color popover |
| Complete-list draft and Apply | 13 · Pinned documents dialog |
| Captured project and explicit Apply | 14 · Sharing dialog |
| Name, searchable project assignment, expiry, Create | 15 · Named access dialog |
| Short viewport, invalid draft and retained saved value | 16 · Short viewport |
| Narrow compound editor with fixed Apply/Cancel and a scrolling body | 17 · Mobile pin editor |

**Settings · components & states** owns reusable controls and local saving/error examples. **Settings · audit & directions** owns reference synthesis and the proposed architecture board; those boards are review context, not product screens.

Apply **MDT semantic → Light / Dark** to an outer frame. UI descendants inherit semantic variables; the saved fixture palette represents actual selected colors and remains constant across modes. First-round artifacts are superseded and archived under `designs/settings-278/archive/round-1/`.

Static frames do not establish executable search, focus, scrolling, permission enforcement or persistence. Those gates are listed in the [architecture proposal](../../CRs/MDT-278/settings.architecture-proposal.md).
