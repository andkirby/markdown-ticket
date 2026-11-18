# MDT-287 implementation plan

Baseline: `5e0619b75470f508f29a0caec489ca605ab338a8`. Mode: Execute, explicitly authorized in the shared checkout. Root thread `thr_xxy5ta2w6v` serializes commits and final shared validation. Production/existing-test writes remain frozen until its `BASELINE READY` message. This plan records the contract before production edits; final observations belong in result.md.

## Preflight and ownership

- `MarkdownContent/useMarkdownProcessor.ts` owns markdown-it, sanitation, config/index subscriptions and supplies the existing project-code index projection. `useHtmlParser.ts` classifies sanitized anchors and preserves rich children. Neither owner changes.
- `markdownPreprocessor.ts` currently interleaves recognition, protection, relative path math, ticket-area rules and index fallback across ordered passes. `linkProcessor.ts` owns the existing `ParsedLink`/`LinkType` interface; `linkNormalization.ts` exposes the existing normalization/context interface. Consumers include MarkdownContent and relationship/context badges.
- `routes.ts` remains the destination builder authority. `ticketKeyPatterns.ts`/domain-contracts remain ticket grammar authorities (including the narrow historical letter-prefix exception).
- `documentExistenceCache.ts` remains the index authority; `has` alone cannot prove missing outside `coversPrefix`. `SmartLink/documentDelivery.ts` remains reader context and source-project validation authority; existing ReferenceLink/TicketReferenceLink own DOM and interactions. No new store, discovery, parser or fetch path.
- Current order: explicit Markdown links → fenced blocks → inline spans → list indentation → protect ticket filenames → prose tickets → prose documents → restore resolved ticket filenames → restore blocks, inline spans, then links. Preserve this order, including its existing limitations.
- Read frontend conventions, route architecture, PRE_IMPLEMENT patterns, MDT-150/155/237/265 evidence and current code/tests. Historical ticket architecture is history, not rewritten. Root approved a narrow current owner at `docs/architecture/markdown-link-resolution.md`; root handles any shared route index update.

## Design

Separate syntax protection/recognition from pure resolution. A small shared `linkTargetPolicy` owns anchor splitting, ticket-reference/external recognition and index fallback/status decisions; the existing classifier and normalizer consume it without moving their public models. A document resolver owns source-relative ticket/repository routing and delegates all URL construction to routes.ts. Preprocessor becomes an explicit staged composition over protection and prose-reference adapters. No parser replacement or dependencies.

Keep the two established path contracts explicit: preprocessing accepts source-relative `..` document references; optional legacy LinkNormalizer rejects traversal and checks configured document paths, and only rewrites `.md` while `.html` remains passthrough there. Do not silently merge these intentionally different adapters. Existing tests pin bare cross-project-key precedence as current-project ticket classification.

SmartLink derives normalized data during render. Its existing configuration/index subscriptions remain responsible for asynchronous arrivals. A reader-delivery hook consumes the existing delivery context, route view policy and resolved target; it owns no state/cache or history. Preserve selectors, icons, class names, accessible names, anchors, project isolation and modified-click behavior.

## Mutation intent

Modify production (only after release):

- `frontend/src/utils/markdownPreprocessor.ts`
- `frontend/src/utils/linkProcessor.ts`
- `frontend/src/utils/linkNormalization.ts`
- `frontend/src/components/SmartLink/index.tsx`

Create production:

- `frontend/src/utils/linkTargetPolicy.ts`
- `frontend/src/utils/documentReferenceResolver.ts`
- `frontend/src/utils/markdownProtection.ts`
- `frontend/src/utils/markdownReferences.ts`
- `frontend/src/components/SmartLink/useSmartLinkDelivery.ts`

Create tests:

- `frontend/src/utils/markdownPreprocessor.mdt287.test.ts`
- `frontend/src/utils/linkTargetPolicy.test.ts`
- `frontend/src/components/SmartLink/resolution.test.tsx`

