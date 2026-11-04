# MDT-276 publication requirements

All requirements deliver in this ticket. Canonical behavior/constraint records are maintained through Spec Trace; the primary ticket's seven acceptance criteria remain the product boundary.

Semantic decisions: a maintainer selects repository, an existing exact stable tag, full expected GitHub commit and notes. Preparation is local/read-only by default; an explicit publish flag requests mutation. Identical persisted notes/source are replay, conflicting inputs are failure. A lost creation response requires read-back reconciliation; it never licenses an automatic second create or overwrite. Success checks remote resolved source as well as persisted notes and stability.

Provider-fixture acceptance is distinguished from real publication. This implementation task does not authorize a release to the production repository. The tool issues no tag-write commands. GitHub release creation can recreate a tag deleted concurrently after preflight; immutable-tag policy is required and that race is outside the atomicity guarantee. Publication credentials belong to the maintainer's existing GitHub CLI authentication.
