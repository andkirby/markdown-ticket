---
code: MDT-276
creationId: c253ee82-5b0a-4102-a192-7ed309233884
status: In Progress
dateCreated: 2026-11-03T23:03:53.569Z
type: Feature Enhancement
priority: Medium
phaseEpic: MDT-251
relatedTickets: MDT-269,MDT-270
---

# Publish verified stable GitHub Releases

## 1. Description

### Requirements Scope
- `full` — release-publication outcomes; implementation follows in architecture.
- Parent epic: [MDT-251 — Make MDT available as an app](./MDT-251-mdt-app.md).
- Source research: [MDT-269](./MDT-269-research-self-update-and-notifications.md), [findings](./MDT-269/research.md).
- Gap register: [gap-analysis.md](./MDT-269/gap-analysis.md).
- Split from MDT-270 at the user's request: publication ownership moves here; MDT-270 retains native local build identity.
- Implementation is In Progress. Architecture precedes code; publication remains explicit maintainer tooling. Automated acceptance uses controlled provider fixtures and never publishes a production release.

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

## 3. Open Questions

| Decision | Required resolution |
|---|---|
| Publisher interface | Bun maintainer command over existing Git and GitHub CLI, with a policy owner and explicit ports |
| Trust/source validation | Match selected repository to local origin, validate an existing stable tag and explicit full commit, then verify remote resolved tag before creation and after persisted read-back; no signature claim |
| Publication failure/replay | Existing exact tag plus identical stable metadata/notes is verified replay; mismatches conflict; uncertain create is reconciled by read-back without a blind create retry |

## 4. Acceptance Criteria

- [ ] AC-1: Given an existing verified stable version tag and release notes, publication binds the GitHub Release to that exact tag/commit and exposes the intended notes; branch movement cannot change the selected target.
- [ ] AC-2: Missing/non-version/prerelease tags, wrong repository/source identity, failed source verification and provider errors produce an explicit failure without claiming successful publication or moving a tag.
- [ ] AC-3: Replaying the same publication, including retry after a lost response, resolves to the same release without creating duplicates; success requires verifying the persisted release.
- [ ] AC-4: An existing release bound to a different tag/commit or conflicting expected inputs produces a reviewable conflict; tooling does not silently overwrite it.
- [ ] AC-5: Read-back through the Releases API proves the intended stable tag, resolved commit and notes. Evidence distinguishes controlled provider fixtures from an actual authorized publication in a test repository or real approved release.
- [ ] AC-6: Automated validation covers success, source mismatch, failed/lost responses, replay and existing-release conflict without publishing to production; credentials are not printed or stored in ticket artifacts.
- [ ] AC-7: Release guidance documents preparation, explicit publication, validation, failure recovery and replay; it distinguishes tag-push success from release-publication success and identifies the owning repository/maintainer permissions.

## 5. Verification

- Use controlled release-provider fixtures for the functional/error/replay matrix.
- Resolve actual tag objects to their commits for annotated/lightweight tag cases and reject moving/different source inputs.
- Record any authorized real publication read-back separately; fixture-only evidence must not be reported as a live production release.
- Preserve existing release notes and publishing workflow unless the scoped change requires updating them.