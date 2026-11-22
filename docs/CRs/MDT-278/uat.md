# UAT Refinement Brief

## Objective

Help people see what their Settings choices do and keep related project actions in context. Baseline `0547b2cd` delivered the Settings workspace and main-column search.

## Approved Changes

1. In Appearance, group badge and ticket identity controls with the ticket card. Give project navigation its own project card and chip previews alongside one set of shared color controls.
2. Show a small rendered Markdown sample in Board & reading.
3. Add a Links & previews testing area with sample ticket, document and missing references. Sample targets stay inside Settings.
4. Use one Close settings command and retain in-workspace Back to results and All categories navigation.
5. Show the existing project editor over Settings. Capture its project, suspend the background and restore focus after dismissal.
6. Show visibility in Project details. Manage access opens the Access tab for the same project. Access groups project visibility/share links and named grants.

## Changed Requirement IDs

Additive requirements BR-3.1 through BR-3.4. The earlier search and persistence contracts still apply.

## Affected Downstream Trace

The presentation catalog, preview sections and existing route/modal hosts supply the new behaviors. The UAT browser suite exercises the same production components and capability gates as the Settings preservation suite.

## Execution Slices

- TASK-2 covers previews, grouping and project context. Add production preview composition and the UAT browser spec. Extend Settings, its catalog and the existing project editor host. Reuse preference writers, Markdown recognition, ticket badges, project accent styling and project read-access commands.

## Validation

Run the Settings browser directory, full frontend suite, module graph, changed TypeScript, scoped ESLint and production build. Verify that a project-edit overlay preserves the originating Settings view and includes its own keyboard boundary.

## Watchlist

- The project accent colors the project card and chip. The ticket card shows the existing board badge and key behavior.
- Sample link previews use bounded example data. The document reader's link delivery and validation policy remain owned by its existing components.
- Search targets keep their keys when a row moves. Access actions preserve the selected Settings project.