Documentation/artifact allowlist: this `plan.md`, `result.md`, `docs/CRs/MDT-287-markdown-link-resolution-ownership.md` checklist only, and approved `docs/architecture/markdown-link-resolution.md`. Large transient logs/metrics: `/tmp/mdt-287-evidence/`, distilled here. No deletions. No edits to existing assertions, DocumentsView/TicketViewer, Settings, root config/package, unrelated dirty docs. No commits, staging, restarts, installs, deployment or push.

## Preservation and acceptance

| ID | Contract and owner | Evidence |
| --- | --- | --- |
| AC-1 | This preflight, paths/order/owners and shared source-unchanged baseline | Root release plus focused baseline below |
| AC-2 | Protection and canonical resolution across inline/explicit/prose; existing syntax preserved | Existing preprocessor suites + new characterization matrix |
| AC-3 | Ticket roots/subdocs, configured paths, Markdown/HTML, encoding/anchors, cross-project | MDT-150/155/237/265 tests + common policy tests |
| AC-4 | Existing/missing/unknown index, config/index arrival, feature flags | Existing cache/SmartLink tests + new arrival/rerender tests |
| AC-5 | DOM/accessibility and reader source identity | Existing SmartLink tests + new delivery characterization + root browser journeys |
| AC-6 | Existing assertions unmodified; owner tests/browser before and after | Exact focused commands; root combined baseline/final |
| AC-7 | Combined review/metrics, no new RED, lint/types/build/graph and current docs | Per-artifact metrics, focused lint/type inclusion, root shared gates and owner comparison |

## Executed baseline and verification

Focused baseline command:

```sh
bun test --isolate frontend/src/utils/markdownPreprocessor*.test.ts frontend/src/utils/linkProcessor*.test.ts frontend/src/utils/linkNormalization*.test.ts frontend/src/utils/linkBuilder*.test.ts frontend/src/utils/linkValidator*.test.ts frontend/src/components/SmartLink/index.test.tsx frontend/src/utils/documentExistenceCache.test.ts
```

Executed before any production/test edit: **207 pass, 0 fail, 397 assertions, 13 files**, exit 0. Existing config fetch ECONNREFUSED warnings occur without a live server. Root reports full frontend **1,477 pass**; browser baseline is still running at plan creation. Add new characterization tests and execute them unchanged against baseline before implementation.

Metrics command: `ts-metrics --json --all` over the four planned existing production files, exit 2 (existing RED):

| File | MI | CC | CoC | Zone |
| --- | ---: | ---: | ---: | --- |
| markdownPreprocessor.ts | 7.22 | 80 | 137 | RED |
| linkProcessor.ts | 28.58 | 22 | 31 | YLW |
| linkNormalization.ts | 21.64 | 22 | 33 | YLW |
| SmartLink/index.tsx | 21.16 | 63 | 77 | RED |

Candidate: repeat focused command including new policy/component files and MarkdownContent owner tests. Run `bunx eslint <exact changed/new TS paths> --config eslint.config.ts --max-warnings 0`; verify changed/new files are included by frontend TypeScript plus a temporary test-inclusive config, without editing root config. Compare per-file `ts-metrics --json --all` and `ts-metrics --json --red frontend/src`; test metrics use tsg with a temporary frontend config including the named tests because normal config excludes them. Root owns final full suite, browser, frontend build/types, dependency scan/fixtures and combined inventory. Known global Knip validETag/CRFileContent findings are unrelated.

Documentation impact: UPDATE_REQUIRED. New owner documents actual internal policy/stage boundaries and retained adapter differences. Manually verify every claim against final patch and tests; lint ticket docs/current owner and check local links. Performance improvement is not claimed: preserve synchronous passes and existing index acquisition; normalized derivation removes a timer/state update but is not a benchmark result.

Stop for an uncharacterized observable contract choice, new cross-owner state/cache, mutation outside this allowlist or regression. Record existing unrelated failures without expanding scope.
