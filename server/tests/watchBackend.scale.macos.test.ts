/**
 * MDT-301: the macOS backend under the conditions that broke its
 * predecessors. An earlier fallback passed every ordinary test and still lost
 * about one new file in five while watchers were being added, so these tests
 * change files during the churn and during the flood, not after.
 */
import type { FsEventsModule } from '../services/fileWatcher/sharedStreamBackend'
import type { WatchHandle } from '../services/fileWatcher/watchBackend'
import { execFile, spawn } from 'node:child_process'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import process from 'node:process'
import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { PathWatcherService } from '../services/fileWatcher/PathWatcherService'
import { SharedStreamWatchBackend } from '../services/fileWatcher/sharedStreamBackend'

const describeOnMac = process.platform === 'darwin' ? describe : describe.skip
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function until(done: () => boolean, ms: number): Promise<void> {
  const deadline = Date.now() + ms
  while (!done() && Date.now() < deadline)
    await sleep(25)
}

/** Events of one kind, as paths relative to `root`. */
function collect(handle: WatchHandle, root: string, into: Record<'add' | 'change' | 'unlink', Set<string>>): void {
  handle.on('add', file => into.add.add(path.relative(root, file)))
    .on('change', file => into.change.add(path.relative(root, file)))
    .on('unlink', file => into.unlink.add(path.relative(root, file)))
    .on('error', (error) => { throw error })
}

const ready = (handle: WatchHandle) => new Promise<void>(resolve => handle.on('ready', resolve))
const missing = (expected: string[], seen: Set<string>) => expected.filter(file => !seen.has(file))

interface BenchmarkResult { failed?: string, errors?: string[], ops: Record<string, { n: number, missed: number }> }

function missedPerKind(result: BenchmarkResult): Record<string, string> {
  expect({ failed: result.failed, errors: result.errors }).toEqual({})
  return Object.fromEntries(Object.entries(result.ops).map(([kind, { n, missed }]) => [kind, `${missed} of ${n} missed`]))
}

