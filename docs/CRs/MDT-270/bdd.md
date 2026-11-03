# Build identity acceptance journeys

- Frameworks: Bun subprocess/Git fixtures, server Jest/Supertest, and existing Playwright wrapper for the owner diagnostics browser journey.
- Tagged build: create a clean stable tagged fixture, build/capture identity, start the artifact without Git metadata and inspect the same version/SHA/build ID.
- Honest provenance: dirty, ahead, ambiguous-tag and metadata-less fixtures never claim a stable exact release from package placeholders.
- Authorization: owner receives backend identity; anonymous/scoped readers cannot obtain it or mount frontend diagnostic fetching. Public health remains minimal.
- Persistence of meaning: an already-created app/process retains its snapshot after the source or manifest changes; a new launch reads the new artifact.
- Consumer acceptance: compiled CLI structured version and MCP initialize/resource read identify their actual artifact; stdio emits only valid protocol responses.
- Browser: owner opens Settings Advanced and sees separate frontend/backend identity; reader sees no diagnostics or protected request.
