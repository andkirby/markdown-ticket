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
