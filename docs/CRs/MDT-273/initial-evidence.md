# MDT-273 executed evidence

## Accepted fresh replay

- Date: 2026-11-04 (Europe/Berlin).
- Platform: Darwin arm64; Node v26.12.0; Bun 1.4.2; Python 3.14.8.
- Installation ID: `704d09b7-6973-41a4-9c6c-942f11f764c7`.
- Old exact commit (`99.0.0`): `03ebd71d9784b6c8d64c8e5ed97e24304f08a064`.
- Candidate exact commit (`99.0.1`): `3337b8e44cc98f7e667a8b3b6b8e49bbeada4a7e`.
- Advanced fixture branch: `14794fdb6566092e601504af8812084549f2875c`.
- Two frozen installs and two full native builds passed. All four replay commands exited 0. The harness asserts the known unsafe signal outcomes; exit 0 is not a positive updater verdict.
- Observations: 6 runtime/identity/sentinel, 3 backend foreground, 10 lock/filesystem/fault/preservation = 19. Four unsafe signal cases show admitted work unsettled and process exit 0. Both no-signal controls settle; the backend control writes its synthetic ticket.

## Local retained inventory

The bounded archive is at `$(git rev-parse --absolute-git-dir)/mdt/evidence/MDT-273/20261104-native-recovery` (resolved through `git rev-parse --absolute-git-dir` for this isolated branch). It contains five spike source/instruction files in replay.tar.gz, a small incremental Git bundle for the two fixture commits, the installation metadata, three observation JSON files, manifest and sanitized build/replay logs. It excludes node_modules, built assets, credential bytes and production data. Large temporary source/build directories are not part of the retained bundle.

| Artifact | SHA-256 |
|---|---|
| replay.tar.gz | `673e472df381acbeeb136f82aff241466fbd9749c3bf9af2128bd82041aca4c2` |
| fixture-source.bundle | `d6a55c6ef301f9fbc94892dbf54995eb4f42a2bab71257aeeec71bf82067a26b` |
| runtime-observations.json | `6efc2d94930f9442923056fb03ab2c6bd75c63c55e3c86c6e005336055c48bc5` |
| backend-observations.json | `45a812053407ff66dc788560392278e2ad403e5887d913dabb1580d9a034ca49` |
| crash-observations.json | `7e6210557f49614f16dacb15231186fb745228b0ef9e05f9d3afc47e04207e12` |
| manifest.json | `bfbfd8d635fff5cbe4530aac0600509cb5072261e898de8ed49737937814f1bc` |

The source bundle has the known baseline as a prerequisite and preserves the exact candidate/advanced commits without copying repository history. The replay scripts can also create fresh equivalent fixture commits; fresh commit IDs, UUIDs, ports and build IDs will differ. Follow the [runbook](runbook.md). A fresh Git checkout needs this local archive to replay: the PoC workflow intentionally keeps spike source uncommitted.

## Readiness

- Overall verdict: **NO-GO**. Both real executable shutdown contracts fail the admitted-work gate.
- Successful primitive/identity checks do not establish OS-supervisor ownership, multi-process activation, idempotent operation replay, publisher authenticity, power-loss durability or compatibility-safe rollback.
- No updater, OS job, cloud deployment, registry publication or active-user service restart was performed.
