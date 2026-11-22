# Architecture: MDT-278 Settings search presentation

## Overview

Keep the existing Settings feature and persistence architecture. Separate its search interaction state from sidebar markup so readable results can use the existing main content viewport. This is a local, reversible presentation refinement; public APIs, runtime owners, route history and resource mutation contracts do not change.

## Module Boundaries

Existing SettingsWorkspace/index.tsx remains composition and destination/target owner. Existing catalog.ts remains the only permitted-entry/ranking source. Existing SettingsNavigation.tsx renders search input and category links; it no longer renders results. Existing WorkspaceContent.tsx remains the main scroller/destination host.

Proposed useSettingsSearch.ts owns only query, scope, active result and results-scroll restoration. Proposed SettingsSearchResults.tsx renders the result heading, scope filter, description/breadcrumb/confirmed summary, empty state and keyboard hints. It performs no API requests and renders no editable preference controls. Canonical activation still calls the current openTarget path.

Existing workspace.css owns feature layout in its component layer; design-tokens.css owns the single fluid content-gutter token in both themes. The named content grid replaces centered max-width/margin geometry. Independent category/main scrollers keep search chrome outside the scrolling areas. Shared native scrollbar styling and the accepted mobile index/destination breakpoint remain.

## Critical Flows

Search input → feature-local search state → existing searchSettings(permitted entries) → main results. Arrow keys update one active index and reveal the corresponding result in the main scroller; Enter activates it unless IME composition is active. Opening captures main scroll and calls existing canonical target navigation. Back remounts results, restores scroll and focuses search. The composition owner captures the browsing category and whether the narrow-screen index was active when the first nonempty query starts. Explicit Clear search, input clearing and Escape restore that destination through existing navigation. The index uses the existing empty category route. Choosing a category clears the query and opens that category. Search state does not become a category or route owner.

## Invariants

C1: no backend, descriptor validation, browser writer, scalar session, project/editor, capability or route-owner changes. Filter before counting. Retain original reader state and the main content ref. No duplicate search catalog or editable result controls.

C2: logical properties, semantic tokens, content-grid tracks, min-block-size:0, contained native scrolling, hover capability guards, active feedback and focus-visible outlines. User-supplied summaries wrap within their own text boxes; no truncation hides required text. No new CSS browser-floor dependency.

## Structure and Extension

Search presentation lives in SettingsWorkspace. The UAT changes also touch the production components and overlay host reused below. Browser verification lives in the Settings suites. The production styleguide mounts the same workspace, and future settings use the catalog.

## Migration and Rollback

This round has no storage migration. Canonical setting keys remain stable when rows move. The project editor retains its existing update command.

## UAT ownership

Settings composes samples around the production ticket card, project card, project chip, reader density class and Markdown link recognizer. The project card and chip use the same accent target and settings. The picker uses the shared project matcher and reads accents through the same Settings session as the previews. Preview state is presentation state. The existing preference and scalar sessions remain the value and write authorities.

The Settings-origin project editor is open when the existing route intent holds a captured project and Settings is open. The board entry retains the existing edit command and project selection. The overlay host renders the shared editor above Settings. The workspace suspends its own interaction and returns focus to the originating action when the editor closes.

Project details and Access read the same project selection and sharing label. The Access tab mounts the existing sharing editor and the named grant owner.
