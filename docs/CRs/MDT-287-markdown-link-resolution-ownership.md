---
code: MDT-287
creationId: ff094478-de5f-4972-8c61-ea5ab8dc2055
status: Implemented
dateCreated: 2026-11-16T21:29:39.862Z
type: Technical Debt
priority: Medium
component: frontend
dependsOn: MDT-282
relatedTickets: MDT-150,MDT-155,MDT-237,MDT-248
implementationDate: 2026-11-18
implementationNotes: Implemented canonical link policy, explicit protection/resolution stages and derived delivery. Result: docs/CRs/MDT-287/result.md. Integrated frontend 1586/0; browser 117 passed plus the same two MDT-248 drag failures; no new RED or dependency violations.
---

# Consolidate Markdown and link resolution

## 1. Description

### Requirements Scope

- preservation — consolidate Markdown/link decisions across the complete rendering flow without changing link syntax, destinations or visible behavior.

### Problem

- `frontend/src/utils/markdownPreprocessor.ts` coordinates placeholder protection, ticket/document recognition, path resolution and generated links through order-sensitive passes.
- `frontend/src/utils/linkProcessor.ts`, `linkNormalization.ts` and `components/SmartLink/index.tsx` apply related classification/normalization and rendering decisions; SmartLink also maintains effect-derived normalized state.
- A path-rule change requires reasoning across inline code, explicit Markdown links, prose references, file-index coverage and reader delivery.

### Scope

- One coherent delivery covering canonical target/path policy, explicit protection/resolution stages, derived SmartLink rendering and shared regression evidence.
- Reuse existing link models, route builders, document index and delivery context; preserve configured tickets paths, anchors, coverage-bounded missing/unknown distinctions and feature flags.
- Excluded: replacing the Markdown engine, new link syntax, visual redesign, discovery/cache rewrites, reader history changes or a global parser/state framework.

## 2. Decision

### Chosen Approach

- Establish one reusable resolution policy behind the existing preprocessing and rendering boundaries; select exact interfaces after characterizing live behavior.
- Keep syntax recognition/protection distinct from target resolution and UI delivery. Treat helper extractions as tasks within this ticket.
- Use one shared baseline/final result with focused checks between commits.

## 3. Alternatives Considered

| Approach | Difference | Decision |
| --- | --- | --- |
| Consolidate the full link-resolution flow | Shared policy and explicit stages with preserved adapters | ACCEPTED as the investigation/delivery direction |
| Split each helper into a ticket | Repeats verification while retaining cross-stage coupling | Rejected |
| Replace the parser or add a universal link framework | Enlarges compatibility and migration scope | Rejected without a demonstrated need |

## 4. Artifact Specifications

| Artifact | Expected outcome |
| --- | --- |
| `frontend/src/utils/markdownPreprocessor.ts` | Explicit, tested protection and resolution stages |
| `frontend/src/utils/linkProcessor.ts`, `linkNormalization.ts` | One canonical policy/model instead of parallel target rules |
| `frontend/src/components/SmartLink/index.tsx` | Rendering and delivery consume resolved data; asynchronous config/index updates retain their current owners |
| Colocated tests and current link owner docs | Preservation matrix for every supported link form and target context |

- Record exact code/documentation mutation paths in the implementation plan before production changes.
- Keep plan/result with this ticket; no separate tickets or evidence trees per extraction.

## 5. Acceptance Criteria

- [x] AC-1: Record callers, authoritative link/path/index policies, stage order, exact mutation paths and a shared executed baseline before production edits.
- [x] AC-2: Inline code, explicit links and prose references reuse canonical target rules while code blocks, ordinary inline code and protected link syntax remain intact.
- [x] AC-3: Ticket roots/subdocuments, repository Markdown/HTML, cross-project targets, configured tickets paths, spaces/encoding and anchors retain their characterized destinations.
- [x] AC-4: File-index coverage distinguishes existing, known-missing and unknown targets; loading/configuration updates and disabled auto-linking retain their behavior.
- [x] AC-5: Rendering/delivery and reader-context actions preserve DOM/selectors, accessibility and source-project identity; no duplicate cache, target store or new parser framework.
- [x] AC-6: Existing link/preprocessor/component tests and relevant browser journeys pass before/after; no existing assertion is weakened or skipped.
- [x] AC-7: Review all changed/new files together, report combined metrics/retained debt, keep new production files outside RED, pass relevant types/lint/build/dependency checks and reconcile current owner documents.

## 6. Verification

- Select current `markdownPreprocessor*.test.ts`, `linkProcessor*.test.ts`, `linkNormalization*.test.ts` and SmartLink tests during preflight; include MDT-150/155/237/265 preservation cases.
- Run the frontend suite and relevant document-link/reader browser journeys before/after the delivery.
- Compare changed/new file metrics and the red inventory; run frontend dependency scan/fixtures, types, lint and affected builds.
- If characterization exposes a defect, distinguish it from structural preservation; record existing failures and unverified lanes explicitly.

## 7. Deployment

- Frontend refactor only; no deployment or live server restart.

Implementation evidence: [plan](MDT-287/plan.md), [result](MDT-287/result.md), [current link architecture](../architecture/markdown-link-resolution.md). Technical checklist verified by the final integrated result; inherited failures and user acceptance are explicitly bounded there.
