# Tests: MDT-114

Canonical verification map: [tests.trace.md](tests.trace.md).

Real shared tests cover exact and hierarchical selectors, duplicate full paths,
CommonMark heading grammar, escaped titles, malformed inputs, source preservation,
H1 protection and warmed latency. Real filesystem tests use shared/test-lib and
only fake the CR location seam; Markdown parsing and file reads/writes are real.
They verify fresh snapshots, single read per mutation, duplicate rename isolation,
refusal byte equality, CRLF/mixed endings, metadata exception and H1 title behavior.

The isolated stdio suite extends discovery/copy/get/replace/append/prepend, read
freshness and raw isError refusal. Its existing shared/test-lib facade is retained.
Four old diagnostic assertions now target preserved structured field issues,
retaining exact protocol codes. The list helper's incorrect capture is repaired.
No assertion is removed to reach GREEN and no test is skipped.

C1 byte equality/prefix/suffix assertions; C2 H1 descendant test and existing
identity guards; C3 CommonMark fixtures; C4 round trips/malformed paths; C5 warmed
100-heading latency; C6 existing handler content tests and real input processing.
No new external service. Both build command families and test runners have executed.

Baseline: shared 94 suites/1264 tests and MCP 18 suites/251 tests pass. Existing
stdio baseline: 12 pass/6 fail (two broken list helper captures and four discarded
validation diagnostic details). Baseline logs are in evidence/. New parser,
filesystem and stdio regressions must be RED before source implementation.


## Tests-stage backtracking after first execution

The existing non-existent-section E2E asserted success for a substring of the H1.
That assertion contradicts BR-2.1/BR-2.2 and the accepted no-substring requirement.
It now asserts failure/isError plus an exact H1 read. No coverage is removed.
The exhaustive list/copy matrix performs dozens of isolated protocol calls and
gets a 30-second per-test timeout; the 50ms shared resolver requirement is unchanged.
Scoped ESLint also requires mechanical test formatting; tests remain semantically
identical apart from the approved exact-name contract correction above.
Original deterministic RED evidence for the three new stdio journeys and shared/
filesystem regressions remains retained. The first deterministic completion run
is blocked on the stale assertion and per-test harness timeout, not accepted.


## Independent-review closure tests

PV-1 adds three shared empty-heading H1 cases and two real filesystem replacements
(`#`, `# `), asserting exact preserved descendant bytes and readable nested content.
PV-2 adds real service-to-sanitizer JSON decoding and isolated enabled-sanitization
stdio list/copy/get/replace/append/prepend for every selector, including an HTML and
Markdown-link title. Literal selector text is encoded safely; malformed metadata
remains sanitized. These new cases must fail against the reviewed implementation
before Task 2 begins, and all existing checks remain required.


The enabled stdio assertion for literal HTML titles must expect `<b>Literal<\/b>`
in the decoded canonical selector: the slash inside the closing tag is a literal
title slash and C4 requires escaping it. This strengthens the expected canonical
representation; the full copy/get/all-mutation loop remains unchanged. The failing
run had already decoded valid JSON; it failed only on the test's unescaped slash.


## Serialization framing and collision regressions

PV-3 covers multiline Setext labels that contain an apparent victim Selector line,
plus U+2028/U+2029 in actual ATX titles. Default and enabled service/stdin journeys
require exactly one metadata record per actual heading, a single victim selector,
copy/get for every emitted selector and isolated edits of multiline/Unicode targets
with untouched source prefix/suffix assertions.
PV-4 covers ordinary HTML-created marker indices 999 and 0 next to real selector
JSON, asserting no crash or substitution. Placeholder restoration must be removed,
not patched with a silent fallback. The four real filesystem cases and two stdio
cases require genuine RED before the Task 3 source edit.
