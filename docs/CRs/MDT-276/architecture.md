# MDT-276 stable publication architecture

## Overview and fit

Use a small maintainer command with a transaction policy and two explicit I/O ports. Runtime discovery remains MDT-271. The current local release skill ends at tag push; this command fills the publication/read-back gap and is documented in a tracked operator guide. No backend, CLI package, MCP transport or application scheduler publishes releases.

Reuse the canonical StableReleaseVersionSchema from domain-contracts. Reuse installed Git and GitHub CLI rather than adding an HTTP/authentication stack. GitHub CLI handles maintainer authentication; the adapter uses argv, fixed github.com authority, bounded output/timeouts and sanitized errors. Existing scripts/ tooling and root Bun/TypeScript/ESLint conventions own this feature.

## Structure and behavior owners

- `scripts/publish-stable-release.ts` (new): parse flags, read only a regular notes file through a fixed 128 KiB+1 descriptor cap and fatal UTF-8 decoding (preserve BOM/bytes), select default official repository, call ports/policy and render bounded JSON. Default local preparation; explicit --publish for mutation.
- `scripts/releases/publication.ts` (new): one owner of stable input validation, exact source verification, replay/conflict, creation reconciliation and persisted-result acceptance.
- `scripts/releases/adapters.ts` (new): Git origin/tag inspection and fixed-host GitHub CLI API port. No shell strings, arbitrary endpoint or raw provider error propagation.
- `scripts/releases/publication.test.ts` (new): policy/failure matrix plus real annotated/lightweight Git fixtures and subprocess command/provider fixture.
- `docs/RELEASE_PUBLISHING.md` (new): canonical operator preparation/publication/recovery guide; README and scripts inventory link it. Package script invokes the entrypoint. Knip binary metadata may declare the intentional gh prerequisite if required by the existing gate.

Production runtime and build-identity ownership remain unchanged. Test provider code is isolated in tests and selected only by a disposable PATH; the production command has no fixture endpoint flag or remote URL override.

## Program Design

Signatures: PublicationInput { repository, tag, commit, notes }; GitSource.verify(input): Promise<void>; ReleaseProvider.resolveTag(tag): Promise<string>; findRelease(tag): Promise<unknown|null>; readRelease(id): Promise<unknown>; createRelease(payload): Promise<unknown>. publishStableRelease(input, ports, publish): Promise<prepared|verified result>.

Critical flow: validate strict stable version/full commit/repository/notes → inspect local origin and exact resolved tag → return local prepared receipt if no explicit publish → resolve remote tag including bounded annotated-tag dereferencing → inspect existing release by exact tag → conflict or verified replay → revalidate local and remote source immediately before POST → create once → read persisted release by ID and re-resolve remote tag → return sanitized verified identity/notes digest. On creation error/lost response, look up the exact tag and verify the same persisted inputs; if absent/unreadable, return publication-uncertain. No blind POST retry, PATCH or explicit tag-write commands.

Persisted acceptance checks exact tag, title (tag), body bytes, non-draft/non-prerelease, positive release ID and trusted GitHub release URL. target_commitish is not source proof: GitHub ignores it for an existing tag. The resolved remote tag must match the selected full commit before and after publication/readback.

## Invariants and limits

C-276.1: default local preparation makes no upstream request; explicit maintainer publication only, no explicit tag-write commands or release overwrite, and no test publication to production. C-276.2: bounded subprocesses, argv without shell, fixed github.com, no credentials/raw upstream data in output/errors. Auth may use existing gh login/GH_TOKEN, never a CLI token argument. Stable tags allow optional v prefix and canonical x.y.z; SHA-1 40-character GitHub commits only.

A concurrent maintainer can move a tag; GitHub's release API does not provide an atomic compare-and-create binding for an existing tag. Recheck source before creation and before accepting read-back; any observed movement is failure/uncertainty, never automatic rollback/delete. Operator policy requires existing publication tags remain immutable. If a tag is deleted between preflight and POST, GitHub can implicitly recreate it at target_commitish; same-commit recreation can pass resolved-source verification. This unsupported concurrent-deletion race is not prevented by the command. This is source detection under an immutable-tag policy, not atomic protection against administrator reference mutations.

Provider-fixture execution proves tooling behavior, not a live production release or publisher signatures. A real authorized publication/read-back is recorded separately when performed. Production publication remains an explicit maintainer action outside this autonomous test run.

## Evidence and decision sources

- [GitHub Releases API](https://docs.github.com/en/rest/releases/releases): existing-tag target_commitish behavior, create and persisted read-back.
- [GitHub Git tags API](https://docs.github.com/en/rest/git/tags): annotated tag objects require dereferencing to their commit.
- [Git tag documentation](https://git-scm.com/docs/git-tag): annotated and lightweight source fixtures.

## Extension rule

One policy owns acceptance and replay. Add a provider/transport through its port with the same proof contract; do not place publication logic in runtime update discovery. Re-plan if live API proof contradicts source assumptions, frozen tests need weakening, an unrelated dirty file becomes owned, or a production publication is required to claim a fixture result as live readiness.
