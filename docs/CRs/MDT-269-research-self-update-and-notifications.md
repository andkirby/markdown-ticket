---
code: MDT-269
creationId: 87bf8665-ead1-49dd-affb-23483b76bfdd
status: Proposed
dateCreated: 2026-11-03T20:37:22.707Z
type: Research
priority: Medium
relatedTickets: MDT-089,MDT-183,MDT-168,MDT-248,MDT-270,MDT-271,MDT-272,MDT-273,MDT-274,MDT-276
phaseEpic: MDT-251
---

# Research self-update and notification integration

## 1. Description

### Requirements Scope
- `none` — research and recommendations; implementation requires follow-up work.

### Research Objective
- Determine how MDT can discover releases, notify users, and safely update supported installation types.
- Evaluate reuse of existing toasts, SSE, configuration, authentication, CLI, and release tooling.

### Research Context
- Parent epic: [MDT-251 — Make MDT available as an app](./MDT-251-mdt-app.md).
- User requested autonomous investigation on 2026-11-03.
- Initial search found existing Sonner feedback and SSE architecture, but no dedicated self-update research ticket.
- User scope decision: self-update targets native local MDT installations; Docker/Compose deployment and updating are out of scope. Earlier Docker observations remain background evidence, not delivery requirements.

### Scope
- In scope: native local installation inventory; release/version authority; update discovery; persistent in-app notification behavior; local update execution, safety and recovery; staged delivery recommendation.
- Out of scope: Docker/Compose build/update integration or validation, implementing an updater during research, restarting services, publishing releases, deploying infrastructure, or changing ticket storage.

## 2. Research Questions

| ID | Research Question | Success Criteria | Priority |
|----|-------------------|------------------|----------|
| RQ1 | What existing components and installation types can be reused? | Identify source owners and current gaps with file evidence. | High |
| RQ2 | How should releases and installed versions be discovered? | Compare official release sources, version identity, caching, channels and failure behavior. | High |
| RQ3 | How should update notifications integrate with MDT? | Recommend persistence, audience, dismissal, transport and notification surfaces. | High |
| RQ4 | Which native local self-update mechanisms are feasible and safe? | Compare local checkout and CLI/MCP ownership, artifact verification, restart and rollback boundaries; exclude Docker. | High |
| RQ5 | What is the smallest useful delivery sequence? | Provide alternatives, recommendation, acceptance gates and unresolved decisions. | High |

## 3. Validation Approach

### Research Method
- Inspect repository owner documents, runtime entrypoints, release scripts and current notification consumers.
- Review official provider and browser documentation using primary sources.
- Record observed facts separately from design proposals in `research.md`.

### Data Sources
- README, Docker guides, event-system and backend architecture owners; frontend notification and SSE modules; package and release tooling.
- GitHub Releases API, Docker Compose documentation, browser notification and service-worker documentation.

### Success Metrics
- Each research question has cited findings and a concrete recommendation.
- Runtime experiments and implementation readiness are explicitly distinguished from static analysis.

## 4. Acceptance Criteria

### Research Completion
- [x] RQ1 answered with current repository evidence in research.md.
- [x] RQ2 answered with live publication checks, release discovery and build identity recommendations.
- [x] RQ3 answered with notification state, audience, persistence and SSE integration proposals.
- [x] RQ4 answered with an installation-specific feasibility and recovery matrix.
- [x] RQ5 answered with staged follow-up work and verification gates.

### Decision Outcomes
- Feasible: propose bounded feature and architecture follow-ups.
- Unsafe across installation types: retain release notification and delegate installation to the owner or supervisor.
- Inconclusive: identify focused proof-of-concept work before enabling application replacement.

### Artifacts Produced
- Research findings and source references: [research.md](./MDT-269/research.md).
- Delivery gaps, acceptance mapping and dependency sequence: [gap-analysis.md](./MDT-269/gap-analysis.md).
- Prior source-deployment investigation: [update-and-version-verification.md](../../research/update-and-version-verification.md).
- Research complete on 2026-11-03; implementation and architecture proposals remain unapproved. Ticket status remains Proposed pending review.

## 5. Dependencies & Next Steps

### Prerequisites
- Repository source and public official documentation are available.

### Blocked By
- No blocker for static research; production rollout needs explicit installation and supervisor support.

### Next Steps After Research
- Record recommendations and remaining uncertainty; keep proposed implementation separate from current architecture.
- Follow-up tickets created at the user's request: MDT-270 (native local build identity), MDT-276 (stable release publication), MDT-271 (discovery), MDT-272 (notifications), MDT-273 (managed-update POC), MDT-274 (owner-controlled execution).
- Identity and publication were split at the user's request. MDT-271 depends on both; MDT-273 uses controlled local source fixtures and now also depends on the discovered shutdown prerequisite MDT-277.
- Delivery update: MDT-270, MDT-273 and MDT-277 are integrated in main. MDT-276 delivers verified publication tooling and actual private test-repository acceptance; discovery, notices and production execution remain Proposed. The official latest release endpoint still returns 404 until a real MDT release is deliberately published. Production execution requires reviewed positive evidence for the exact adapter and its own acceptance gates, not only a completed research status.
