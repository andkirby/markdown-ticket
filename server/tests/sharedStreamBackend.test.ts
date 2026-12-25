import type { FsEventsModule } from '../services/fileWatcher/sharedStreamBackend'
/**
 * MDT-301: the shared stream backend with the system's event stream replaced
 * by one the test controls. Runs on every platform; the real stream is
 * covered by watchBackend.contract.test.ts and watchBackend.scale.macos.test.ts.
 */
import type { ResponseLike } from '../services/fileWatcher/SSEBroadcaster'
import type { WatchChange, WatchHandle } from '../services/fileWatcher/watchBackend'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals'
import FileWatcherService from '../services/fileWatcher/index'
import { compileFilesGlob, SharedStreamWatchBackend } from '../services/fileWatcher/sharedStreamBackend'

const MUST_SCAN_SUBDIRS = 0x1
const USER_DROPPED = 0x2
const ITEM_CREATED = 0x100
const ITEM_IS_FILE = 0x10000

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))

async function until(done: () => boolean, ms = 5000): Promise<void> {
  const deadline = Date.now() + ms
  while (!done() && Date.now() < deadline)
    await sleep(20)
}

/** A stream that reports only what the test sends. */
function controlledStreams() {
  const open = new Map<string, (file: string, flags: number) => void>()
  const fsevents: FsEventsModule = {
    watch: (root, handler) => {
      open.set(root, handler)
      return async () => {
        open.delete(root)
      }
    },
  }
  return {
    fsevents,
    roots: () => [...open.keys()],
    send: (file: string, flags: number) => open.forEach(handler => handler(file, flags)),
  }
}

const ready = (handle: WatchHandle) => new Promise<void>(resolve => handle.on('ready', resolve))

