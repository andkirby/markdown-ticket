#!/usr/bin/env node
/**
 * File-watching benchmark worker: runs ONE scenario with ONE watcher backend
 * in a fresh process and prints one JSON line. Started by run.mjs.
 *
 *   node --expose-gc scripts/watch-bench/worker.mjs '{"scenario":"settled","backend":"hub","projects":100}'
 *
 * Fixtures live under os.tmpdir() and are removed on exit. Nothing here reads
 * or writes the MDT config directory.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { createHub } from './hub.mjs'

const cfg = JSON.parse(process.argv[2] ?? '{}')
const here = path.dirname(new URL(import.meta.url).pathname)
const requires = [createRequire(path.join(here, '../../server/package.json'))]
if (process.env.WATCH_BENCH_DEPS)
  requires.push(createRequire(path.join(process.env.WATCH_BENCH_DEPS, 'package.json')))

function load(name) {
  for (const r of requires) {
    try {
      return r(name)
    }
    catch {}
  }
  throw new Error(`cannot load ${name}; set WATCH_BENCH_DEPS (see scripts/watch-bench/README.md)`)
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const now = () => performance.now()
const errors = []
const noteError = e => errors.length < 5 && errors.push(String(e?.message ?? e).slice(0, 200))
process.on('uncaughtException', noteError)
process.on('unhandledRejection', noteError)

// Directories no ticket or document lives in.
const PRUNE = /(?:^|[/\\])(?:node_modules|\.git)(?:[/\\]|$)/

// The options PathWatcherService passes to chokidar.
const OPTS = { ignoreInitial: true, persistent: true, followSymlinks: false, awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 100 } }

/** Every backend: add(id, dir, onEvent) resolves when ready; remove(id); close(). Watches dir/**\/*.md. */
function chokidar3(mode) {
  const chokidar = load('chokidar')
  const ws = new Map()
  const onFsEvents = new Set()
  return {
    add(id, dir, onEvent) {
      return new Promise((resolve) => {
        let opts = OPTS
        if (mode === 'fswatch' || (mode === 'hybrid' && onFsEvents.size >= 100))
          opts = { ...OPTS, useFsEvents: false, usePolling: false }
        else if (mode === 'hybrid-poll' && onFsEvents.size >= 100)
          opts = { ...OPTS, useFsEvents: false, usePolling: true, interval: cfg.pollMs ?? 1000, binaryInterval: cfg.pollMs ?? 1000 }
        else if (mode === 'ignore')
          opts = { ...OPTS, ignored: PRUNE }
        else if (mode === 'poll')
          opts = { ...OPTS, useFsEvents: false, usePolling: true, interval: cfg.pollMs ?? 1000, binaryInterval: cfg.pollMs ?? 1000 }
        else if (mode.startsWith('hybrid'))
          onFsEvents.add(id)
        const w = chokidar.watch(path.join(dir, '**/*.md'), opts)
        w.on('add', p => onEvent(p)).on('change', p => onEvent(p)).on('unlink', p => onEvent(p)).on('error', noteError).on('ready', resolve)
        ws.set(id, w)
      })
    },
    async remove(id) {
      const w = ws.get(id)
      ws.delete(id)
      await w?.close()
      onFsEvents.delete(id)
    },
    close: () => Promise.all([...ws.values()].map(w => w.close())),
  }
}

/**
 * chokidar 3 attaches a new watcher to an existing FSEvents stream when that
 * stream's directory is an ancestor. A cheap depth-0 "keeper" watcher on each
 * project root, ready before the project's real watchers, makes every watcher
 * of the project share one stream; chokidar itself replaces ten sibling roots
 * by one stream on their parent.
 */
