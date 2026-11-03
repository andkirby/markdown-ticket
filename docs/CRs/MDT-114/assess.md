# Assessment: MDT-114

## Verdict

**Recommendation**: Option 2 — Redesign Inline, within the user's authorized bounded scope.
Feature/bugfix mode; do not replay prep. Prep tasks record the service extraction
as complete, and current SectionService/Repository/Editor/Presenter/PathResolver
exist. Remaining old audit checklist items and January complexity targets are
historical, not prerequisites. No foundational redesign is needed.

## Feature Pressure

Callers need discoverable, copyable selectors with one meaning for reads and writes.
Current shared matching uses substring comparisons and returns only one hierarchical
match; MCP write validation caps depth at two; independent repository caches retain
stale bodies. SectionEditor resolves after reading and globally regex-renames a
heading. These assumptions conflict with unique targeting and span-safe mutation.

## Fitness Summary

| Dimension | Verdict | Why |
| --- | --- | --- |
| Structural Fit | Concerning | Identity must have one shared owner |
| Extension Fit | Concerning | Repository/editor use separate snapshots |
| Dependency Fit | Healthy | Existing markdown-it supplies token line maps |
| Verification Fit | Concerning | 23 mocked handler tests pass without proving parser behavior |
| Redesign Scope | Healthy | Shared section model plus current MCP adapters |

## Mismatch Points

Unify parsing and selector matching in MarkdownSectionService; keep MCP formatting
and ToolError conversion at adapters. Replace independent caches with fresh per-call
source snapshots. Mutate selected source spans rather than global heading regexes
or document serialization. These are bounded ownership adjustments.

## Dependency and Tooling Pressure

No new package, config, runtime or browser work. Use existing shared/test-lib and
stdio E2E. Test real Markdown parsing, ambiguity refusal and untouched bytes.

## Verification Gaps

Need RED regression tests before source changes, source fixtures including fences,
CRLF/mixed endings/Unicode, duplicates and renamed headings, and real stdio calls.
Safe to implement once these tests and the sealed verification plan exist.

## Recommendation

Option 1 leaves conflicting owners. Option 2 centralizes identity without changing
storage/cloud ownership. Option 3 would repeat completed prep and expand scope.
