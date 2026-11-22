# Requirements: MDT-278 Settings design follow-up

## Overview

This increment completes search presentation from accepted OpenPencil frames 08/11 and persistent navigation from the Settings spec. Existing runtime delivery is recorded in result.md; this increment does not reopen its storage/API design.

Canonical requirements are in requirements.trace.md. Delivery timing is Now for every requirement in this increment.

## Semantic Decisions

- Search results occupy the main content viewport. Desktop category links remain available; opening a category clears the search and opens that category.
- Typing shows results on narrow screens without navigating to a setting. Selecting a result opens the existing canonical control; no duplicate editable controls appear inside results.
- Back to results preserves query, scope, chosen result and main-content scroll. Explicit Clear search, the input clear control and Escape restore the category or narrow-screen category index captured when that query began, even after a result opened another category. An explicit category click chooses that category and clears the query.
- Search input owns ArrowUp/ArrowDown/Enter result navigation. IME Enter remains a composition event. Native control keys stay unchanged.
- Result summaries use the existing permitted catalog and confirmed-value source. No new API requests or indexing of forbidden settings.

## Constraint Carryover

C1 preserves capability filtering, catalog ranking and current persistence/route/editor owners in architecture/tasks. C2 requires existing semantic tokens, logical properties, intrinsic content layout, hover/press/focus rules and explicit scroll ownership under good-css. Browser evidence covers themes and narrow/short layouts.

## UAT refinements

- BR-3.1 shows badge and ticket identity settings with a ticket card preview. Appearance gives project navigation its own card and chip previews that update from the same accent controls. The color target picker filters by project name or code and shows each color before selection. Board & reading previews the selected Markdown text size.
- BR-3.2 gives Links & previews a testing area that responds to the current choices and uses safe sample references.
- BR-3.3 provides one workspace close command and keeps the existing project editor above Settings, with captured project context and focus return.
- BR-3.4 summarizes project visibility in Details and opens Access for the same project. Access presents project visibility alongside named access.
