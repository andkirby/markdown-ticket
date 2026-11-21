# Assessment: MDT-278 Settings design follow-up

## Verdict

**Recommendation: Option 1 — Integrate As-Is.** The existing Settings feature can absorb a local presentation correction without changing persistence, routing or authorization.

## Feature Pressure

Accepted frames 08/11 put readable search results in the bounded main content area. Current SettingsNavigation replaces category links with results inside the 264px sidebar; the destination remains visible beside them. The entire sidebar scrolls, so search can leave the viewport at short heights. Both diverge from the accepted search/navigation design.

## Fitness Summary

| Dimension | Verdict | Why |
| --- | --- | --- |
| Structural Fit | Healthy | Feature-local navigation/content seams already exist |
| Extension Fit | Healthy | Render results beside destination content using the same permitted catalog |
| Dependency Fit | Healthy | No packages, service, configuration or browser support change |
| Verification Fit | Concerning | Existing tests prove searching works, but do not establish result placement or fixed search chrome |
| Redesign Scope | Healthy | Local reversible presentation and search interaction ownership |

## Mismatch Points

Current search selection/scroll belongs to sidebar markup. Retain one feature-local search interaction owner while moving result rendering and its scroll restoration into the main content viewport. Keep category navigation recognizable during desktop search. On narrow screens, show search results as the content destination with persistent search above it.

## Dependency and Tooling Pressure

No new dependencies. Reuse native scrollers and their existing shared appearance; do not replace history owners. Add browser geometry/keyboard assertions and production screenshots. Keep the accepted mobile index/destination breakpoint, use intrinsic layout within it, and replace the centered max-width content wrapper with the good-css named content grid.

## Verification Gaps

Fresh baseline on 2026-11-21: build:all passed; focused Settings/component/route tests 44/0; existing Settings browser suite 9/0. Add executable coverage for main-area results, retained desktop categories, narrow/short scroll containment, selection/scroll return, empty scope and both themes. Historical result.md remains the prior delivery record.

## Recommendation

Integrate within SettingsWorkspace. Preserve the MDT-248 tab/preview changes from f1588230. No foundational redesign, new form engine or server work is warranted.
