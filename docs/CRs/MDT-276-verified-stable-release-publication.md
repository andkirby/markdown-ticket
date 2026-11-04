---
code: MDT-276
creationId: c253ee82-5b0a-4102-a192-7ed309233884
status: Implemented
dateCreated: 2026-11-03T23:03:53.569Z
type: Feature Enhancement
priority: Medium
phaseEpic: MDT-251
relatedTickets: MDT-269,MDT-270
implementationDate: 2026-11-04
implementationNotes: Verified maintainer command; 30 tests and actual private GitHub publication/readback/replay/conflict passed. Production release not published.
---

# Publish verified stable GitHub Releases

## 1. Description

### Requirements Scope
- `full` — release-publication outcomes; implementation follows in architecture.
- Parent epic: [MDT-251 — Make MDT available as an app](./MDT-251-mdt-app.md).
- Source research: [MDT-269](./MDT-269-research-self-update-and-notifications.md), [findings](./MDT-269/research.md).
- Gap register: [gap-analysis.md](./MDT-269/gap-analysis.md).
- Split from MDT-270 at the user's request: publication ownership moves here; MDT-270 retains native local build identity.
- Implementation is complete. Architecture precedes code; publication remains explicit maintainer tooling. Automated acceptance uses controlled provider fixtures and never publishes a production release.

### Problem
- The researched Releases API returned an empty list and latest returned 404 even though version tags existed.
- A tag push alone does not provide the stable release feed required by update discovery.

### Affected Areas
- Release tooling, release procedure, release notes and documentation.

### Gap Analysis

| Gap | Current state | Required outcome |
|---|---|---|
| G2 | Release procedure pushes annotated tags but has no GitHub Release publication step; API observation dated 2026-11-03 | Publish stable notes against a verified exact tag/commit with repeatable, inspectable results |

## 2. Desired Outcome

### Success Conditions
- An authorized maintainer can prepare and publish a stable GitHub Release for a selected existing version tag and verify its source identity and read-back.
- Repeated attempts do not create duplicate releases or silently replace a different published target.

### Constraints and Scope
- Publication is independent of the runtime build-identity implementation in MDT-270; both may be developed independently.
- MDT-271 depends on both local identity and this published feed.
- Stable releases only. Docker/Compose, registries, npm/binary distribution, local installation replacement and notification UI are out of scope.
- No synthetic release is published to the production MDT repository merely to satisfy tests.
- Existing tags/releases are not force-moved or silently overwritten.

## 3. Resolved Decisions

| Decision | Required resolution |
|---|---|
| Publisher interface | Bun maintainer command over existing Git and GitHub CLI, with a policy owner and explicit ports |
| Trust/source validation | Match selected repository to local origin, validate an existing stable tag and explicit full commit, then verify remote resolved tag before creation and after persisted read-back; no signature claim |
| Publication failure/replay | Existing exact tag plus identical stable metadata/notes is verified replay; mismatches conflict; uncertain create is reconciled by read-back without a blind create retry |

## 4. Acceptance Criteria

- [x] AC-1: Given an existing verified stable version tag and release notes, publication binds the GitHub Release to that exact tag/commit and exposes the intended notes; branch movement cannot change the selected target.
- [x] AC-2: Missing/non-version/prerelease tags, wrong repository/source identity, failed source verification and provider errors produce an explicit failure without claiming successful publication or moving a tag.
- [x] AC-3: Replaying the same publication, including retry after a lost response, resolves to the same release without creating duplicates; success requires verifying the persisted release.
- [x] AC-4: An existing release bound to a different tag/commit or conflicting expected inputs produces a reviewable conflict; tooling does not silently overwrite it.
- [x] AC-5: Read-back through the Releases API proves the intended stable tag, resolved commit and notes. Evidence distinguishes controlled provider fixtures from an actual authorized publication in a test repository or real approved release.
- [x] AC-6: Automated validation covers success, source mismatch, failed/lost responses, replay and existing-release conflict without publishing to production; credentials are not printed or stored in ticket artifacts.
- [x] AC-7: Release guidance documents preparation, explicit publication, validation, failure recovery and replay; it distinguishes tag-push success from release-publication success and identifies the owning repository/maintainer permissions.

