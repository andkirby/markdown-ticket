# MDT-273 accepted managed recovery evidence

## Accepted execution

- Date: 2026-11-04. macOS 15.7.9 arm64, Aqua per-user launchd; Node v26.12.0, Bun 1.4.2, Python 3.14.8.
- Installation UUID: `f76b81d8-821e-49d5-b22b-b832433930be`.
- Runtime base / old fixture `99.3.0`: `6421bc56315f6f1f418b37a5a794996f088ed165` (reviewed MDT-277).
- Exact candidate `99.3.1`: `8c214ecda95121c7237be5bd5115d3cd624fb8b9`; independently advanced branch `16adb3b17d08bfeeb16ac381290b758861d14d6b`.
- Fresh preparation, complete sequential main matrix and separate actual in-flight-build and unavailable-dependency supplements each exited 0. The main run has **38 observations / 19 operations**; the two supplements add **two observations / two operations**. Final 21 operation records: 4 succeeded, 10 failed, 5 rolled-back, 2 recovery-required. Expected fault outcomes are assertions, not successful updates.
- Main run freezes eight source/instruction files and verifies them unchanged at completion. The later supplement adds one driver, freezes all nine files, observes an actual host-owned Bun build child and its descendant group, kills the exact launchd host, then verifies every observed old group member terminated and the old runtime/serving bytes/browser/data recovered. It does not modify the main run's eight inputs or reuse an exploratory result.
- Competing supervisor, accepted/lost-response replay, concurrent admission, target conflict, actual serving bytes and browser identities, admitted mutation/MCP/SSE drain, real environment/build faults, mixed/partial rollback, deadline refusal, four phase crashes and incompatible-config refusal are recorded individually. See [the acceptance matrix](poc.md#acceptance-evidence).

## Bounded local inventory

Evidence directory, relative to the Git metadata of the owned delivery branch:

```text
$(git rev-parse --absolute-git-dir)/mdt/evidence/MDT-273/managed-f76b81d8-821e-49d5-b22b-b832433930be
```

Manifest SHA-256: `3e29d6103fa53d25312d294a900898cf30cdacf119acc664a00b90e678c0e109`. Retained payload: **223833 bytes**, plus manifest.json. The manifest inventories every file, including all 21 operation records, per-operation stage logs, build logs, seals, baselines and observations.

| Artifact | Bytes | SHA-256 |
|---|---:|---|
| Replay source (10 files): `replay.tar.gz` | 18968 | `9323a3792cd59041991ff9925c21018d123e8b1579c3ff9d70b4aa125f7df9c9` |
| Exact fixture delta: `fixture-source.bundle` | 1870 | `4f466bac05813d5118413a23f9a7b736ddc7c217be853766ee1a97976446d29c` |
| Main observations (38): `state/managed-observations.json` | 17167 | `07f2762ebd4c56fd9e036cf4aba7dbaf012b52cb76792d2b4f44bf8ad9dbfc36` |
| Main frozen inputs (8): `state/execution-inputs.json` | 852 | `b3f1bc3ee0cc1d7096b3b0f163bedc26d99a3869ad3adde092a71eef86c70f76` |
| In-flight build crash supplement: `state/inflight-staging-observation.json` | 4488 | `97b15e86e277e155f42e47bfb6005ab305f6eacb37a53c34e265f70dc6f6530c` |
| Unavailable-dependency supplement: `state/dependency-unavailable-observation.json` | 2077 | `1549f0feb6349579440b94b9cc018ca7ee8809967d48174dbd398981d182a2e6` |
| Host phase/identity/process events: `state/host-events.jsonl` | 31381 | `0e2aa187853cc01512252f7799b335a4af0c5689d17b3699a252157692ef9908` |
| Cleanup observations: `state/cleanup-observations.json` | 221 | `0d05d4f0cce6e02f3e317e253873add135329bd37249e33ec5d27533b79a63c7` |

The incremental Git bundle verifies against the runtime base prerequisite and contains the exact candidate/advance and failing source/lock/artifact fixtures. The unavailable-dependency supplement temporarily allows its exact synthetic source and delegates to real Bun with an isolated cache, then restores original host configuration after cleanup. Source archive extraction yields ten Python/JavaScript/instruction files under managed-supervisor/. No node_modules, compiled runtime output, credential bytes or production data are retained. Archive validation scanned retained files for the synthetic credential bytes and their token encoding; none occurred. Credential file mode remained 0600.

A fresh Git clone requires the recorded local replay archive because the PoC workflow intentionally leaves throwaway spike code ignored. The [runbook](runbook.md) includes both supplemental commands after the main run and before archiving. Fresh fixture commit IDs, UUIDs, ports and build IDs differ; compare each replay against its own records. This local replay dependency is explicit and is not a claim of portable packaged-updater delivery.

- The dependency supplement separately freezes ten files and records a successful controlled artifact fetch during matching-lock generation, followed by actual ConnectionRefused during host staging with an empty isolated cache. The frozen lock, old identities/serving bytes and data remained unchanged; no external registry outage is claimed.

## Cleanup and limits

- Exact unique launchd job absent; no process whose command references this installation root remained. Independent browsers and the test listener were closed. Bounded 64 MiB volume detached and image removed. Cleanup observations are retained.
- All local-state hashes were preserved across fault/recovery operations; the intended ticket mutation and deliberate unsupported-config change are separately recorded, rather than counted as accidental data corruption. The unsupported config was retained through the recovery-required outcome and an actual old-code read probe; final synthetic operator repair is explicit.
- The main staging crash pauses before stage() starts. The supplement supplies the distinct in-flight Bun build-crash/descendant-cleanup proof. Recovery after native stop failure uses an inspected explicit same-release restart; a persisted operator-acknowledgement protocol is not implemented.
- No production updater/API/UI, permanent OS job, cloud deployment/migration or existing-user service restart was performed. Fixture source trust, process-crash scope, migration limits and unsupported platforms are explicit in [poc.md](poc.md).
- Exploratory runs, including the contaminated early mixed rollback observation, are excluded from accepted completion evidence. The [initial No-Go evidence](initial-evidence.md) and [report](initial-poc.md) preserve the pre-repair result; they are historical, not the current verdict.
