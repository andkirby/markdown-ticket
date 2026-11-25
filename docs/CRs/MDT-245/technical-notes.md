# MDT-245 technical notes

The [ticket](../MDT-245-configurable-ui-defaults.md) owns the rollout scope and acceptance criteria. These notes identify the code and verification paths. The deferred proposals below are not part of this rollout.

## Architecture review

**Revised; awaiting approval.** Native and MDT are mutually exclusive modes, not different scopes. The preference is browser-only; no endpoint or new dependency. Propose an Appearance setting using existing browser preference storage and change notifications. The preference must not grant Settings access or change existing capability rules; check the entry point separately if read-only viewers need to change it.

## Runtime ownership

| Owner | Implementation note |
| --- | --- |
| [Browser preferences](../../../frontend/src/config/settingsPreferences.ts) | Store and publish the selected mode once. Follow the [browser-only config contract](../../CONFIG_INSPECTION.md); no project or owner config. |
| [Shared tooltip](../../../frontend/src/components/ui/tooltip.tsx) | One mode-aware composition path. Native passes plain tooltip text to `title` without mounting tooltip roots, triggers, or providers. MDT uses the existing Radix primitive with 200 ms opening delay and local 300 ms skip-delay groups. No global DOM scanning or shared timing state. |
| [ViewModeSwitcher](../../../frontend/src/components/ViewModeSwitcher/ViewModeSwitcher.tsx) | Existing direct-to-button `asChild` example. Make it honor both modes; no per-control timing override. |
| [SortMenu](../../../frontend/src/components/SortMenu/index.tsx) | Use one provider for the sort trigger and direction button when both render. The same component serves [Board/List](../../../frontend/src/components/SortControls.tsx) and the [Documents sidebar](../../../frontend/src/components/DocumentsView/DocumentsLayout.tsx); verify the sidebar's compact variants too. |
| [DensityMenu](../../../frontend/src/components/DensityMenu/index.tsx) | Keep its own provider. [Shared anchored popover](../../../frontend/src/components/shared/useAnchoredPopover.ts) remains the source of both menus' open state and positioning. The tooltip and menu attach to the same button, with composed refs. |

- Preserve accessible names, descriptions, and native control semantics in both modes. For the inventory, separate ordinary tooltip text from semantic SVG titles, iframe names, and authored content. Treat disabled controls and truncated text explicitly; do not add tab stops or lose the only explanation. For mixed-format tooltips such as pins, provide a plain-text Native equivalent with the same identifying information.
- **Migration order:** prove both directions with the existing view switcher and native Sort/Density. Then inventory and migrate remaining MDT-owned tooltips, including existing shared call sites (pins, timestamps, forms, Documents guidance) and native labels. Record intentional exclusions rather than leaving an untracked mix.
- **Hover or focus in MDT mode:** the trigger passes the interaction to Radix; the local provider decides whether to wait. Radix already closes the previous tooltip when another opens; that does not share timing between providers.
- **Menu opens:** use the existing menu state to close the visible label and block pending openings in that group. Keep the same button mounted so focus and the menu's anchor survive. When the menu closes, wait for a new hover or focus instead of restoring an old tooltip request.
- Use the shared tooltip positioning and theme. Check both the sticky header and the narrow Documents sidebar: the sidebar is inside an `overflow-hidden` layout. If inline placement clips, use Radix's portal for that placement rather than a new overlay container or CSS changes to the sidebar.
- On implementation, record the shared policy in [PRIMITIVES.md](../../../frontend/src/PRIMITIVES.md) and update the [header](../../design/surfaces/app-header.spec.md) and [Sort](../../design/surfaces/sort-menu.spec.md) specs.

## Verification

- Switch modes on a running page, reload, and navigate between projects. Check a previously native and a previously shared trigger: Native supplies a `title` and no Radix tooltip behavior; MDT supplies no native tooltip title. Verify actual Native rendering in Safari; a DOM assertion alone verifies only the attribute.
- Extend the [MDT-293 switcher regression](../../../tests/e2e/navigation/view-mode-switcher.spec.ts): its 150 ms check reflects the old 50 ms default. With the browser clock, assert closed before 200 ms, then check opening after the timer and a render frame. Cover rapid sibling hover, independent groups, and a fresh hover after an outside click and expiry of the 300 ms window. Avoid wall-clock sleeps.
- For both menus, test opening while the tooltip is visible and opening before the 200 ms timer expires. Keep the pointer on the trigger as the clock advances, then close the menu and confirm the old tooltip does not reappear. Verify keyboard focus, Escape, and outside dismissal. Exercise sort selection and direction on Board/List and in compact Documents, and a density change using the [density suite](../../../tests/e2e/density/surfaces.spec.ts).
- Smoke-test narrow layouts and real Safari for placement and the first-hover feel. Playwright's Chromium run does not verify Safari.

## Deferred proposals

- **Hide all tooltips:** not part of the two-mode preference. Native avoids mounting MDT tooltip behavior but still shows browser tooltips. No performance gain is claimed without measurement.
- **Owner-configurable tooltip delay:** the earlier draft proposed `ui.tooltip.delayMs` (integer 0–5000 ms, with a then-proposed default of 0). If configurability is needed later, the candidate path is the [MDT-168 selector registry](../../../domain-contracts/src/config-management/selectors.ts), [storage adapter](../../../server/services/config/adapters/GlobalConfigStorageAdapter.ts), and [Settings config guide](../../CONFIG_GLOBAL_SPECIFICATION.md). An owner-controlled value would need an effective read for all viewers, not just owners. No selector is being added here; reconsider the default and validation if the proposal returns.
- **Default ticket directory:** `project.defaultTicketsPath` and a possible built-in `.tickets` default belong in separate work. The earlier design was explicit project `ticketsPath` → owner default → built-in default. Any follow-up should validate a relative path, preserve explicit project settings and existing repositories, and trace both [project config resolution](../../../shared/services/project/ProjectConfigService.ts) and [frontend fallbacks](../../../frontend/src/config/documentNavigation.ts). The current [built-in constant](../../../shared/utils/constants.ts) remains `docs/CRs`; see the [project config spec](../../CONFIG_SPECIFICATION.md).
