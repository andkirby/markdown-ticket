# Markdown and link resolution

Status: authoritative for frontend link preprocessing, target policy and rendering ownership (MDT-287). Route builders, document discovery and reader state retain their existing owners.

## Owners and flow

| Owner | Responsibility |
| --- | --- |
| [useMarkdownProcessor](../../frontend/src/components/MarkdownContent/useMarkdownProcessor.ts) | Subscribe to existing link configuration/document index; preprocess, render with markdown-it, process diagrams/highlighting and sanitize |
| [markdownPreprocessor](../../frontend/src/utils/markdownPreprocessor.ts) | Compose protection, resolution, prose conversion and restoration in their established order |
| [markdownProtection](../../frontend/src/utils/markdownProtection.ts) | Capture explicit links, fenced blocks, inline spans and ticket filenames in request-local placeholders; capture eligible document references without path resolution |
| [markdownReferences](../../frontend/src/utils/markdownReferences.ts) | Recognize syntax, resolve captured references, emit prose links and restore ticket-filename links |
| [documentReferenceResolver](../../frontend/src/utils/documentReferenceResolver.ts) | Resolve ticket-relative and repository-relative document targets through existing route builders |
| [linkTargetPolicy](../../frontend/src/utils/linkTargetPolicy.ts) | Pure ticket/external facts, the web-scheme allowlist, anchor splitting/decoding, syntax-specific index fallback and coverage-bounded existence status |
| [linkProcessor](../../frontend/src/utils/linkProcessor.ts), [linkNormalization](../../frontend/src/utils/linkNormalization.ts) | Retain ParsedLink/LinkType and normalization/context interfaces; consume shared target facts and preserve their adapter contracts |
| [useHtmlParser](../../frontend/src/components/MarkdownContent/useHtmlParser.ts) | Classify sanitized anchors, preserve rich children and prevent nested SmartLink rendering |
| [SmartLink](../../frontend/src/components/SmartLink/index.tsx) | Derive optional normalization from current props, consume existing configuration/index subscriptions and render existing link components |
| [useSmartLinkDelivery](../../frontend/src/components/SmartLink/useSmartLinkDelivery.ts) | Derive reader actions and carried view context from resolved links; own no history, resource or selection state |

The preprocessor captures explicit Markdown links, then fenced code, then inline spans. A separate resolution pass updates captured document links while placeholders remain protected. List indentation and ticket-filename protection precede prose ticket/document conversion. Ticket filenames resolve before final restoration: fenced blocks, ordinary inline spans, then links. This order prevents generated link labels from being processed again. Placeholder storage belongs to one preprocessing call, never a global parser or target store.

Code fences and ordinary inline spans retain the existing protection rules. A whole qualifying inline Markdown/HTML path becomes a link with its code label preserved. A URL inside an ordinary inline span retains escaped code surrounding an anchor. Explicit links preserve their authored labels and do not receive index-based retargeting.

## Target and index contracts

[routes.ts](../../frontend/src/routes.ts) owns generated destinations. [ticketKeyPatterns](../../frontend/src/utils/ticketKeyPatterns.ts) and domain-contracts own ticket grammar. Ticket source paths are relative to the configured tickets area; repository source paths are relative to the project root. Ticket roots, slugged Markdown ticket files and Markdown/HTML subdocuments keep ticket identity from either context. Relative repository targets retain source-directory resolution, encoding and anchors.

Index fallback remains syntax-specific: inline document paths prefer a provably existing project-root file, then a unique basename for bare filenames. Prose document references retain their existing root/unique-basename eligibility. Protected prose ticket filenames retain authored encoding in source-relative fallback and may become one repository link when the existing oracle knows the path outside the tickets area. Explicit relative hrefs retain source-relative resolution.

[documentExistenceCache](../../frontend/src/utils/documentExistenceCache.ts) remains the only index projection over DocumentTreeReader. Policy receives existing lookup functions or the index interface; it never fetches, subscribes or caches. A target is known missing only when the loaded index covers its directory and lacks its exact path. Unloaded, failed, unconfigured and uncovered prefixes remain unknown and render normally. Configuration and index arrivals rerender through their existing subscriptions.

Legacy LinkNormalizer is an explicit compatibility adapter: it rejects traversal, checks configured document paths and rewrites `.md` targets; other allowed paths, including HTML, pass through. This differs from preprocessing, where source-relative `..` and HTML references are supported. Bare foreign-project ticket keys retain the existing generic-ticket precedence; absolute foreign-project ticket URLs retain cross-project classification. Changing these behaviors requires separate scope.

## Rendering and reader delivery

Optional normalized data is derived during the current render, with no timer or copied normalized-link state. Removing normalization context removes that derived result immediately. Ticket/cross-project destinations keep their already-built hrefs. Link flags, broken spans, selectors, classes, icons and accessible names remain owned by SmartLink and its existing ReferenceLink/TicketReferenceLink components.

[documentDelivery](../../frontend/src/components/SmartLink/documentDelivery.ts) retains context, route parsing and source-project validation. The delivery adapter delegates to those functions and [carryViewParam](../../frontend/src/components/routes/viewModeDerivation.ts); it introduces no reader history, project lookup or resource store. Main/reference actions, modified ticket activation and outside-reader navigation retain the existing component contracts. Reader lifetimes remain described in the [route architecture](frontend-routes-architecture.md).

## Preservation evidence and retained limits

[MDT-287 result](../CRs/MDT-287/result.md) records commands, before/after metrics, characterization and shared validation. Existing MDT-150/155/237/265 assertions remain unchanged. New tests cover syntax agreement and deliberate adapter differences, encoding, asynchronous owner arrivals, context removal and reader delivery.

Recognition remains regex-based and order-sensitive. For example, the characterized prose `../MDT-155/preview.html` path retains its existing partial-link limitation while explicit and inline-code forms resolve fully. Explicit-link capture precedes fence protection, as before; this refactor does not claim a new Markdown grammar or repair pre-existing syntax limitations.