function chokidar3Keeper() {
  const chokidar = load('chokidar')
  const ws = new Map()
  return {
    async add(id, dir, onEvent) {
      const projectRoot = path.resolve(dir, cfg.scenario === 'large' ? '.' : '../..')
      const keeper = chokidar.watch(projectRoot, { persistent: true, ignoreInitial: true, followSymlinks: false, depth: 0 })
      keeper.on('error', noteError)
      const entry = { keeper, w: undefined }
      ws.set(id, entry)
      await new Promise(resolve => keeper.on('ready', resolve))
      await new Promise((resolve) => {
        entry.w = chokidar.watch(path.join(dir, '**/*.md'), OPTS)
        entry.w.on('add', p => onEvent(p)).on('change', p => onEvent(p)).on('unlink', p => onEvent(p)).on('error', noteError).on('ready', resolve)
      })
    },
    async remove(id) {
      const entry = ws.get(id)
      ws.delete(id)
      await entry?.w?.close()
      await entry?.keeper.close()
    },
    close: () => Promise.all([...ws.values()].flatMap(e => [e.w?.close(), e.keeper.close()])),
  }
}

function chokidarNew(pkg) {
  const chokidar = load(pkg)
  const ws = new Map()
  return {
    add(id, dir, onEvent) {
      return new Promise((resolve) => {
        const w = chokidar.watch(dir, { ...OPTS, ignored: (p, stats) => Boolean(stats?.isFile()) && !p.endsWith('.md') })
        w.on('add', p => onEvent(p)).on('change', p => onEvent(p)).on('unlink', p => onEvent(p)).on('error', noteError).on('ready', resolve)
        ws.set(id, w)
      })
    },
    async remove(id) {
      const w = ws.get(id)
      ws.delete(id)
      await w?.close()
    },
    close: () => Promise.all([...ws.values()].map(w => w.close())),
  }
}

function nodeRecursive() {
  const ws = new Map()
  return {
    async add(id, dir, onEvent) {
      const w = fs.watch(dir, { recursive: true }, (_evt, name) => {
        if (name && name.endsWith('.md'))
          onEvent(path.join(dir, name))
      })
      w.on('error', noteError)
      ws.set(id, w)
    },
    async remove(id) {
      ws.get(id)?.close()
      ws.delete(id)
    },
    async close() {
      for (const w of ws.values()) w.close()
    },
  }
}

function fseventsPerRoot() {
  const fsevents = load('fsevents')
  const stops = new Map()
  return {
    async add(id, dir, onEvent) {
      stops.set(id, fsevents.watch(dir, (p) => {
        if (p.endsWith('.md'))
          onEvent(p)
      }))
    },
    async remove(id) {
      const stop = stops.get(id)
      stops.delete(id)
      await stop?.()
    },
    close: () => Promise.all([...stops.values()].map(stop => stop())),
  }
}

function parcel(shared, root) {
  const watcher = load('@parcel/watcher')
  const subs = new Map()
  const routes = new Map()
  let sharedSub
  const route = (p) => {
    for (let d = path.dirname(p); d.length >= root.length; d = path.dirname(d)) {
      const cb = routes.get(d)
      if (cb)
        return cb(p)
    }
  }
  return {
    async add(id, dir, onEvent) {
      if (shared) {
        routes.set(dir, onEvent)
        subs.set(id, dir)
        sharedSub ??= watcher.subscribe(root, (err, events) => {
          if (err)
            return noteError(err)
          for (const e of events) {
            if (e.path.endsWith('.md'))
              route(e.path)
          }
        })
        await sharedSub
        return
      }
      subs.set(id, await watcher.subscribe(dir, (err, events) => {
        if (err)
          return noteError(err)
        for (const e of events) {
          if (e.path.endsWith('.md'))
            onEvent(e.path)
        }
      }))
    },
    async remove(id) {
      const s = subs.get(id)
      subs.delete(id)
      if (shared)
        routes.delete(s)
      else
        await s?.unsubscribe()
    },
    async close() {
      if (shared)
        await (await sharedSub)?.unsubscribe()
      else
        await Promise.all([...subs.values()].map(s => s.unsubscribe()))
    },
  }
}

/** The proposed design: see hub.mjs. `maxStreams: 1` gives one stream over the shared ancestor. */
function hub(options) {
  const h = createHub({ ...options, load, onError: noteError })
  const handles = new Map()
  return {
    async add(id, dir, onEvent) {
      handles.set(id, await h.watch(dir, { match: p => p.endsWith('.md'), ignore: options.ignore, onEvent: (_type, p) => onEvent(p) }))
    },
    async remove(id) {
      const handle = handles.get(id)
      handles.delete(id)
      await handle?.close()
    },
    close: () => h.close(),
    stats: () => h.stats(),
  }
}

