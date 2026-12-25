#!/usr/bin/env node
/**
 * File-watching benchmark runner: runs a suite of worker.mjs scenarios one at
 * a time, each in a fresh process, and appends one JSON line per run.
 *
 *   node scripts/watch-bench/run.mjs <suite> [--out results.jsonl] [--repeat 2] [--only backend,backend] [--max-load 15] [--max-wait 180]
 *
 * Suites: settled, churn, large, flood, linux, mdt301, custom. See README.md in this directory.
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'

const args = process.argv.slice(2)
const flag = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback)
const suite = args[0]
const out = flag('--out', path.join(os.tmpdir(), `watch-bench-${suite}.jsonl`))
const repeat = Number(flag('--repeat', 2))
const only = flag('--only')?.split(',')
const maxLoad = Number(flag('--max-load', 15))
const maxWaitS = Number(flag('--max-wait', 180))
const parent = path.join(os.tmpdir(), 'mdt-watch-bench.noindex')
const worker = path.join(path.dirname(new URL(import.meta.url).pathname), 'worker.mjs')

// One FSEvents stream per watcher: never run these above 600 watchers, because
// the streams come out of a pool shared with every other app on the machine.
const PER_WATCHER_STREAMS = ['chokidar3-fsevents', 'fsevents-per-root', 'parcel']
const SHARED = ['chokidar3-hybrid', 'chokidar3-hybrid-poll', 'chokidar3-keeper', 'chokidar3-fswatch', 'chokidar4', 'node-recursive', 'parcel-shared', 'hub', 'hub-1stream']

const suites = {
  settled: () => [
    ...[...PER_WATCHER_STREAMS, ...SHARED].flatMap(backend => [100, 600].map(projects => ({ scenario: 'settled', backend, projects }))),
    ...SHARED.map(backend => ({ scenario: 'settled', backend, projects: 1200 })),
    // Created gradually, chokidar's own guard switches to polling at 128 streams.
    { scenario: 'settled', backend: 'chokidar3-fsevents', projects: 600, gapMs: 20 },
  ],
  // MDT-301: the backends the server ships. `mdt-chokidar` is what ran on
  // macOS before, `mdt-shared-stream` is what runs now.
  mdt301: () => ['mdt-chokidar', 'mdt-shared-stream'].flatMap(backend => [
    { scenario: 'settled', backend, projects: 100 },
    { scenario: 'settled', backend, projects: 1200 },
    { scenario: 'large', backend, files: 10_000 },
    { scenario: 'large', backend, files: 50_000 },
    { scenario: 'large', backend, files: 10_000, nodeModules: 2000, probe: true },
    { scenario: 'churn', backend },
    { scenario: 'settled', backend, projects: 200, flood: 20_000, floodInside: true, probe: true },
  ]),
  churn: () => [
    ...[...PER_WATCHER_STREAMS, ...SHARED].map(backend => ({ scenario: 'churn', backend })),
    { scenario: 'churn', backend: 'hub', maxStreams: 16 },
  ],
  large: () => ['chokidar3-fsevents', 'chokidar3-keeper', 'chokidar3-poll', 'chokidar3-fswatch', 'chokidar4', 'node-recursive', 'parcel', 'hub', 'hub-noscan'].flatMap(backend => [
    { scenario: 'large', backend, files: 1000 },
    { scenario: 'large', backend, files: 10_000 },
    { scenario: 'large', backend, files: 50_000 },
    { scenario: 'large', backend, files: 10_000, nodeModules: 2000, probe: true },
  ]).concat(['hub-prune', 'chokidar3-prune'].map(backend => ({ scenario: 'large', backend, files: 10_000, nodeModules: 2000, probe: true }))),
  // 200 settled projects while another process creates and deletes 80,000
  // files: outside every watched folder, then inside the shared ancestor.
  flood: () => [
    ...['chokidar3-fsevents', 'chokidar3-hybrid-poll', 'chokidar3-keeper', 'parcel', 'hub'].map(backend => ({ scenario: 'settled', backend, projects: 200, flood: 20_000, probe: true })),
    ...['chokidar3-keeper', 'parcel-shared', 'hub-1stream'].map(backend => ({ scenario: 'settled', backend, projects: 200, flood: 20_000, floodInside: true, probe: true })),
  ],
  linux: () => ['chokidar3', 'chokidar4', 'node-recursive', 'parcel', 'parcel-shared'].flatMap(backend => [
    { scenario: 'settled', backend, projects: 100 },
    { scenario: 'settled', backend, projects: 1200 },
    { scenario: 'churn', backend },
    { scenario: 'large', backend, files: 10_000 },
    { scenario: 'large', backend, files: 10_000, nodeModules: 2000 },
  ]).concat([{ scenario: 'large', backend: 'chokidar3-prune', files: 10_000, nodeModules: 2000 }]),
}

// One-off configurations: run.mjs custom --cfg '[{"scenario":"churn","backend":"hub"}]'
if (suite === 'custom')
  suites.custom = () => JSON.parse(flag('--cfg', '[]'))

if (!suites[suite]) {
  console.error(`usage: run.mjs <${Object.keys(suites).join('|')}> [--out file] [--repeat n] [--only backends] [--max-load n] [--max-wait s]`)
  process.exit(2)
}

const sleepSync = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)

for (const cfg of suites[suite]().filter(c => !only || only.includes(c.backend))) {
  for (let run = 1; run <= repeat; run++) {
    // Wait (up to --max-wait seconds) for a quieter machine; the load is recorded either way.
    for (let waited = 0; os.loadavg()[0] > maxLoad && waited < maxWaitS; waited += 5)
      sleepSync(5000)
    // The runner owns the fixture directory, so a killed worker leaves nothing
    // behind and parallel runners never touch each other's files.
    fs.mkdirSync(parent, { recursive: true })
    const root = fs.mkdtempSync(path.join(parent, 'run-'))
    const child = spawnSync(process.execPath, ['--expose-gc', worker, JSON.stringify(cfg)], { encoding: 'utf8', timeout: 900_000, killSignal: 'SIGKILL', env: { ...process.env, WATCH_BENCH_ROOT: root } })
    fs.rmSync(root, { recursive: true, force: true })
    const line = child.stdout.trim().split('\n').pop() || JSON.stringify({ ...cfg, failed: `no output (${child.signal ?? child.status}) ${child.stderr.slice(-300)}` })
    fs.appendFileSync(out, `${JSON.stringify({ run, ...JSON.parse(line) })}\n`)
    console.log(line)
  }
}

try {
  fs.rmdirSync(parent) // only when no parallel runner still has fixtures in it
}
catch {}
console.error(`results appended to ${out}`)
