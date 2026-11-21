# Acceptance: MDT-278 Settings search presentation

This increment uses the existing Playwright wrapper and isolated project fixtures. Canonical scenarios are in bdd.trace.md; executable owner is tests/e2e/settings/search-layout.spec.ts. No acceptance waiver applies.

The three journeys cover readable desktop results, canonical-control return with keyboard/scroll preservation, and narrow/short persistent search. Existing workspace.spec.ts remains the compatibility lane for autosave, focused editors, capabilities, route/reader return and production styleguide.

First execute the new browser assertions against unchanged production code to establish RED. Do not weaken existing assertions or remove the original browser journeys.