/**
 * A backend the server ships, loaded from its sources (MDT-301), so the
 * numbers describe the code that runs and not a prototype of it.
 */
async function shipped(file, exported) {
  const { tsImport } = load('tsx/esm/api')
  const module = await tsImport(path.join(here, '../../server/services/fileWatcher', file), import.meta.url)
  const backend = new module[exported]()
  const handles = new Map()
  return {
    add(id, dir, onEvent) {
      return new Promise((resolve) => {
        const handle = backend.watch({ path: dir, files: '**/*.md' })
        handles.set(id, handle)
        handle.on('add', onEvent).on('change', onEvent).on('unlink', onEvent).on('error', noteError).on('ready', resolve)
      })
    },
    async remove(id) {
      const handle = handles.get(id)
      handles.delete(id)
      await handle?.close()
    },
    close: () => backend.close(),
    stats: backend.stats ? () => backend.stats() : undefined,
  }
}

function makeBackend(name, root) {
  switch (name) {
    case 'mdt-shared-stream': return shipped('sharedStreamBackend.ts', 'SharedStreamWatchBackend')
    case 'mdt-chokidar': return shipped('chokidarBackend.ts', 'ChokidarWatchBackend')
    case 'chokidar3': // the platform default: FSEvents on macOS, inotify on Linux
    case 'chokidar3-fsevents': return chokidar3('fsevents')
    case 'chokidar3-hybrid': return chokidar3('hybrid')
    case 'chokidar3-fswatch': return chokidar3('fswatch')
    case 'chokidar3-hybrid-poll': return chokidar3('hybrid-poll')
    case 'chokidar3-poll': return chokidar3('poll')
    case 'chokidar3-keeper': return chokidar3Keeper()
    case 'chokidar3-prune': return chokidar3('ignore')
    case 'hub-prune': return hub({ maxStreams: cfg.maxStreams ?? 64, ignore: rel => PRUNE.test(rel) })
    case 'chokidar4': return chokidarNew('chokidar4')
    case 'chokidar5': return chokidarNew('chokidar5')
    case 'node-recursive': return nodeRecursive()
    case 'fsevents-per-root': return fseventsPerRoot()
    case 'parcel': return parcel(false, root)
    case 'parcel-shared': return parcel(true, root)
    case 'hub': return hub({ maxStreams: cfg.maxStreams ?? 64 })
    case 'hub-1stream': return hub({ maxStreams: 1 })
    case 'hub-noscan': return hub({ maxStreams: cfg.maxStreams ?? 64, track: false })
    default: throw new Error(`unknown backend ${name}`)
  }
}

// ---- measurement helpers -------------------------------------------------

function fdCount() {
  for (const dir of ['/proc/self/fd', '/dev/fd']) {
    try {
      return fs.readdirSync(dir).length
    }
    catch {}
  }
  return -1
}

/** Linux: inotify watches held by this process (0 elsewhere). */
function inotifyWatches() {
  let total = 0
  try {
    for (const fd of fs.readdirSync('/proc/self/fdinfo')) {
      try {
        total += fs.readFileSync(`/proc/self/fdinfo/${fd}`, 'utf8').split('\n').filter(l => l.startsWith('inotify ')).length
      }
      catch {}
    }
  }
  catch {}
  return total
}

function rssMB() {
  globalThis.gc?.()
  return Math.round(process.memoryUsage().rss / 1e5) / 10
}

async function cpuPercent(ms) {
  const c0 = process.cpuUsage()
  const t0 = now()
  await sleep(ms)
  const c = process.cpuUsage(c0)
  return Math.round((c.user + c.system) / 10 / (now() - t0) * 10) / 10
}

const load1 = () => Math.round(os.loadavg()[0] * 10) / 10

const seen = new Map()
function onEvent(p) {
  let list = seen.get(p)
  if (!list)
    seen.set(p, list = [])
  list.push(now())
}

function firstAfter(p, t0) {
  const list = seen.get(p)
  if (!list)
    return undefined
  for (const t of list) {
    if (t >= t0)
      return t
  }
  return undefined
}