## 5. Verification

- Use controlled release-provider fixtures for the functional/error/replay matrix.
- Resolve actual tag objects to their commits for annotated/lightweight tag cases and reject moving/different source inputs.
- Record any authorized real publication read-back separately; fixture-only evidence must not be reported as a live production release.
- Preserve existing release notes and publishing workflow unless the scoped change requires updating them.

## 6. Implementation progress

- Architecture and canonical requirements/BDD/ownership were recorded before implementation. The frozen test baseline fails because the publication behavior is absent; the initial implementation passes 27 policy, real-Git and subprocess-provider tests.
- Verification continuation: the first sealed milestone recorded the missing-behavior RED and 27-test GREEN, then root TypeScript exposed an existing native-probe stream type incompatibility in this checkout. Prerequisite commit dd55ac01 narrows that probe to the read/cancel methods it uses. Publication source/tests stay unchanged and are preserved in the continuation baseline.
- The new maintainer command defaults to a local-only receipt. Explicit publication uses fixed-host GitHub CLI calls, existing exact tag validation, one create attempt, read-back reconciliation and credential-free output. No app runtime publisher was added.
- Canonical operator instructions: [Release publication guide](../RELEASE_PUBLISHING.md). Automated provider evidence is controlled; actual test-repository publication/read-back is recorded below; final semantic review gates the commit.

- Independent prelive review tightened the documented GitHub implicit tag-recreation race and added notes-file boundary regressions. A separately frozen refinement demonstrates FIFO blocking and malformed UTF-8 before fixing regular-file, fixed-cap, fatal-decoding reads; prior 27 assertions remain intact. Live acceptance and final review follow these repairs.


### Accepted implementation and live evidence

- `bun test scripts/releases/publication.test.ts`: 30 passed; root tooling TypeScript, focused ESLint, module ownership and unused-file checks passed. Original behavioral RED and the separate notes-boundary RED are retained without weakening earlier assertions.
- Actual GitHub acceptance used the minimal private [test repository](https://github.com/andkirby/mdt-release-acceptance-20261104-54a6637d), not the production MDT repository. The [fixture release](https://github.com/andkirby/mdt-release-acceptance-20261104-54a6637d/releases/tag/v0.0.1) has ID `433785799`; annotated `v0.0.1` resolves to `441727e625bc0602e4f1242331a2750645f04119`. Persisted body SHA-256: `072a6af8eae96ca1fd1f1e034568fdac4026656d428178293c1b3ed199ffd5d8`.
- The actual command reported published only after read-back, identical replay returned the same release ID, and changed notes returned release-conflict without overwrite. Independent API reads confirmed tag, resolved commit, stability and exact body. Controlled response-loss tests remain separately identified.
- Raw receipts, source fingerprints and fixture source bundle are retained under Git metadata `mdt/evidence/MDT-276/` (locate through `git rev-parse --absolute-git-dir`). No credentials are stored. The test repository remains private and inert: GitHub rejected archival with REST 422/502 and GraphQL server errors, including the bounded final retry. Cleanup receipt explicitly records archived:false; archival is not claimed completed.
- GitHub can implicitly recreate a concurrently deleted tag during release creation. The command issues no explicit tag-write commands and verifies exact source before/after; immutable-tag policy remains required. This is not an atomic reference-lock guarantee or a publisher-signature claim.
- Delivery supplies maintainer publication capability. The production stable feed is populated only by a separately chosen real release. Application discovery/notifications remain MDT-271/MDT-272; Docker and automatic installation are excluded.

- All six final verification families pass, including authenticated read-back of the actual private fixture and source/notes fingerprint checks. The official MDT latest endpoint was independently checked and remains 404; this capability does not claim production-feed population. Final independent review precedes commit.

- Independent read-only final review passed all seven acceptance criteria and eight canonical requirements/constraints with no remaining findings. Build is not claimed: this maintainer-only change passed the tooling TypeScript/lint/module gates and actual command acceptance; no full monorepo build or production deployment was required.
