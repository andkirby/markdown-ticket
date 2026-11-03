---
code: MDT-270
creationId: b683c9e8-0982-415d-834e-8ed487499b8c
status: In Progress
dateCreated: 2026-11-03T20:58:42.554Z
type: Feature Enhancement
priority: Medium
relatedTickets: MDT-269,MDT-276
phaseEpic: MDT-251
---

# Expose native local build identity

## 1. Description

### Requirements Scope
- `full` — outcome requirements; implementation design follows in architecture.
- Parent epic: [MDT-251 — Make MDT available as an app](./MDT-251-mdt-app.md).
- Source research: [MDT-269](./MDT-269-research-self-update-and-notifications.md), [findings](./MDT-269/research.md).
- Gap register: [gap-analysis.md](./MDT-269/gap-analysis.md).
- Release publication was split into [MDT-276](./MDT-276-verified-stable-release-publication.md); it is not a prerequisite for this ticket.
- Implementation status: In Progress under the user-authorized autonomous delivery. [Architecture](./MDT-270/architecture.md), [test plan](./MDT-270/tests.md) and [tasks](./MDT-270/tasks.md) define the implementation boundary; this ticket does not yet establish delivered behavior.

### Problem
- Operators cannot identify the running MDT release reliably or compare it with a published release.
- Package versions disagree with repository tags and do not reliably identify built/running artifacts.

### Affected Areas
- `frontend/`, `server/`, `cli/`, `mcp-server/`, local build tooling and build/diagnostics documentation.

### Gap Analysis

| Gap | Current state | Required outcome |
|---|---|---|
| G1 | Root package version is `0.0.0`; server/CLI/MCP versions are `1.0.0`; status has no build identity | Installed, built and running identity are explicit and independently observable |

## 2. Desired Outcome

### Success Conditions
- Each local consumer reports its own running build identity and recognizes whether it is a release, development or unknown/custom build.
- A running artifact retains the identity embedded at build time; inspecting it requires neither a network request nor a current Git checkout.

### Constraints and Scope
- Cover native local source builds and their prebuilt runtime artifacts without requiring Git at runtime. Docker builds, container identity parity and Docker-specific validation are out of scope.
- Preserve MCP protocol output and existing health-check behavior.
- Include CLI build coverage explicitly; current root build does not build the CLI.
- Exclude GitHub Release publication (MDT-276), release discovery, update execution, notifications, preview channels, npm publishing and image-registry publishing.

## 3. Open Questions

| Decision | Required resolution |
|---|---|
| Build identity contract and transport | Define shared fields, backward compatibility and protected diagnostics during architecture |
| Consumer compatibility | Decide whether consumers share one release cadence; always report each process's actual identity |
| Identity provenance | Define exact-tag/commit identification and honest development/unknown classification; a version label alone is not proof of publisher trust |

## 4. Acceptance Criteria

- [ ] AC-1: A clean build from a known release tag reports its normalized release version, exact commit SHA, build identifier and release source kind; repeated reads do not recompute identity from the working tree.
- [ ] AC-2: A prebuilt native local artifact starts without a Git executable or repository metadata and reports the identity embedded when it was built; it never substitutes the current checkout or package placeholder for that identity.
- [ ] AC-3: Ahead-of-tag, dirty and missing-Git/manifest inputs are distinguishable as development/custom/unknown; none claims an exact trusted release solely from a placeholder package version.
- [ ] AC-4: Frontend, backend, CLI and MCP diagnostics identify their own built/running artifact; replacing source files after startup does not make an old running process claim the new identity.
- [ ] AC-5: Owner diagnostics can obtain identity; unauthorized and scoped readers cannot obtain protected operational diagnostics. Public health probes retain their existing success contract and receive no paths, secrets or update controls.
- [ ] AC-6: CLI/MCP identity reporting works without network access; MCP stdio emits no human version/update banner on stdout.
- [ ] AC-7: Build/diagnostics guidance states how every supported local consumer is built and identified, and explains unknown/development builds and compatibility limits; completing this ticket requires no GitHub publication or upstream API access.

## 5. Verification

- Automated native build/diagnostics tests cover tagged, ahead, dirty, absent-metadata and prebuilt-runtime-without-Git cases; protocol tests protect stdio. No Docker build or container test is a completion gate.
- Use authenticated/unauthenticated and scoped-reader access tests, plus artifact-identity checks across source changes and process restarts.
- Record actual compiled artifact and runtime observations separately from fixture-only checks; release publication/read-back belongs to MDT-276.
- Owner documentation is reconciled only after implementation and its evidence exist.