describeOnMac('shared stream backend at scale (macOS)', () => {
  jest.setTimeout(120_000)
  let root: string
  let backend: SharedStreamWatchBackend

  beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'mdt-watch-scale-'))
    backend = new SharedStreamWatchBackend()
  })

  afterEach(async () => {
    await backend.close()
    fs.rmSync(root, { recursive: true, force: true })
  })

  /** Run one scenario of scripts/watch-bench in its own process. It removes `root` when done. */
  async function runBenchmark(config: Record<string, unknown>): Promise<BenchmarkResult> {
    const worker = path.resolve(__dirname, '../../scripts/watch-bench/worker.mjs')
    const output = await new Promise<string>((resolve, reject) => {
      execFile(process.execPath, [worker, JSON.stringify(config)], {
        env: { ...process.env, WATCH_BENCH_ROOT: root },
        timeout: 100_000,
      }, (error, stdout) => error ? reject(error) : resolve(stdout))
    })
    return JSON.parse(output.trim().split('\n').pop()!) as BenchmarkResult
  }

  it('misses no create, edit, delete or rename while watchers are added and removed (AC-2)', async () => {
    const settled = 200
    const seen = { add: new Set<string>(), change: new Set<string>(), unlink: new Set<string>() }
    for (let i = 0; i < settled; i++) {
      const dir = path.join(root, `settled-${i}`, 'docs', 'CRs')
      fs.mkdirSync(dir, { recursive: true })
      for (const name of ['edit.md', 'delete.md', 'rename.md'])
        fs.writeFileSync(path.join(dir, name), 'before')
    }
    await Promise.all(Array.from({ length: settled }, (_, i) => {
      const handle = backend.watch({ path: path.join(root, `settled-${i}`, 'docs', 'CRs'), files: '**/*.md' })
      collect(handle, root, seen)
      return ready(handle)
    }))

    // Churn: a new watcher every 15 ms, at most 150 alive, each with a file
    // written right after watch() returns and before the watcher is ready.
    const churning = { on: true }
    const live: WatchHandle[] = []
    const firstFiles: string[] = []
    const churn = (async () => {
      for (let n = 0; churning.on; n++) {
        const dir = path.join(root, `churn-${n}`)
        fs.mkdirSync(dir)
        const handle = backend.watch({ path: dir, files: '**/*.md' })
        collect(handle, root, seen)
        fs.writeFileSync(path.join(dir, 'first.md'), 'x')
        firstFiles.push(`churn-${n}/first.md`)
        live.push(handle)
        if (live.length > 150)
          await live.shift()!.close()
        await sleep(15)
      }
    })()

    await sleep(300)
    for (let i = 0; i < settled; i++) {
      const dir = path.join(root, `settled-${i}`, 'docs', 'CRs')
      fs.writeFileSync(path.join(dir, 'created.md'), 'new')
      fs.writeFileSync(path.join(dir, 'edit.md'), 'after, and longer')
      fs.rmSync(path.join(dir, 'delete.md'))
      fs.renameSync(path.join(dir, 'rename.md'), path.join(dir, 'renamed.md'))
      // One project at a time, so the changes fall between watcher changes
      // instead of all landing in one pause of the churn.
      await sleep(25)
    }
    await sleep(500)
    churning.on = false
    await churn

    const each = (name: string) => Array.from({ length: settled }, (_, i) => `settled-${i}/docs/CRs/${name}`)
    const expected = {
      add: [...each('created.md'), ...each('renamed.md'), ...firstFiles],
      change: each('edit.md'),
      unlink: [...each('delete.md'), ...each('rename.md')],
    }
    await until(() => missing(expected.add, seen.add).length + missing(expected.change, seen.change).length + missing(expected.unlink, seen.unlink).length === 0, 20_000)

    expect(firstFiles.length).toBeGreaterThan(20)
    expect({
      creates: missing([...each('created.md'), ...firstFiles], seen.add),
      edits: missing(expected.change, seen.change),
      deletes: missing(each('delete.md'), seen.unlink),
      renames: [...missing(each('rename.md'), seen.unlink), ...missing(each('renamed.md'), seen.add)],
    }).toEqual({ creates: [], edits: [], deletes: [], renames: [] })
  })

  // The benchmark harness is the one that caught the earlier fallbacks: on the
  // same machine it reports 79 of 200 creates and renames missed for chokidar
  // on fs.watch, and 43 of 200 for FSEvents with an fs.watch overflow. The
  // test above did not catch them when pointed at those fallbacks, so this
  // one runs the harness itself against the shipped backend.
  it('passes the benchmark churn scenario that the fs.watch fallbacks fail (AC-2)', async () => {
    const result = await runBenchmark({ scenario: 'churn', backend: 'mdt-shared-stream' })
    expect(missedPerKind(result)).toEqual({
      create: '0 of 200 missed',
      edit: '0 of 200 missed',
      rename: '0 of 200 missed',
      delete: '0 of 200 missed',
    })
  })

  // 80,000 creations and deletions beside 200 watched projects, under the one
  // stream they share. On the development machine the system reported dropped
  // events 7 to 36 times per run; whether it does is up to the system, so the
  // count is not asserted. The same scenario lost 61 creates and 113 renames
  // of 400 with a shared chokidar watcher.
  it('passes the benchmark flood scenario (AC-3)', async () => {
    const result = await runBenchmark({ scenario: 'settled', backend: 'mdt-shared-stream', projects: 200, flood: 20_000, floodInside: true })
    expect(missedPerKind(result)).toEqual({
      create: '0 of 200 missed',
      edit: '0 of 200 missed',
      rename: '0 of 200 missed',
      delete: '0 of 200 missed',
    })
  })

  it('reports every final file state after a flood of changes (AC-3)', async () => {
    const tickets = 300
    const dir = path.join(root, 'project')
    fs.mkdirSync(path.join(dir, 'docs'), { recursive: true })
    for (let i = 0; i < tickets; i++)
      fs.writeFileSync(path.join(dir, 'docs', `T-${i}.md`), 'before')

    // The model a client would hold: which files exist, and when it last heard of each.
    const heard = new Map<string, number>()
    const present = new Set<string>(Array.from({ length: tickets }, (_, i) => `docs/T-${i}.md`))
    const handle = backend.watch({ path: dir, files: '**/*.md' })
    handle.on('add', (file) => {
      present.add(path.relative(dir, file))
      heard.set(path.relative(dir, file), Date.now())
    }).on('change', file => heard.set(path.relative(dir, file), Date.now())).on('unlink', (file) => {
      present.delete(path.relative(dir, file))
      heard.set(path.relative(dir, file), Date.now())
    })
    await ready(handle)

    // 80,000 file creations and deletions in the watched tree from another
    // process, so the stream has far more to deliver than the tickets.
    const flood = spawn(process.execPath, ['-e', `
      const fs = require('node:fs'); const path = require('node:path')
      for (let round = 0; round < 2; round++) {
        const dir = path.join(process.argv[1], 'noise-' + round)
        for (let d = 0; d < 200; d++) {
          fs.mkdirSync(path.join(dir, 'pkg-' + d), { recursive: true })
          for (let f = 0; f < 100; f++) fs.writeFileSync(path.join(dir, 'pkg-' + d, f + '.js'), 'x')
        }
        fs.rmSync(dir, { recursive: true })
      }`, dir], { stdio: 'ignore' })
    const flooded = new Promise(resolve => flood.on('exit', resolve))

    for (let round = 0; round < 4; round++) {
      for (let i = 0; i < tickets; i++) {
        const file = path.join(dir, 'docs', `T-${i}.md`)
        if (i % 3 === 0)
          fs.writeFileSync(file, `edit ${round}, and longer`)
        else if (i % 3 === 1 && round === 3)
          fs.rmSync(file)
        else if (i % 3 === 2 && round === 3)
          fs.renameSync(file, path.join(dir, 'docs', `T-${i}-renamed.md`))
        if (round === 3 && i % 3 === 0)
          fs.writeFileSync(path.join(dir, 'docs', `N-${i}.md`), 'new')
      }
      await sleep(150)
    }
    await flooded

    const onDisk = () => fs.readdirSync(path.join(dir, 'docs')).map(name => `docs/${name}`).sort()
    const stale = () => onDisk().filter((file) => {
      const changedAt = fs.statSync(path.join(dir, file)).mtimeMs
      return file.startsWith('docs/T-') && !file.includes('renamed') && (heard.get(file) ?? 0) < Math.floor(changedAt)
    })
    await until(() => [...present].sort().join() === onDisk().join() && stale().length === 0, 30_000)

    expect([...present].sort()).toEqual(onDisk())
    expect(stale()).toEqual([])
  })

  it('finds what changed when the system reports dropped events, without any other event (AC-3)', async () => {
    // A stream that never reports anything by itself.
    const handlers: Array<(file: string, flags: number) => void> = []
    const silent: FsEventsModule = {
      watch: (_root, handler) => {
        handlers.push(handler)
        return async () => {}
      },
    }
    const deaf = new SharedStreamWatchBackend({ fsevents: silent })
    try {
      const dir = fs.realpathSync(root)
      for (const name of ['edit.md', 'delete.md', 'rename.md'])
        fs.writeFileSync(path.join(dir, name), 'before')
      const seen = { add: new Set<string>(), change: new Set<string>(), unlink: new Set<string>() }
      const handle = deaf.watch({ path: dir, files: '**/*.md' })
      collect(handle, dir, seen)
      await ready(handle)

      fs.writeFileSync(path.join(dir, 'created.md'), 'new')
      fs.writeFileSync(path.join(dir, 'edit.md'), 'after, and longer')
      fs.rmSync(path.join(dir, 'delete.md'))
      fs.renameSync(path.join(dir, 'rename.md'), path.join(dir, 'renamed.md'))
      await sleep(400)
      expect([...seen.add, ...seen.change, ...seen.unlink]).toEqual([])

      const MUST_SCAN_SUBDIRS = 0x1
      const USER_DROPPED = 0x2
      for (const handler of handlers)
        handler(dir, MUST_SCAN_SUBDIRS | USER_DROPPED)
      await until(() => seen.add.size === 2 && seen.change.size === 1 && seen.unlink.size === 2, 5000)

      expect({ add: [...seen.add].sort(), change: [...seen.change], unlink: [...seen.unlink].sort() })
        .toEqual({ add: ['created.md', 'renamed.md'], change: ['edit.md'], unlink: ['delete.md', 'rename.md'] })
      expect(deaf.stats()).toMatchObject({ dropped: 1, rescans: 1 })
    }
    finally {
      await deaf.close()
    }
  })

  it('delivers updates for 1,200 projects through a bounded number of streams (AC-1, AC-5)', async () => {
    const projects = 1200
    const service = new PathWatcherService(backend)
    const changed = new Set<string>()
    const errors: unknown[] = []
    let readyCount = 0
    service.on('file-change', (event: { projectId: string, eventType: string }) => {
      if (event.eventType === 'add')
        changed.add(event.projectId)
    })
    service.on('error', error => errors.push(error))
    service.on('ready', () => readyCount++)
    try {
      for (let i = 0; i < projects; i++)
        fs.mkdirSync(path.join(root, `p${i}`, 'docs', 'CRs'), { recursive: true })
      service.initMultiProjectWatcher(Array.from({ length: projects }, (_, i) => ({
        id: `p${i}`,
        path: path.join(root, `p${i}`, 'docs', 'CRs', '*.md'),
        projectRoot: path.join(root, `p${i}`),
        projectCode: 'MDT',
      })))
      const streamsAt100 = await (async () => {
        await until(() => readyCount >= 100, 30_000)
        return backend.stats().streams
      })()
      await until(() => readyCount === projects, 60_000)
      expect(readyCount).toBe(projects)

      for (let i = 0; i < projects; i++)
        fs.writeFileSync(path.join(root, `p${i}`, 'docs', 'CRs', 'MDT-001-first.md'), '# first')
      await until(() => changed.size === projects, 30_000)

      expect(Array.from({ length: projects }, (_, i) => `p${i}`).filter(id => !changed.has(id))).toEqual([])
      expect(errors).toEqual([])
      // Overlapping streams from merges are gone after a second.
      await sleep(1200)
      const { streams, targets } = backend.stats()
      expect(targets).toBe(projects)
      expect(streams).toBeLessThanOrEqual(64)
      expect(streamsAt100).toBeLessThanOrEqual(2 * 64)
    }
    finally {
      await service.stop()
    }
  })
})