/** Wait until every op is delivered or `deadlineMs` passes, then summarize. */
async function evaluate(ops, deadlineMs) {
  const end = now() + deadlineMs
  const delivered = op => op.paths.every(p => firstAfter(p, op.t0) !== undefined)
  while (now() < end && !ops.every(delivered))
    await sleep(50)
  const out = {}
  for (const kind of ['create', 'edit', 'rename', 'delete']) {
    const of = ops.filter(op => op.kind === kind)
    if (of.length === 0)
      continue
    const lat = of.filter(delivered).map(op => Math.max(...op.paths.map(p => firstAfter(p, op.t0))) - op.t0).sort((a, b) => a - b)
    const pct = q => lat.length ? Math.round(lat[Math.min(lat.length - 1, Math.floor(q * lat.length))]) : null
    out[kind] = { n: of.length, missed: of.length - lat.length, p50: pct(0.5), p95: pct(0.95), max: pct(1) }
  }
  return out
}

const OPS = {
  create(dir, tag) {
    const p = path.join(dir, `NEW-${tag}.md`)
    const t0 = now()
    fs.writeFileSync(p, '# new\n')
    return { kind: 'create', t0, paths: [p] }
  },
  edit(file) {
    const t0 = now()
    fs.appendFileSync(file, `edit ${t0}\n`)
    return { kind: 'edit', t0, paths: [file] }
  },
  rename(file, tag) {
    const to = path.join(path.dirname(file), `REN-${tag}.md`)
    const t0 = now()
    fs.renameSync(file, to)
    return { kind: 'rename', t0, paths: [file, to] }
  },
  delete(file) {
    const t0 = now()
    fs.unlinkSync(file)
    return { kind: 'delete', t0, paths: [file] }
  },
}

function makeProject(root, name, files = 4) {
  const dir = path.join(root, name, 'docs', 'CRs')
  fs.mkdirSync(dir, { recursive: true })
  for (let i = 0; i < files; i++)
    fs.writeFileSync(path.join(dir, `ABC-${String(i).padStart(3, '0')}.md`), '# t\n')
  return dir
}

/** macOS: a separate stream on the fixture root that counts "events were dropped, rescan" flags. */
const probe = { events: 0, mustScanSubDirs: 0, userDropped: 0, kernelDropped: 0 }
function startProbe(root) {
  if (process.platform !== 'darwin' || !cfg.probe)
    return
  probe.stop = load('fsevents').watch(root, (_p, flags) => {
    probe.events++
    if (flags & 0x1)
      probe.mustScanSubDirs++
    if (flags & 0x2)
      probe.userDropped++
    if (flags & 0x4)
      probe.kernelDropped++
  })
}

/** Another process creates and deletes `cfg.flood` files per round, outside the watched roots unless `cfg.floodInside`. */
function startFlood(root) {
  const dir = cfg.floodInside ? path.join(root, 'flood') : `${root}-flood`
  const child = spawn(process.execPath, ['-e', `
    const fs=require('fs'),path=require('path');const dir=${JSON.stringify(dir)};
    for(let r=0;r<${cfg.floodRounds ?? 4};r++){
      for(let i=0;i<${cfg.flood};i++){const d=path.join(dir,'d'+(i%200));if(i<200)fs.mkdirSync(d,{recursive:true});fs.writeFileSync(path.join(d,'f'+i+'.js'),'x')}
      fs.rmSync(dir,{recursive:true,force:true})}`], { stdio: 'ignore' })
  return new Promise(resolve => child.on('exit', resolve))
}

const withTimeout = (promise, ms) => Promise.race([promise.then(() => true), sleep(ms).then(() => false)])

// ---- scenarios -----------------------------------------------------------

