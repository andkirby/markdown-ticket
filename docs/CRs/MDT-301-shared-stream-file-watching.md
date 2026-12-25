---
code: MDT-301
creationId: f1adb1e4-034b-4424-85fe-a7e8c9f10078
status: Implemented
dateCreated: 2026-12-25T12:08:44.193Z
type: Feature Enhancement
priority: High
---

# Live updates that scale past the macOS file watcher limit

## 1. Description

### Problem

- On macOS, MDT opens one file event stream per watched path. A process can open 512 streams, and all processes share a pool of about 1,024.
- Past that limit, watchers fail and the browser silently stops receiving updates for the affected projects.
- Cost grows with the number of projects and worktrees, not with the number of changes.

### Outcome

Live updates stay complete, fast and cheap with any realistic number of projects, documents and worktrees on macOS. Linux and Windows behave as they do now.

### Out of scope

- Watching only the project being viewed.
- Replacing chokidar on Linux and Windows.

## 2. Evidence

Measured on branch `bb/b26-file-watching-that-scales-thr_wyf6kt8aih`, commit `e7de3d73`. The benchmark, prototype and full results are in `scripts/watch-bench/` on that branch.

- One shared stream covered 1,200 projects with 36 MB of memory, 0.1% idle CPU and no missed changes.
- 50,000 files: 0.47 s and 29 MB, against 0.8 s and 77 MB today.
- A per-path `fs.watch` fallback was tried and reverted (`2a5d6626`, `7d10da7d`): it missed about 20 of 100 new files while watchers were being added.
- The prototype has not run through the browser test suite.

Commit `ed61f2b0` on the same branch is an interim polling fix. Do not ship it.

## 3. Approach

1. Put the watcher library behind a `WatchBackend` port, with no behavior change. Chokidar is the first backend.
2. Add a macOS backend that uses a shared stream and compares file state to find what changed. Rescan when the system reports dropped events.
3. After a rescan, send the browser one "resync" event instead of one event per file.
4. Count open watchers, dropped events and rescans, and make the counts readable for diagnosis.

Each step is a separate change that passes the checks on its own.

## 4. Acceptance Criteria

- [x] AC-1: On macOS, 1,200 watched projects deliver live updates without watcher errors.
- [x] AC-2: No create, edit, delete or rename is missed while watchers are being added and removed.
- [x] AC-3: No final file state is missed when many files change at once, including when the system drops events.
- [x] AC-4: A rescan after dropped events leads to one browser resync, and the board then matches the files on disk.
- [x] AC-5: On macOS, the number of open streams does not grow with the number of projects under a shared root.
- [x] AC-6: Idle CPU, memory and start-up time at 1,200 projects and 50,000 files are measured with the benchmark, recorded in the ticket, and no worse than the current watcher at sizes both can handle.
- [x] AC-7: Watchers still start with the first live-update client, and worktree and exclusion rules are unchanged.
- [x] AC-8: Linux and Windows keep using chokidar, with unchanged behavior.
- [x] AC-9: Open watchers, dropped events and rescans can be read from the running backend.

## 5. Verification

- Contract tests run against every `WatchBackend`.
- Churn and flood tests on macOS cover AC-2 and AC-3.
- Server tests, the browser live-update specs and `bun run check` pass.
- `docs/architecture/event-system/EVENT_SYSTEM.md` describes the new design.

## 6. Result

macOS uses the shared-stream backend. `MDT_WATCH_BACKEND=chokidar` switches back without a new release. The server declares `fsevents` as an optional dependency; if it cannot be loaded, the server falls back to chokidar and its stream limit.

### Measurements

Two runs each, on a machine with a load average of 11 to 19 on 10 cores. Full results are in `scripts/watch-bench/README.md`.

| Scenario | Start-up before | Start-up after | Added memory before | Added memory after |
|---|---|---|---|---|
| 100 projects | 85–105 ms | 41–49 ms | 12.5–12.8 MB | up to 5.5 MB |
| 1,200 projects | 1.3–1.4 s | 157–193 ms | 135 MB | 40–41 MB |
| 10,000 files | 200 ms | 114–119 ms | 16 MB | 13 MB |
| 50,000 files | 817–843 ms | 597–606 ms | 67–70 MB | 60 MB |

- Missed changes at 1,200 projects: 2,752 of 4,800 per run before, 0 of 9,600 over two runs after.
- Idle CPU is at most 0.2% for both.
- A burst of 20,000 writes into `node_modules` costs more: 1.5–1.6 s of CPU against 0.17–0.21 s, and a p95 delay of 1.3–1.5 s against 209–254 ms for edits made during it. The new backend missed 0 of 67 of those edits; chokidar missed 17 of 69.

### Limits

- AC-8 rests on the platform selector and the unchanged chokidar options. The branch was not run on Linux or Windows.
- `EVENT_SYSTEM.md` lists the known limits of the shared-stream backend.
