# UAT Refinement Brief

## Objective

Round 20 — 2026-11-09. Apply the user-approved hybrid document navigation with a focused pinned-tabs settings editor, readable short labels and trailing-tab overflow. This is same-ticket MDT-248 refinement. Prior r19 closure and subsequent fixes remain historical evidence in tests.md and CR Section 8; they do not verify r20. Implementation and runtime/user acceptance are pending.

## Approved Changes

- Restore one-click document shortcuts: Main plus globally configured ordered paths, optional short labels and one temporary current-file slot. Hide absent files without placeholders.
- Add Settings > Appearance > Ticket reader > Pinned ticket documents. Add/Remove/drag handles/Up/Down, optional short labels, preview, staged Restore defaults, Save and Cancel. Use one owner-wide user.toml setting across projects, not per-ticket pin storage. Default requirements.md/tasks.md/uat.md; empty optional pins is valid.
- Keep standard font size. Use short labels or bounded ellipsis, then hide complete trailing optional tabs while preserving leading configured order. Current and All documents stay reachable; no extra toolbar band, wrap or horizontal rail scrolling. Narrow other-ticket identity may move onto the path line.
- Replace the small title dropdown with a reader-centred All documents navigator and full-height sheet at constrained sizes, reusing owner-scoped hierarchy/search, recognisable names, pane markers and separately focusable opposite-pane actions. No global ticket search or third pane.
- A Main-only ticket gets static identity and a direct current-file opposite-pane action without tabs/selector. Repository documents retain document mode without ticket navigation.
- Settings-wide redesign is separate MDT-278; no registry rewrite/dependency on MDT-238. MDT-267's responsive picker work is absorbed into this navigator rather than implemented independently.

## Changed Requirement IDs

Refine in place BR-1.13, BR-1.15, BR-1.22 and C3. Add BR-1.27, BR-1.28, BR-1.29, C9, Edge-9 and Edge-10. Preserve all prior requirement IDs and source/history/promotion/read-policy constraints. No strict requirement lock was requested.

## Affected Downstream Trace

Add settings, save-failure/return, ordered-overflow, scoped navigator, single-file and constrained-space scenarios. New configuration/editor/store/shortcut/navigator obligations and test plans connect TASK-24–TASK-26 to concrete runtime/test/doc owners. Existing toolbar/picker scenarios and obligations are refined for All documents without changing ordinary source-pane versus opposite-pane semantics.

## Execution Slices

1. TASK-24: user config contract and persistence through existing config seams; dedicated Settings editor/effective store/context return. Direct owners: domain app-config/config-management, UserConfigStorageAdapter, system router, PinnedDocumentsSettings/SettingsModal, readerPinnedDocuments/useBackendConfig and route overlay entry. GREEN: pin-settings/save-failure/return scenarios and config/storage/editor/settings test plans.
2. TASK-25: shared shortcuts, label compression/tail removal, responsive full navigator and single-file/repository composition. Direct owners: ReaderDocumentNavigation/readerDocumentShortcuts, ReaderPaneToolbar, TicketDocumentPicker/helpers, main/reference composition and reader CSS. GREEN: overflow/source-scope/simplification/constrained-space scenarios and shortcut/navigator/customization test plans.
3. TASK-26: actual-component styleguide, canonical/config inventory reconciliation and affected regression closure. Direct owners: readerToolbars/case model, reader-document-navigation browser tests/selectors and canonical reader/settings/config docs. GREEN: toolbar_styleguide_cases, full customization/UX gates and retained source/history/outline/promotion/frontmatter checks.

One editing owner per slice. Execute dependencies sequentially. tasks.md lists direct artifacts and each GREEN gate; canonical task bundles provide the closure packet.

## Validation

Specification validation completed: requirements, BDD, architecture, tests and tasks each report zero canonical issues; all stage projections were rendered. Seven new Wireloom states parsed and rendered successfully (structural validation only). Scoped whitespace validation passed.

This round updates specifications and canonical trace only. No runtime code, development-server restart, browser acceptance or implementation test pass is claimed. Validate/render requirements → BDD → architecture → tests → tasks, then all stages. During implementation reproduce the new expectations RED, close each slice's targeted GREEN gate, then run appropriate affected regressions/build/TS/lint/CSS checks. Record native results, retries/skips and manual acceptance separately.

## Watchlist

- Preserve unrelated work, source-qualified histories/read policy, single scroll owners, copy/fragment/frontmatter/outline and existing modal close scopes.
- One saved config authority; successful Save updates current-browser pane consumers without navigation. Other browsers load the persisted config normally; no new live cross-browser push claim.
- Explicit empty pins must not reset to defaults. Missing current-ticket files are not invalid global configuration. Root Main is built in, not a user-configured filename or accumulated open tab.
- Do not reduce fonts or silently invent abbreviations. Hidden tabs are a configured leading-prefix overflow, with one visible current-file exception. Keep owner identity legible at the 340px pane floor.
- Restore focus/reading context when Settings closes; no nested navigator/dialog stack and no implicit save on Close/Escape. Generic Advanced must not render a duplicate editor.
- Temporary image mockups are explanatory only; canonical surface contracts and actual-component styleguide govern implementation. Broad Settings redesign stays with MDT-278.