/** Many projects, one watcher each. Measures cost and delivery after settling. */
async function settled(root, backend) {
  const P = cfg.projects ?? 100
  const dirs = Array.from({ length: P }, (_, i) => makeProject(root, `p${i}`))
  const base = { rss: rssMB(), fds: fdCount() }
  const t0 = now()
  const readies = []
  for (let i = 0; i < P; i++) {
    readies.push(backend.add(`p${i}`, dirs[i], onEvent))
    if (cfg.gapMs)
      await sleep(cfg.gapMs)
  }
  const readyCount = (await Promise.all(readies.map(r => withTimeout(r, 120_000)))).filter(Boolean).length
  const startupMs = Math.round(now() - t0)
  await sleep(3000)
  const res = { readyCount, startupMs, rssDeltaMB: Math.round((rssMB() - base.rss) * 10) / 10, fds: fdCount() - base.fds, inotify: inotifyWatches(), idleCpuPct: await cpuPercent(5000) }
  startProbe(root)
  const t1 = now()
  const flood = cfg.flood ? startFlood(root) : undefined
  if (flood)
    await sleep(500)
  const ops = []
  for (const kind of ['create', 'edit', 'rename', 'delete']) {
    for (let i = 0; i < P; i++) {
      ops.push(kind === 'create' ? OPS.create(dirs[i], 's') : OPS[kind](path.join(dirs[i], `ABC-00${['edit', 'rename', 'delete'].indexOf(kind)}.md`), 's'))
      if (i % 20 === 19)
        await sleep(1)
    }
    await sleep(1500)
  }
  if (flood) {
    res.opsDoneBeforeFloodEnd = !(await Promise.race([flood.then(() => true), Promise.resolve(false)]))
    await flood
    res.floodMs = Math.round(now() - t1)
  }
  res.ops = await evaluate(ops, 10_000)
  if (cfg.probe)
    res.probe = { ...probe, stop: undefined }
  return res
}

/** Settled projects receive changes WHILE other watchers are added and removed. */
async function churn(root, backend) {
  const S = cfg.settled ?? 200
  const dirs = Array.from({ length: S }, (_, i) => makeProject(root, `s${i}`))
  const extra = Array.from({ length: cfg.churnPool ?? 400 }, (_, i) => makeProject(root, `c${i}`, 1))
  await Promise.all(dirs.map((d, i) => backend.add(`s${i}`, d, onEvent)))
  await sleep(3000)

  const churnState = { running: true }
  let added = 0
  let removed = 0
  const live = []
  const churning = (async () => {
    while (churnState.running) {
      const i = added++ % extra.length
      const id = `c${added}`
      // A removed watcher's directory is reused later; wait for its close first.
      const ready = backend.add(id, extra[i], () => {}).catch(noteError)
      live.push({ id, ready })
      if (live.length > (cfg.churnLive ?? 150)) {
        const old = live.shift()
        removed++
        void old.ready.then(() => backend.remove(old.id)).catch(noteError)
      }
      await sleep(cfg.churnGapMs ?? 15)
    }
  })()

  const ops = []
  for (let i = 0; i < S; i++) {
    ops.push(OPS.create(dirs[i], 'c'))
    ops.push(OPS.edit(path.join(dirs[i], 'ABC-000.md')))
    ops.push(OPS.rename(path.join(dirs[i], 'ABC-001.md'), 'c'))
    ops.push(OPS.delete(path.join(dirs[i], 'ABC-002.md')))
    await sleep(cfg.opGapMs ?? 25)
  }
  await sleep(500)
  churnState.running = false
  await churning
  return { settled: S, watchersAdded: added, watchersRemoved: removed, ops: await evaluate(ops, 10_000) }
}

