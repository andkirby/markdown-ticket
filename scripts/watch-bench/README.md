# File-watching benchmark

Measures how candidate file watchers behave with many projects and with very
large projects: missed events, latency, start-up time, CPU, memory and open
file descriptors. Written for the investigation of the macOS FSEvents stream
limit (December 2026). The numbers below are from that investigation; the raw
lines are in `results/`.

## Run it

```bash
# Candidates that are not project dependencies go into a temp directory.
mkdir -p /tmp/watch-bench-deps && cd /tmp/watch-bench-deps && npm init -y \
  && npm i @parcel/watcher chokidar4@npm:chokidar@4 && cd -
export WATCH_BENCH_DEPS=/tmp/watch-bench-deps

node scripts/watch-bench/run.mjs churn   --out /tmp/churn.jsonl   # about 25 min
node scripts/watch-bench/run.mjs settled --out /tmp/settled.jsonl
node scripts/watch-bench/run.mjs large   --out /tmp/large.jsonl   # slow: the fs.watch candidates take minutes
node scripts/watch-bench/run.mjs flood   --out /tmp/flood.jsonl
node scripts/watch-bench/summarize.mjs /tmp/churn.jsonl /tmp/settled.jsonl

# One configuration:
node scripts/watch-bench/run.mjs custom --repeat 3 --cfg '[{"scenario":"churn","backend":"hub"}]'

# macOS stream limit (see the comment in the file before the multi-process form):
node scripts/watch-bench/probe-stream-limit.mjs 600

# Linux, in Docker:
docker run --rm -v "$PWD/scripts/watch-bench":/repo/scripts/watch-bench:ro -v /tmp:/results node:22-slim sh -c \
  'mkdir /deps && cd /deps && npm init -y && npm i chokidar@3 chokidar4@npm:chokidar@4 @parcel/watcher \
   && WATCH_BENCH_DEPS=/deps node /repo/scripts/watch-bench/run.mjs linux --out /results/linux.jsonl'
```

Each run is a fresh process with its own fixture directory under the system
temp directory, removed afterwards. Nothing reads or writes the MDT config
directory. The runner waits for a machine load under 15 (`--max-load`,
`--max-wait`) and records the load beside every result. Run one suite at a
time: the candidates with one stream per watcher draw from a pool shared by
all processes.

## Scenarios

| Scenario | What it does |
|---|---|
| `settled` | N projects, one watcher each (`docs/CRs/**/*.md`). After all are ready: create, edit, rename and delete one file per project. `flood` adds another process that creates and deletes 80,000 files meanwhile. |
| `churn` | 200 settled projects receive a create, edit, rename and delete each **while** other watchers are added (one per 15 ms) and removed. |
| `large` | One project watched from its root, like a worktree: N markdown files, optionally `node_modules` (2,000 packages, 103,000 entries). Then 20,000 writes and deletes in `node_modules` from another process while tickets are edited. |

## Candidates

| Name | Meaning |
|---|---|
| `chokidar3-fsevents` | chokidar 3.6 defaults: the code before commit 2a5d6626. One FSEvents stream per watcher. |
| `chokidar3-hybrid` | Commit 2a5d6626: first 100 watchers on FSEvents, the rest on `fs.watch`. |
| `chokidar3-hybrid-poll` | First 100 on FSEvents, the rest polling once a second. **The small change.** |
| `chokidar3-fswatch`, `chokidar3-poll` | chokidar 3.6 with only `fs.watch`, or only polling. |
| `chokidar3-keeper` | chokidar 3.6 made to share one stream per project root (and per ten sibling roots). |
| `chokidar3-prune` | chokidar 3.6 with `node_modules` and `.git` ignored. |
| `chokidar4` | chokidar 4.0.3: `fs.watch` only, no FSEvents. |
| `node-recursive` | `fs.watch(dir, { recursive: true })` per project. |
| `fsevents-per-root` | The `fsevents` module directly, one stream per project, no state. |
| `parcel`, `parcel-shared` | `@parcel/watcher` 2.6.0, one subscription per project, or one on the shared ancestor. |
| `hub`, `hub-1stream`, `hub-prune` | `hub.mjs`: a pool of at most 64 (or 1) FSEvents streams shared by all watchers, events derived from compared state, rescan on drop notices. **The larger change.** `hub-noscan` skips the state, to show the OS cost alone. |

