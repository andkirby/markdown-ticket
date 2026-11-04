# Verified stable release publication

This is maintainer tooling for GitHub Releases. A tag push does not publish release notes or populate the stable release feed used by future update discovery. Application startup, browsers, CLI ticket operations and MCP never invoke this command.

## Prerequisites and source policy

Use Bun, Git and the GitHub CLI (`gh`). Build shared/domain contracts through the normal project build first. The maintainer needs write permission for releases in the selected repository and existing gh authentication (`gh auth login` or CI's GH_TOKEN/GITHUB_TOKEN). Credentials are never command arguments, plan output or ticket evidence.

The default repository is andkirby/markdown-ticket. An explicit --repository OWNER/REPO supports an intentionally selected test or fork repository, whose Git origin must match. Accepted origins are GitHub HTTPS or Git SSH URLs without embedded HTTP credentials. API calls are pinned to github.com. This command issues no explicit tag-write or push commands; an existing tag is required before publication. GitHub may implicitly recreate a concurrently deleted tag during release creation, as described below.

Prepare reviewed notes in a regular UTF-8 file, at most 128 KiB. The command rejects devices/FIFOs before reading, reads at most 128 KiB+1 through a fixed buffer, and rejects invalid UTF-8 without rewriting valid BOM/notes bytes. Select an existing stable x.y.z or vx.y.z tag and its full lowercase 40-character expected commit. Prerelease/floating selectors, unknown tags and wrong repository/source fail. Both annotated and lightweight tags are supported. Current branch movement and dirty unrelated working files cannot substitute another source for the selected tag.

## Prepare, then publish explicitly

After the normal release procedure has created and pushed the reviewed tag, prepare a local receipt:

```sh
bun run release:stable --tag v1.2.3 --commit FULL_40_CHARACTER_COMMIT --notes /path/to/reviewed-notes.md
```

This default performs local source verification and prints repository/tag/commit/version/notes SHA-256 with status prepared. It makes no provider request and is not a publication or remote-ready claim. Review the receipt and intended repository/notes before requesting publication:

```sh
bun run release:stable --tag v1.2.3 --commit FULL_40_CHARACTER_COMMIT --notes /path/to/reviewed-notes.md --publish
```

The optional repository argument is `--repository OWNER/REPO`. Tag, full commit and notes are mandatory in either mode. Human version headings are not extracted from RELEASE_NOTES.md automatically; the selected notes file is the exact release body and the release title is the exact tag. Preserve that file for replay. Notes are not silently trimmed/rewritten.

Publication verifies local origin/tag and the remotely resolved tag, including annotated tag objects. It looks up an existing release before a single create. It rechecks the selected source before creation and reads the persisted release independently afterward. Acceptance requires exact tag/title/notes, non-draft/non-prerelease, trusted release URL and the expected remotely resolved commit. target_commitish in a provider response is not source proof.

## Results and recovery

- prepared: local plan only; no provider access.
- published: create acknowledged, persisted read-back and source verification passed.
- replayed: identical existing release independently read and verified; no create/overwrite.
- reconciled: create response failed/lost but the persisted identical release was verified; no second POST.
- invalid-input/source-mismatch: inspect supplied stable tag/full commit/notes and expected repository/origin. Do not move a published tag to satisfy the command.
- release-conflict: existing identity/stability/title/notes differ. The tool never PATCHes/deletes the release or tag; inspect and resolve the discrepancy deliberately.
- provider-failed: source lookup or provider access failed before verified completion. Check gh authentication, repository permissions and provider availability. Raw response bodies, headers and credentials are withheld.
- publication-uncertain: a create may have persisted, but exact read-back/source could not be verified. Inspect the selected repository/tag in GitHub; retry the exact command/notes after access recovers. A matching persisted release becomes replayed. Do not blindly change the tag, notes or target or assume a failed response means nothing published.

Each Git command has a 5-second deadline; each gh call has 15 seconds and at most 512 KiB captured output. A remote lookup follows at most eight annotated-tag objects and rejects cycles/malformed targets. No background scheduler or automatic POST retry exists.

Release tags are an immutability policy. GitHub's create API cannot atomically compare an existing tag with the expected commit. Before/after source verification detects observed movement and blocks verified success; it cannot prevent an administrator moving a tag after the final check. GitHub can implicitly recreate a tag deleted after the last preflight at the pinned target_commitish. Same-commit recreation can pass resolved-source checks; concurrent tag deletion/recreation is unsupported. This tool does not claim publisher signatures, atomic prevention of reference mutation or permanent source immutability.

## Validation and evidence boundary

Run `bun test scripts/releases/publication.test.ts`. The matrix uses real disposable Git repositories and a controlled out-of-process provider command. It covers source/replay/conflict, one POST after lost response, unchanged tags, persisted-read-back failure and credential redaction. It never creates a synthetic production release.

Record an actual authorized publication/read-back separately from controlled-provider acceptance. A successful tool test is not an existing stable feed or proof that a production release has been published. Docker/registries/binary/npm publishing, installation replacement and notifications are outside this command.


The implementation keeps fixture acceptance, an actual test-repository publication and production publication as separate receipts. Consult MDT-276's implementation evidence for recorded checks; the default prepared receipt alone never implies any release exists remotely.

The notes-boundary regression suite includes a no-writer FIFO, malformed UTF-8 and BOM-preserving byte fingerprints; these checks exercise the command boundary before provider access.


MDT-276's acceptance also exercised the actual GitHub API against a new minimal private test repository: published, independently read back, replayed to the same ID, and rejected conflicting notes. Its ticket records the exact source/notes fingerprint and fixture URL separately from controlled-provider tests. Production MDT publication was not performed. GitHub rejected test-repository archival; it remains private with explicit cleanup-error evidence.
