# Requirements: MDT-114

Bugfix, all requirements delivered In This Ticket. Canonical EARS records and
coverage routes are in [requirements.trace.md](requirements.trace.md).

## Semantic Decisions

- A section includes descendants until the next heading of equal or lower level.
  Append goes after descendants; prepend follows the selected heading; replace
  replaces the subtree body. H1 empty/header-only replacements protect descendants.
- A selector is either a unique normalized simple title or a hierarchy suffix of
  consecutive actual ancestors. Full paths from list are preferred. Levels, when
  supplied, constrain matches. Skipped heading levels do not invent ancestors.
- Delimiter is an unescaped `/` with optional surrounding spaces. Canonical
  segments escape literal `/` as `\/` and backslash as `\\`. Unknown escapes,
  dangling escapes and empty segments are errors. Optional leading `#` through
  `######` plus whitespace denotes level. Literal title prefixes are escaped in
  canonical output. Case and leading numeric labels retain compatibility;
  normalized collisions are always ambiguity errors, even for full paths.
- Only document-level headings count. Fenced/indented code, HTML blocks and
  blockquote/list-local headings do not define editable document sections.
- No fuzzy match or fallback to a parent. Identical canonical paths require manual
  disambiguation in the Markdown source; errors must say so rather than promise
  that the same path resolves uniquely.
- Replace content beginning with a same-level heading renames that selected
  heading; append/prepend strip a same-level leading heading as before without
  renaming. Header detection applies only at the start of supplied content.
- Frontmatter bytes remain except the existing lastModified scalar when present.
  H1 remains the authoritative local title; direct section writes retain their
  existing local persistence boundary. Cloud publication is not added here.

## Carryover

C1 source spans and metadata exception; C2 H1/persistence; C3 Markdown grammar;
C4 selectors; C5 measured latency; C6 text/content compatibility are carried to
architecture, tests and tasks. No new configuration or external service is needed.
No product decision remains unresolved within the user-authorized scope.