describe('shared stream backend with a controlled event stream', () => {
  let dir: string
  let streams: ReturnType<typeof controlledStreams>
  let backend: SharedStreamWatchBackend

  beforeEach(() => {
    dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'mdt-shared-stream-')))
    streams = controlledStreams()
    backend = new SharedStreamWatchBackend({ fsevents: streams.fsevents })
  })

  afterEach(async () => {
    await backend.close()
    fs.rmSync(dir, { recursive: true, force: true })
  })

  function changeFourFiles(): void {
    fs.writeFileSync(path.join(dir, 'created.md'), 'new')
    fs.writeFileSync(path.join(dir, 'edit.md'), 'after, and longer')
    fs.rmSync(path.join(dir, 'delete.md'))
    fs.renameSync(path.join(dir, 'rename.md'), path.join(dir, 'renamed.md'))
  }

  function seedThreeFiles(): void {
    for (const name of ['edit.md', 'delete.md', 'rename.md'])
      fs.writeFileSync(path.join(dir, name), 'before')
  }

  const sorted = (changes: WatchChange[]) => changes.map(change => `${change.type} ${path.relative(dir, change.path)}`).sort()
  const allFour = ['add created.md', 'add renamed.md', 'change edit.md', 'unlink delete.md', 'unlink rename.md']

  it('takes the kind of change from the file, not from the event (AC-3)', async () => {
    const seen: WatchChange[] = []
    const handle = backend.watch({ path: dir, files: '**/*.md' })
    for (const type of ['add', 'change', 'unlink'] as const)
      handle.on(type, file => seen.push({ type, path: file }))
    await ready(handle)

    // The event says "created" for a file that is gone again, and is repeated.
    fs.writeFileSync(path.join(dir, 'kept.md'), 'x')
    for (const name of ['kept.md', 'kept.md', 'never-there.md'])
      streams.send(path.join(dir, name), ITEM_CREATED | ITEM_IS_FILE)
    await until(() => seen.length > 0)
    await sleep(300)

    expect(sorted(seen)).toEqual(['add kept.md'])
  })

  it('compares a file that never stops changing after ten settle times at the latest', async () => {
    const seen: WatchChange[] = []
    const handle = backend.watch({ path: dir, files: '**/*.md' })
    handle.on('add', file => seen.push({ type: 'add', path: file }))
    await ready(handle)

    fs.writeFileSync(path.join(dir, 'busy.md'), 'x')
    const started = Date.now()
    while (seen.length === 0 && Date.now() - started < 4000) {
      streams.send(path.join(dir, 'busy.md'), ITEM_CREATED | ITEM_IS_FILE)
      await sleep(30)
    }

    expect(sorted(seen)).toEqual(['add busy.md'])
    expect(Date.now() - started).toBeLessThan(3000)
  })

  it('finds what changed when the system reports dropped events, without any other event (AC-3)', async () => {
    seedThreeFiles()
    const seen: WatchChange[] = []
    const handle = backend.watch({ path: dir, files: '**/*.md' })
    for (const type of ['add', 'change', 'unlink'] as const)
      handle.on(type, file => seen.push({ type, path: file }))
    await ready(handle)

    changeFourFiles()
    await sleep(300)
    expect(seen).toEqual([])

    streams.send(dir, MUST_SCAN_SUBDIRS | USER_DROPPED)
    await until(() => seen.length === 5)

    // No `resync` listener: each difference arrives as its own event.
    expect(sorted(seen)).toEqual(allFour)
    expect(backend.stats()).toMatchObject({ droppedEvents: 1, rescans: 1 })
  })

  it('reports a rescan after dropped events as one resync (AC-4)', async () => {
    seedThreeFiles()
    const single: WatchChange[] = []
    const resyncs: WatchChange[][] = []
    const handle = backend.watch({ path: dir, files: '**/*.md' })
    for (const type of ['add', 'change', 'unlink'] as const)
      handle.on(type, file => single.push({ type, path: file }))
    handle.on('resync', changes => resyncs.push(changes))
    await ready(handle)

    changeFourFiles()
    streams.send(dir, MUST_SCAN_SUBDIRS | USER_DROPPED)
    await until(() => resyncs.length > 0)
    await sleep(300)

    expect(resyncs.map(sorted)).toEqual([allFour])
    expect(single).toEqual([])
  })

  it('sends no resync when the rescan finds nothing', async () => {
    seedThreeFiles()
    const resyncs: WatchChange[][] = []
    const handle = backend.watch({ path: dir, files: '**/*.md' })
    handle.on('resync', changes => resyncs.push(changes))
    await ready(handle)

    streams.send(dir, MUST_SCAN_SUBDIRS | USER_DROPPED)
    await until(() => backend.stats().rescans === 1)

    expect(backend.stats()).toMatchObject({ droppedEvents: 1, rescans: 1 })
    expect(resyncs).toEqual([])
  })

  it('opens one stream for targets under a watched directory and merges past the limit (AC-5)', async () => {
    const small = new SharedStreamWatchBackend({ fsevents: streams.fsevents, maxStreams: 4, overlapMs: 50 })
    try {
      const handles: WatchHandle[] = []
      for (let i = 0; i < 20; i++) {
        fs.mkdirSync(path.join(dir, 'projects', `p${i}`, 'docs'), { recursive: true })
        handles.push(small.watch({ path: path.join(dir, 'projects', `p${i}`, 'docs'), files: '**/*.md' }))
      }
      await Promise.all(handles.map(ready))
      await sleep(150)
      expect(small.stats()).toMatchObject({ streams: 1, targets: 20 })
      expect(streams.roots()).toEqual([path.join(dir, 'projects')])

      // Still routed to the right target after the merge.
      const seen: string[] = []
      handles[7].on('add', file => seen.push(path.relative(dir, file)))
      fs.writeFileSync(path.join(dir, 'projects', 'p7', 'docs', 'a.md'), 'x')
      streams.send(path.join(dir, 'projects', 'p7', 'docs', 'a.md'), ITEM_CREATED | ITEM_IS_FILE)
      await until(() => seen.length > 0)
      expect(seen).toEqual(['projects/p7/docs/a.md'])

      await Promise.all(handles.map(handle => handle.close()))
      expect(small.stats()).toMatchObject({ streams: 0, targets: 0 })
      expect(streams.roots()).toEqual([])
    }
    finally {
      await small.close()
    }
  })

  it('hands every target to the fallback backend when fsevents cannot be loaded', async () => {
    const watched: unknown[] = []
    const fallbackHandle = { on: () => fallbackHandle, close: async () => {} }
    const without = new SharedStreamWatchBackend({
      fsevents: async () => { throw new Error('not installed') },
      fallback: {
        name: 'stub',
        stats: () => ({ backend: 'stub', targets: 1, streams: 1, droppedEvents: null, rescans: null }),
        watch: (target) => {
          watched.push(target)
          return fallbackHandle
        },
        close: async () => {},
      },
    })
    try {
      without.watch({ path: dir, files: '**/*.md' })
      await until(() => watched.length > 0)
      expect(watched).toEqual([{ path: dir, files: '**/*.md' }])
    }
    finally {
      await without.close()
    }
  })

  it('sends browsers one resync per project and clears the server cache per file (AC-4)', async () => {
    const tickets = path.join(dir, 'docs', 'CRs')
    fs.mkdirSync(tickets, { recursive: true })
    for (const name of ['MDT-001-edit.md', 'MDT-002-delete.md'])
      fs.writeFileSync(path.join(tickets, name), '---\ncode: MDT-001\n---\n# before')
    const service = new FileWatcherService(backend)
    const sent: Array<{ type: string, data: { projectId?: string } }> = []
    const invalidated: string[] = []
    const client: ResponseLike = {
      write: (chunk: string) => {
        sent.push(JSON.parse(chunk.replace(/^data: /, '')))
        return true
      },
      on: () => {},
      headersSent: true,
    }
    try {
      service.setFileInvoker({ invalidateFile: file => invalidated.push(path.basename(file)) })
      const watching = new Promise<void>(resolve => service.on('ready', () => resolve()))
      service.initMultiProjectWatcher([{ id: 'demo', path: path.join(tickets, '*.md'), projectRoot: dir, projectCode: 'MDT' }])
      await watching
      await service.addClient(client)

      fs.writeFileSync(path.join(tickets, 'MDT-001-edit.md'), '---\ncode: MDT-001\n---\n# after, and longer')
      fs.rmSync(path.join(tickets, 'MDT-002-delete.md'))
      fs.writeFileSync(path.join(tickets, 'MDT-003-new.md'), '---\ncode: MDT-003\n---\n# new')
      streams.send(dir, MUST_SCAN_SUBDIRS | USER_DROPPED)
      await until(() => sent.some(event => event.type === 'resync'))
      await sleep(500)

      expect(sent.filter(event => event.type !== 'heartbeat').map(event => `${event.type} ${event.data.projectId}`)).toEqual(['resync demo'])
      expect(invalidated.sort()).toEqual(['MDT-001-edit.md', 'MDT-002-delete.md', 'MDT-003-new.md'])
    }
    finally {
      await service.stop()
    }
  })
})

describe('compileFilesGlob', () => {
  it.each([
    ['**/*.md', 'a.md', true],
    ['**/*.md', 'a/b/c.md', true],
    ['**/*.md', 'a.mdx', false],
    ['**/*.md', '.hidden/.x.md', true],
    ['**/*.{md,html,htm}', 'a/page.htm', true],
    ['**/*.{md,html,htm}', 'a/page.html5', false],
    ['*.toml', 'p.toml', true],
    ['*.toml', 'a/p.toml', false],
    ['*/HEAD', 'feature/HEAD', true],
    ['*/HEAD', 'HEAD', false],
    ['*/HEAD', 'a/b/HEAD', false],
    ['*/HEAD', 'feature/HEADS', false],
  ])('%s against %s is %s', (glob, file, expected) => {
    expect(compileFilesGlob(glob).matches(file)).toBe(expected)
  })

  it('knows how deep a glob reaches', () => {
    expect(compileFilesGlob('**/*.md').depth).toBe(Number.POSITIVE_INFINITY)
    expect(compileFilesGlob('*.toml').depth).toBe(1)
    expect(compileFilesGlob('*/HEAD').depth).toBe(2)
  })
})
