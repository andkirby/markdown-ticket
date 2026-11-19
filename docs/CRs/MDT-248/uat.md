# UAT Refinement Brief

## Objective

MDT-248 r24: make grouped tabs quick anchored dropdown menus instead of the centred All-documents popup. User requests this UX correction.

## Approved Changes

### UAT r24 — anchored family dropdowns

A family tab opens a compact, non-modal dropdown anchored directly beneath that tab, using the existing Radix Popover interaction pattern. No backdrop, centred navigator shell, page-wide blocking, close button or footer. Show the family label and readable-file count, every matching document immediately in canonical source order, the current checkmark and a separate opposite-pane arrow on each row. Remove the redundant outer family folder; retain nested paths and disambiguate duplicate filenames visibly. Exact matching, grouping membership, pin order and saved settings are unchanged.

Small families (up to eight files) need no search field. Larger families add search and a bounded internal scroller; the dropdown grows only to its content and stays within available viewport space, flipping above or shifting at edges. Keyboard arrows/Home/End and letter navigation reach files; Tab reaches the opposite action; Escape/outside dismiss without hiding reference or closing the reader. Restore the invoking tab, or a safe live source control if it disappeared; outside clicks retain their destination focus. Opening another family or All documents closes the current dropdown.

All documents retains the roomy searchable navigator and full hierarchy. Its pinned-family shortcuts may scope that existing navigator; they do not create a second layer. No redundant root expansion is required in the tab dropdown.

## Changed Requirement IDs

Refine BR-1.31 in place; BR-1.13 remains the All-documents contract. C2/C3/C8 and existing ownership/history/configuration invariants remain.

## Affected Downstream Trace

reader_family_dropdown_is_anchored / reader_family_dropdown_scales; OBL-reader-r24-dropdown; TEST-reader-r24-dropdown; TASK-30.

## Execution Slices

TASK-30: compact Radix dropdown, display-only item labels/keyboard and local source-bound visibility; full navigator retains its own scoped view. Update r23 presentation tests, new dropdown journeys, styleguide, owner docs and local Pencil after specs.

## Validation

Capture the current modal behavior as RED; verify anchor/no-backdrop/no-inert geometry and actual file actions, then existing family/reader regressions, builds/types/lint/metrics/dependency and trace. Independent completion review and human visual acceptance are separate.

## Watchlist

No pattern reaches a URL or file API. No backend restart or settings mutation is required. Keep All documents and family dropdown states exclusive, preserve selected source/scroll/history, and distinguish duplicate labels using actual paths. Retain unrelated work and ignored image/Pencil policy.

Design source: local ignored `designs/mdt-current-project-scopes.fig`, page `MDT-248 · Reader r24`; original pages retained. Production styleguide uses the same dropdown component in both panes.
