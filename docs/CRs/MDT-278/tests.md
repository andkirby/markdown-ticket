# Tests: MDT-278 Settings search presentation

Canonical coverage and file links are in tests.trace.md. Search-layout.spec.ts contains eight cases covering two themes, canonical return and clearing, standalone launcher focus after reopening, mobile category index restoration, and three narrow or short viewports. Existing workspace.spec.ts retains nine compatibility journeys.

The new suite must demonstrate RED against unchanged production code, then GREEN through the real application. Run with `bun run test:e2e -- tests/e2e/settings/search-layout.spec.ts`. The final combined browser command adds workspace.spec.ts. Fresh production build, full frontend suite, scoped ESLint, semantic classes and TypeScript/module checks supplement browser evidence.

C1 is covered by existing capability, autosave, editor and reader journeys, plus scope, active identity and standalone launcher-focus assertions. C2 is covered by real geometry, persistent search/category scrolling and Light/Dark screenshots. Review CSS for logical properties, tokens, hover, press and focus states. These browser journeys execute the production component graph, catalog and native scrollers.

The four UAT journeys in uat.spec.ts check independent ticket badge and project navigation previews, reader density, link samples, and project edit/access lifecycle. At 390 pixels the project card and chip reflect the same selected project, style and custom color. Existing sharing and dismissal tests follow the approved destination and single close control.