## Results (macOS 15.7.9, Apple silicon, Node 26.12; Linux 6.10 in Docker Desktop, Node 22.20)

Machine load during the first macOS runs was 30 to 170 (other work on the
machine); the rows marked "quiet" ran at load 4 to 6. Miss counts did not
depend on the load except where stated; latencies did.

### The macOS limit

- One process: exactly 512 streams deliver (511, 512 of 512; 512 of 513, 600
  and 1,200). Stream 513 onward opens without an error and stays silent.
- All processes together: three processes with 500 streams each delivered
  923 in total, and so did five. That fits a pool of 1,024 minus the streams
  other apps held. Whether the pool is per user or for the whole system was
  not tested.
- At the limit the `fsevents` module and chokidar report nothing.
  `@parcel/watcher` throws "Error starting FSEvents stream".
- Each stream of the `fsevents` module holds 13 to 16 file descriptors.

### Missed changes while watchers are added and removed (`churn`)

| Candidate | Runs | Missed creates | edits | renames | deletes |
|---|---|---|---|---|---|
| chokidar3-fsevents (old code) | 5 | 0/1000 | 0/1000 | 0/1000 | 0/1000 |
| chokidar3-hybrid (2a5d6626) | 5 | 127/1000 (quiet: 55 and 51 of 200) | 0/1000 | 127/1000 | 0/1000 |
| chokidar3-fswatch | 6 | 611/1200 | 0/1200 | 611/1200 | 0/1200 |
| chokidar4 | 2 | 220/400 | 0/400 | 220/400 | 0/400 |
| node-recursive | 1 | 95/200 | 97/200 | 97/200 | 101/200 |
| chokidar3-hybrid-poll | 5 | 0/1000 | 0/1000 | 0/1000 | 0/1000 |
| chokidar3-keeper | 3 | 0/600 | 0/600 | 0/600 | 0/600 |
| fsevents-per-root, parcel | 3 each | 0/600 | 0/600 | 0/600 | 0/600 |
| parcel-shared | 2 | 0/400 | 0/400 | 0/400 | 0/400 |
| hub (64, 16 and 1 stream) | 10 | 0/2000 | 0/2000 | 0/2000 | 0/2000 |

Cause: libuv keeps one FSEvents stream per process for all `fs.watch`
directories and rebuilds it, starting "now", whenever a directory is added or
removed (`uv__fsevents_reschedule`). chokidar in `fs.watch` mode also watches
every file through its own descriptor, which is why edits and deletions
survive and only new names are lost.

### 1,200 projects after settling (`settled`, quiet machine unless noted)

"Missed" counts all four kinds of change over all runs.

| Candidate | Missed | Start-up | Memory | File descriptors | Idle CPU | p95 latency create / edit |
|---|---|---|---|---|---|---|
| chokidar3-fsevents, 600 at once | 88 of every 600 (only 512 streams live) | 1.3 s | +116 MB | 9,600 | 0% | (load 11) 343 / 214 ms |
| chokidar3-fsevents, 600 one per 20 ms | 0/4800 (2 runs) | 12.9 s | +58 MB | 2,048 | 25.8% (chokidar polls every 100 ms past 128 streams) | 248 / 205 ms |
| chokidar3-hybrid (2a5d6626) | 0/19200 in 4 quiet runs; 19 creates and 565 renames of 1,200 in one of two runs at load 29 | 0.47 s | +161 MB | 6,000 | 0% | 223 / 234 ms |
| chokidar3-hybrid-poll, 1 s | 0/19200 (4 runs) | 0.37 s | +147 MB | 1,600 | 8.5 to 9% | 994 / 249 to 1077 ms |
| chokidar3-hybrid-poll, 5 s | 0/9600 (2 runs) | 0.38 s | +163 MB | 1,600 | 2% | 1.9 / 5.1 s |
| chokidar3-fswatch (load 49) | 0/4800 | 72 s | +104 MB | 4,800 | 0.2% | 6.4 / 7.4 s |
| chokidar4 (load 58) | 0/4800 | 0.8 s | +151 MB | 4,800 | 0.2% | 1.1 / 0.26 s |
| node-recursive (load 54) | 0/4800 | 8.4 s | +9 MB | 0 | 0.1% | 0.7 / 1.0 s |
| parcel-shared (load 62) | 0/4800 | 0.6 s | +5 MB | 0 | 0.1% | 0.9 / 0.9 s |
| hub | 0/28800 (6 runs) | 0.07 s | +36 MB | 13 | 0.1% | 169 / 175 ms |

