---
code: MDT-270
creationId: b683c9e8-0982-415d-834e-8ed487499b8c
status: Proposed
dateCreated: 2026-11-03T20:58:42.554Z
type: Feature Enhancement
priority: Medium
relatedTickets: MDT-269
phaseEpic: MDT-251
---

# Establish release identity and GitHub publication

## 1. Description

### Requirements Scope
- `full` — outcome requirements; implementation design follows in architecture.
- Parent epic: [MDT-251 — Make MDT available as an app](./MDT-251-mdt-app.md).
- Source research: [MDT-269](./MDT-269-research-self-update-and-notifications.md), [findings](./MDT-269/research.md).
- Gap register: [gap-analysis.md](./MDT-269/gap-analysis.md).
- Planning status: Proposed; this ticket does not establish delivered behavior.

### Problem
- Operators cannot identify the running MDT release reliably or compare it with a published release.
- Package versions disagree with repository tags, and the researched release feed has no published Releases.

### Affected Areas
- `frontend/`, `server/`, `cli/`, `mcp-server/`, build/release tooling and deployment documentation.

### Gap Analysis

| Gap | Current state | Required outcome |
|---|---|---|
| G1 | Root package version is `0.0.0`; server/CLI/MCP versions are `1.0.0`; status has no build identity | Installed, built and running identity are explicit and independently observable |
| G2 | Published Releases list was empty and latest returned 404 on 2026-11-03; release procedure pushes tags | Published stable Releases identify exact source and expose notes |

## 2. Desired Outcome

### Success Conditions
- Each local consumer reports its own running build identity and recognizes whether it is a release, development or unknown/custom build.
- A stable publication binds release version, tag and exact commit; discovery can consume it without inferring versions from package placeholders.

### Constraints and Scope
- Cover source and existing Docker builds without requiring Git at runtime.
- Preserve MCP protocol output and existing health-check behavior.
- Include CLI build coverage explicitly; current root build does not build the CLI.
- Exclude update execution, notifications, preview channels, npm publishing and image-registry publishing.

## 3. Open Questions

| Decision | Required resolution |
|---|---|
| Build identity contract and transport | Define shared fields, backward compatibility and protected diagnostics during architecture |
| Consumer compatibility | Decide whether consumers share one release cadence; always report each process's actual identity |
| Release trust | Define trusted tag/commit validation and publication ownership; do not assume signatures currently exist |

## 4. Acceptance Criteria

- [ ] AC-1: A clean build from a known release tag reports its normalized release version, exact commit SHA, build identifier and release source kind; repeated reads do not recompute identity from the working tree.
- [ ] AC-2: Source and Docker builds from the same commit report that same commit; a production container with no Git executable or metadata still starts and reports embedded identity.
- [ ] AC-3: Ahead-of-tag, dirty and missing-Git/manifest inputs are distinguishable as development/custom/unknown; none claims an exact trusted release solely from a placeholder package version.
- [ ] AC-4: Frontend, backend, CLI and MCP diagnostics identify their own built/running artifact; replacing source files after startup does not make an old running process claim the new identity.
- [ ] AC-5: Owner diagnostics can obtain identity; unauthorized and scoped readers cannot obtain protected operational diagnostics. Public health probes retain their existing success contract and receive no paths, secrets or update controls.
- [ ] AC-6: CLI/MCP identity reporting works without network access; MCP stdio emits no human version/update banner on stdout.
- [ ] AC-7: Release tooling prepares a stable GitHub Release bound to an existing verified version tag and exact commit, including release notes; replaying publication for the same version does not create another release.
- [ ] AC-8: A missing tag, mismatched source identity or failed publication produces an explicit failure; the release process does not report successful publication merely because a tag was pushed.
- [ ] AC-9: An authorized test publication can be read through the Releases API and resolves to the intended tag/commit. Use a controlled fixture/test repository or a real authorized release; do not publish a synthetic production MDT release for testing.
- [ ] AC-10: Build/release guidance states how every supported local consumer is built, identified and published, and explains unknown/development builds and any compatibility limits.

## 5. Verification

- Automated build/diagnostics tests cover tagged, ahead, dirty, absent-metadata and Docker-without-Git cases; protocol tests protect stdio.
- Use authenticated/unauthenticated access tests and release-API fixtures for success, mismatch, failure and idempotent replay.
- Record the authorized publication read-back and artifact identity evidence separately from fixture-only checks.
- Owner documentation is reconciled only after implementation and its evidence exist.