/** One big project: `files` markdown files, optionally a node_modules tree, watched from its root like a worktree. */
async function large(root, backend) {
  const F = cfg.files ?? 1000
  const proj = path.join(root, 'proj')
  const tickets = path.join(proj, 'docs', 'CRs')
  const mdFiles = []
  for (let i = 0; i < F / 10; i++) {
    const dir = path.join(tickets, `ABC-${i}`)
    fs.mkdirSync(dir, { recursive: true })
    for (let j = 0; j < 10; j++) {
      const f = path.join(dir, j === 0 ? `ABC-${i}.md` : `doc${j}.md`)
      fs.writeFileSync(f, '# t\n')
      mdFiles.push(f)
    }
  }
  const nmDirs = []
  if (cfg.nodeModules) {
    // cfg.nodeModules packages, each: 5 directories, 40 js files, 1 README.md
    for (let k = 0; k < cfg.nodeModules; k++) {
      for (const sub of ['', 'lib', 'lib/a', 'lib/b', 'dist']) {
        const dir = path.join(proj, 'node_modules', `pkg${k}`, sub)
        fs.mkdirSync(dir, { recursive: true })
        nmDirs.push(dir)
        for (let j = 0; j < 8; j++)
          fs.writeFileSync(path.join(dir, `f${j}.js`), 'x')
      }
      fs.writeFileSync(path.join(proj, 'node_modules', `pkg${k}`, 'README.md'), '# r\n')
    }
  }
  const tWalk = now()
  const entries = fs.readdirSync(proj, { recursive: true }).length
  const walkMs = Math.round(now() - tWalk)

  const base = { rss: rssMB(), fds: fdCount() }
  const t0 = now()
  const ready = await withTimeout(backend.add('big', proj, onEvent), 300_000)
  const startupMs = Math.round(now() - t0)
  await sleep(3000)
  const res = { entries, walkMs, ready, startupMs, rssDeltaMB: Math.round((rssMB() - base.rss) * 10) / 10, fds: fdCount() - base.fds, inotify: inotifyWatches(), idleCpuPct: await cpuPercent(5000) }

  const ops = []
  const pick = i => mdFiles[Math.floor(i * mdFiles.length / 50 / 10) * 10]
  for (let i = 0; i < 50; i++) {
    const dir = path.dirname(pick(i))
    ops.push(OPS.create(dir, 'l'))
    ops.push(OPS.edit(path.join(dir, 'doc1.md')))
    ops.push(OPS.rename(path.join(dir, 'doc2.md'), 'l'))
    ops.push(OPS.delete(path.join(dir, 'doc3.md')))
    await sleep(10)
  }
  res.ops = await evaluate(ops, 15_000)

  startProbe(root)
  if (cfg.nodeModules) {
    // An install-like burst of non-markdown writes from another process,
    // with ticket edits going on at the same time.
    const c0 = process.cpuUsage()
    const tN = now()
    const child = spawn(process.execPath, ['-e', `
      const fs=require('fs'),path=require('path');const dirs=${JSON.stringify(nmDirs.slice(0, 500))};
      for(let r=0;r<${cfg.noiseRounds ?? 20};r++)for(const d of dirs){const f=path.join(d,'noise'+r+'.js');fs.writeFileSync(f,'x')}
      for(let r=0;r<${cfg.noiseRounds ?? 20};r++)for(const d of dirs){fs.unlinkSync(path.join(d,'noise'+r+'.js'))}`], { stdio: 'ignore' })
    const done = new Promise(resolve => child.on('exit', resolve))
    const noiseOps = []
    const burst = { finished: false }
    void done.then(() => burst.finished = true)
    for (let i = 0; !burst.finished && i < 200; i++) {
      noiseOps.push(OPS.edit(pick(i % 50)))
      await sleep(50)
    }
    await done
    const noiseMs = now() - tN
    const noise = await evaluate(noiseOps, 15_000)
    await sleep(1000)
    const c = process.cpuUsage(c0)
    if (cfg.probe)
      res.probe = { ...probe, stop: undefined }
    res.noise = { writes: 500 * (cfg.noiseRounds ?? 20) * 2, wallMs: Math.round(noiseMs), watcherCpuMs: Math.round((c.user + c.system) / 1000), edit: noise.edit }
  }
  return res
}

// ".noindex" keeps Spotlight from indexing the fixtures and adding load.
const parent = path.join(os.tmpdir(), 'mdt-watch-bench.noindex')
fs.mkdirSync(parent, { recursive: true })
const root = fs.realpathSync(process.env.WATCH_BENCH_ROOT ?? fs.mkdtempSync(path.join(parent, 'run-')))
const result = { ...cfg, platform: process.platform, node: process.version, loadStart: load1() }
let backend
try {
  backend = await makeBackend(cfg.backend, root)
  const scenario = { settled, churn, large }[cfg.scenario]
  Object.assign(result, await scenario(root, backend))
  if (backend.stats)
    result.hub = backend.stats()
}
catch (e) {
  result.failed = String(e?.stack ?? e).slice(0, 400)
}
result.loadEnd = load1()
if (errors.length)
  result.errors = errors
console.log(JSON.stringify(result))
await withTimeout(Promise.resolve(backend?.close()).catch(() => {}), 30_000)
fs.rmSync(root, { recursive: true, force: true })
process.exit(0)