With 100 projects: chokidar3-fsevents +16 MB, 1,600 descriptors, 73 ms;
hub +5 MB, 13 descriptors, 31 ms.

### One large project (`large`)

"OS cost alone" is `hub-noscan`: 1 ms and 0 MB for 10,000 files. On macOS all
of the cost is the scan and the remembered state, not the watching.

| Candidate | 10,000 files | 50,000 files | 10,000 files + node_modules (103,000 entries) |
|---|---|---|---|
| plain directory walk, for scale | 15 ms | 65 ms | 180 to 260 ms |
| chokidar3-fsevents | 203 ms, +15 MB, 14 fds | 782 ms, +77 MB | 1.4 s, +31 MB |
| chokidar3-prune | | | 0.17 s, +12 to 16 MB |
| chokidar3-fswatch | 0.65 to 1.4 s, +150 MB, 10,000 fds | 273 s, +1.8 GB, 50,000 fds, EMFILE, 42 of 50 creates missed | 403 s, +4.2 GB, EMFILE, 50 of 50 creates missed |
| chokidar4 | 0.72 s, +114 MB, 10,000 fds | not run | no result after 15 min (killed) |
| chokidar3-poll, 1 s | 0.5 s, +169 MB, 9% idle CPU | not run | 1.9 s, +500 MB, 27% idle CPU |
| parcel | 1 to 2 ms, under 1 MB (keeps no state) | 1 ms | 2 to 3 ms |
| hub | 138 ms, +3.4 MB, 14 fds | 474 ms, +29 MB | 0.46 s, +8 MB |
| hub-prune | | | 0.1 s, +4 to 5.5 MB |

### Bursts of other file activity (`flood`, and the `node_modules` burst of `large`)

FSEvents sends a "events were dropped, rescan this directory" notice
(`MustScanSubDirs` with `UserDropped`) when a stream's reader falls behind.

| Case | Drop notices per run | Result |
|---|---|---|
| 80,000 files created and deleted **outside** every watched folder (5 candidates, 2 runs each) | 0 | nothing missed by any candidate |
| The same **inside** the tree of a shared stream: chokidar3-keeper | 77 to 86 | missed 61 creates, 11 edits, 113 renames of 400 each |
| ... parcel-shared | 24 to 75 | missed 200, 200, 400, 400 of 400; reports the error |
| ... hub-1stream | 62 to 82 | 0 missed of 1,600 |
| 40,000 writes and deletes in `node_modules` of the watched project: chokidar3-fsevents (old code) | 8 to 9 | 10 of 61 ticket edits missed (quiet); 8 of 68 earlier |
| ... chokidar3-prune | 7 to 8 | 8 of 64 missed (the stream still covers `node_modules`) |
| ... parcel | 3 to 4 | 29 of 63 missed |
| ... hub / hub-prune | 2 to 7 | 0 of 70 / 0 of 63 missed; 2.1 to 2.3 s / 0.5 to 0.65 s CPU for the rescans (chokidar: 0.2 s) |

chokidar 3 discards these notices (`fsevents-handler.js`, the
`FSEVENT_FLAG_MUST_SCAN_SUBDIRS` line). In one run under heavy machine load
`chokidar3-keeper` also lost 587 renames and 358 deletions of 1,200 with no
flood in its tree; two reruns on a quiet machine lost nothing. The same
happened once to `chokidar3-hybrid` (table above). The cause of those two
runs is not confirmed; a reader starved of CPU would produce the same drop
notices.

### The shipped backends (MDT-301, `mdt-chokidar` before, `mdt-shared-stream` after)

`results/macos-mdt301-quiet.jsonl`, two runs each, load average 11 to 19 on
10 cores (another workload was running; the machine was not idle). Missed is
over all four kinds of change. p95 is the slowest kind.

