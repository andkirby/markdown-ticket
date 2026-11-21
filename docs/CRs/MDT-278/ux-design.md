# UX: MDT-278 search presentation follow-up

## Intent and Approved Reference

Implement accepted OpenPencil frames 08/11 faithfully: query in fixed navigation, readable matches in the bounded content area, one canonical editor per setting. Category/destination and scope semantics already approved in the Settings spec remain in force. No new product decision is required.

## Surfaces and States

Desktop retains category links during search. The main area shows a result count/query heading, scope filter and vertically stacked results. Each result contains label, help, category, scope and confirmed value/availability. Empty results retain query/scope and offer Clear search. Selecting a category returns to browsing and clears query.

At narrow widths, typing shows results below persistent search; category index and results do not share competing scrolling space. Short-height category lists and main results scroll independently of search. Result text wraps without horizontal clipping in Light/Dark. Search fields and mobile controls keep the existing target minimum.

## Interaction and Accessibility

Arrows and Enter work while search is focused; IME Enter is ignored. Active result is identified by aria-activedescendant and a visible surface/marker. Buttons retain accessible names, focus-visible outlines and press feedback. Result activation focuses/highlights the canonical row via the current target owner. Back to results restores query, scope, chosen match and scroll, then focuses search. Explicit Clear search, the input clear control and Escape restore the category captured before the query began, including General → search type → open Appearance result → clear → General. A category click chooses that category instead. Escape clears query before dismissing Settings. No duplicated input controls inside results.

## Alternatives

Keeping results in the narrow sidebar was rejected because it conflicts with accepted frames and makes descriptions hard to scan. Rebuilding global search, replacing the modal system, or adding a new store is outside scope.

## Owner Impact and Review

Update Settings spec/interactions for result placement and scroll ownership after independent UX review. Historical mockups and .fig remain accepted inputs. Proposed module ownership is in architecture.md. Independent reviewer verdict: PASS (2026-11-21). The required previous-category restoration correction was incorporated in requirements, architecture and canonical BR-2.2/scenario before approval. No required changes remain; verification must cover stable-key selection and stale ARIA prevention.