| Scenario | Backend | Missed | Start-up | Memory | Open files | Streams | p95 |
|---|---|---|---|---|---|---|---|
| 100 projects | chokidar | 0/800 | 85 to 105 ms | +12.5 to 12.8 MB | 1,599 | 100 | 211 to 292 ms |
| 100 projects | shared stream | 0/800 | 41 to 49 ms | -0.8 to +5.5 MB | 13 | 1 | 211 to 212 ms |
| 1,200 projects | chokidar | 2,752/4,800 per run | 1.3 to 1.4 s | +135 MB | 19,199 | 1,200 asked | n/a |
| 1,200 projects | shared stream | 0/9,600 | 157 to 193 ms | +40 to 41 MB | 13 | 1 | 224 to 239 ms |
| 10,000 files | chokidar | 0/400 | 200 ms | +16 MB | 13 | 1 | 210 to 212 ms |
| 10,000 files | shared stream | 0/400 | 114 to 119 ms | +13 MB | 14 | 1 | 209 to 214 ms |
| 50,000 files | chokidar | 0/400 | 817 to 843 ms | +67 to 70 MB | 13 | 1 | 218 to 283 ms |
| 50,000 files | shared stream | 0/400 | 597 to 606 ms | +60 MB | 14 | 1 | 210 to 217 ms |
| 10,000 files + node_modules | chokidar | 0/400 | 1.4 s | +55 to 57 MB | 13 | 1 | 222 to 276 ms |
| 10,000 files + node_modules | shared stream | 0/400 | 538 to 570 ms | +21 MB | 14 | 1 | 222 to 229 ms |
| churn (watchers added and removed) | chokidar | 0/1,600 | | | | 350 | 219 to 245 ms |
| churn (watchers added and removed) | shared stream | 0/1,600 | | | | 1 | 211 to 214 ms |

Idle CPU was 0 to 0.2% for both. The chokidar row for 1,200 projects is from
`results/macos-mdt301.jsonl` (load 11, two runs): 688 of 1,200 projects
delivered nothing, for every kind of change.

During the burst of 20,000 writes into `node_modules`, with edits to watched
files made at the same time:

| Backend | Edits missed | Edit p95 | Watcher CPU |
|---|---|---|---|
| chokidar | 8/35 and 9/34 | 209 to 254 ms | 0.17 to 0.21 s |
| shared stream | 0/33 and 0/34 | 1.3 to 1.5 s | 1.5 to 1.6 s |

The system dropped events in every one of these bursts (6 to 13 notices). The
shared stream backend rescans after a drop notice, which is where its extra
CPU and delay come from; chokidar does not, and loses the edits.

At 1,200 projects one drop notice on the shared stream rescans every target
(1,200 rescans per notice).

`results/macos-mdt301.jsonl` holds earlier runs of the same suite at load 11
to 40. Its start-up and delay figures for the shared stream backend are
distorted by that load and are not used above.

### Linux (Docker Desktop VM, Node 22.20)

Limits in the VM: `max_user_watches` 1,048,576, `max_user_instances` 8,192,
`max_queued_events` 16,384. One process uses one inotify instance.

| Case | chokidar 3 | chokidar 4 | node-recursive | parcel |
|---|---|---|---|---|
| churn, missed (2 runs) | 0/1600 | 0/1600 | 0/1600 | 0/1600 |
| 1,200 projects: watches, memory | 6,000, +106 MB | 6,000, +97 MB | 6,000, +21 MB | 1,200, +8 MB |
| 10,000 files: watches, memory, start-up | 11,003, +111 MB, 1.1 s | 11,003, +63 MB, 0.8 s | 11,003, +24 MB, 0.14 s | 1,003, +4 MB, 0.04 s |
| + node_modules: watches, memory, start-up | 23,004, +291 MB, 4.5 s | 23,004, +88 MB, 4.1 s | 103,004, +151 MB, 1.2 s | 11,004, +35 MB, 0.4 s |
| + node_modules: CPU during the 40,000-write burst | 14 to 32 s | 2.9 s | 19 to 26 s | 0.6 s |
| chokidar 3 with node_modules and .git ignored | 11,003, +53 MB, 0.7 s, burst CPU 0.02 s | | | |

chokidar 3 and 4 hold one watch per directory and one per matching file.
Changes made on the macOS host in a bind-mounted folder reached `fs.watch`
and chokidar in the container (one create, edit, rename and delete).

### Not tested

- Linux at the inotify limit, older kernels with a limit of 8,192 or 65,536,
  and Linux outside the Docker Desktop VM.
- Whether the macOS pool of about 1,024 streams is per user or system-wide.
- chokidar 5 (same engine as 4), Windows, network file systems, other macOS
  and Node versions.
- `hub.mjs` is a prototype: no tests of its own, and it was not run inside
  the server.

Two rows in `results/` failed with ENOENT (`parcel` large, `node-recursive`
churn run 2): an early version of the runner deleted fixtures of a parallel
run. Both were rerun or are counted as one run above.
