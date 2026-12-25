/**
 * macOS watch backend (MDT-301): a small pool of FSEvents streams shared by
 * every watched target.
 *
 * Why not one watcher per target: macOS delivers events to at most 512 streams
 * per process and shares a pool of about 1,024 between processes. Past that a
 * stream opens without error and stays silent. The measurements are in
 * scripts/watch-bench/README.md.
 *
 * How it works:
 * - A target attaches to a stream whose root is its directory or an ancestor.
 *   Attaching changes nothing in the OS, so adding or removing a target cannot
 *   make another target lose events.
 * - A stream opens only when none covers the directory. Above `maxStreams` the
 *   two roots with the deepest common ancestor are replaced by one stream on
 *   that ancestor. Old and new streams overlap for `overlapMs`.
 * - Events are derived from state, not taken from the OS. Each target keeps a
 *   signature per matching file, read once at start. An OS event only says
 *   "look at this path"; add, change or unlink comes from comparing a fresh
 *   stat with the signature. Duplicate, late or merged OS events are harmless.
 * - When the OS reports dropped events, or a directory appears, moves or goes
 *   away, the affected subtree is compared again. Nothing is lost, only late.
 *   What a rescan after dropped events finds is reported as one `resync`.
 */
import type { WatchBackend, WatchBackendStats, WatchChange, WatchFileEvent, WatchHandle, WatchTarget } from './watchBackend.js'
import { EventEmitter } from 'node:events'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import process from 'node:process'
import { ChokidarWatchBackend } from './chokidarBackend.js'

/** The part of the `fsevents` module this backend uses. */
export interface FsEventsModule {
  watch: (path: string, handler: (path: string, flags: number) => void) => () => Promise<void>
}

export interface SharedStreamOptions {
  /** The `fsevents` module, or a loader for it. Default: load the installed module. */
  fsevents?: FsEventsModule | (() => Promise<FsEventsModule>)
  /** Used for every target when `fsevents` cannot be loaded. Default: chokidar. */
  fallback?: WatchBackend
  /** Streams to keep open before roots are merged. */
  maxStreams?: number
  /** Quiet time after the last OS event for a path before it is compared. */
  settleMs?: number
  /** How long a replaced stream keeps running beside its replacement. */
  overlapMs?: number
  /** Shortest pause between two rescans that were caused by dropped events. */
  dropRescanGapMs?: number
}

// FSEventStreamEventFlags
const MUST_SCAN_SUBDIRS = 0x1
const USER_DROPPED = 0x2
const KERNEL_DROPPED = 0x4
const HISTORY_DONE = 0x10
const ROOT_CHANGED = 0x20
const ITEM_IS_DIR = 0x20000
const DROPPED = MUST_SCAN_SUBDIRS | USER_DROPPED | KERNEL_DROPPED

/** A merged stream may not sit closer to the filesystem root than this. */
const MIN_ANCESTOR_DEPTH = 2
/** A path that keeps changing is compared after at most this many settle times. */
const MAX_SETTLE_FACTOR = 10
/** More pending rescan directories than this collapse into one rescan of the target. */
const MAX_RESCAN_DIRS = 1000
/** File system calls in flight across all targets. */
const MAX_FS_CALLS = 64

type Timer = ReturnType<typeof setTimeout>

interface Stream {
  root: string
  stop: () => Promise<void>
  byDir: Map<string, Set<Subscription>>
  /** Directories strictly above a subscribed directory, with how many subscriptions sit below. */
  above: Map<string, number>
}

const isUnder = (p: string, root: string): boolean => p === root || root === '/' || p.startsWith(`${root}/`)
const depthOf = (p: string): number => p.split('/').filter(Boolean).length
const stripTrailingSlash = (p: string): string => p.length > 1 ? p.replace(/\/+$/, '') : p

function commonAncestor(a: string, b: string): string {
  const as = a.split('/')
  const bs = b.split('/')
  let i = 0
  while (i < as.length && i < bs.length && as[i] === bs[i])
    i++
  return as.slice(0, i).join('/') || '/'
}

/** The real path of a directory that may not exist yet: the nearest existing ancestor is resolved. */
function resolveReal(dir: string): string {
  let current = path.resolve(dir)
  let rest = ''
  for (;;) {
    try {
      return path.join(fs.realpathSync.native(current), rest)
    }
    catch {
      const parent = path.dirname(current)
      if (parent === current)
        return path.join(current, rest)
      rest = path.join(path.basename(current), rest)
      current = parent
    }
  }
}

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Compile the glob syntax described on `WatchTarget.files`. */
export function compileFilesGlob(files: string): { matches: (relative: string) => boolean, depth: number } {
  const segments = files.split('/')
  const anyDepth = segments[0] === '**'
  const rest = anyDepth ? segments.slice(1) : segments
  const body = rest.map(segment => segment.split(/(\*|\{[^}]*\})/).map((part) => {
    if (part === '*')
      return '[^/]*'
    if (part.startsWith('{') && part.endsWith('}'))
      return `(?:${part.slice(1, -1).split(',').map(escapeRegExp).join('|')})`
    return escapeRegExp(part)
  }).join('')).join('/')
  const pattern = new RegExp(`^${anyDepth ? '(?:.*/)?' : ''}${body}$`)
  return { matches: relative => pattern.test(relative), depth: anyDepth ? Number.POSITIVE_INFINITY : rest.length }
}

function isFsEventsModule(value: unknown): value is FsEventsModule {
  return typeof value === 'object' && value !== null && 'watch' in value && typeof value.watch === 'function'
}

async function loadInstalledFsEvents(): Promise<FsEventsModule> {
  // A variable keeps the compiler from resolving a module that is only
  // installed on macOS.
  const name = 'fsevents'
  const loaded: unknown = await import(name)
  if (isFsEventsModule(loaded))
    return loaded
  if (typeof loaded === 'object' && loaded !== null && 'default' in loaded && isFsEventsModule(loaded.default))
    return loaded.default
  throw new TypeError('fsevents does not export watch()')
}

/** One watched target: its known files and the comparison that turns OS hints into events. */
class Subscription extends EventEmitter implements WatchHandle {
  readonly streams = new Set<Stream>()
  closed = false
  private readonly known = new Map<string, string>()
  /** Known files at or below each directory, so a rescan can tell cheaply that nothing went away. */
  private readonly below = new Map<string, number>()
  /** Path -> when to compare it, and when the OS first mentioned it since the last comparison. */
  private readonly pending = new Map<string, { due: number, first: number }>()
  private readonly inFlight = new Map<string, Promise<void>>()
  private readonly rescanWanted = new Set<string>()
  private droppedWanted = false
  private lastDropRescan = 0
  private rescanning = false
  private flushTimer?: Timer
  private rescanTimer?: Timer
  private scanned: Promise<void> = Promise.resolve()
  private delegate?: WatchHandle
  /** Collects what a rescan after dropped events finds, to report it as one `resync`. */
  private batch?: WatchChange[]

  constructor(
    private readonly hub: SharedStreamWatchBackend,
    readonly target: WatchTarget,
    /** Directory as the caller named it; reported paths start with it. */
    private readonly given: string,
    /** The same directory with symlinks resolved; the OS reports paths below it. */
    readonly real: string,
    private readonly matches: (relative: string) => boolean,
    private readonly depth: number,
    /** Files found by the first scan count as new or edited when they are not older than this. */
    private readonly startedAt: number,
  ) {
    super()
  }

  wants(p: string): boolean {
    return isUnder(p, this.real) && p.length > this.real.length && this.matches(p.slice(this.real.length + 1))
  }

  /** First scan: record what exists without reporting it. */
  start(): void {
    this.scanned = this.walk(this.real, true)
      .catch(error => this.fail(error))
      .then(() => {
        if (!this.closed)
          this.emit('ready')
      })
  }

  /** Hand the target to another backend's handle and relay its events. */
  adopt(handle: WatchHandle): void {
    this.delegate = handle
    handle.on('add', file => this.emit('add', file))
      .on('change', file => this.emit('change', file))
      .on('unlink', file => this.emit('unlink', file))
      .on('error', error => this.fail(error))
      .on('ready', () => this.emit('ready'))
  }

  /** The OS mentioned this file. Compare it once it has been quiet for `settleMs`. */
  touch(p: string): void {
    if (this.closed)
      return
    const now = Date.now()
    const first = this.pending.get(p)?.first ?? now
    // A file that never stops changing is still compared now and then.
    const due = Math.min(now + this.hub.settleMs, first + MAX_SETTLE_FACTOR * this.hub.settleMs)
    this.pending.delete(p)
    this.pending.set(p, { due, first })
    this.flushTimer ??= this.hub.later(() => this.flush(), this.hub.settleMs)
  }

  /** A directory changed, or events were dropped: compare the subtree again. */
  requestRescan(top: string, dropped: boolean): void {
    if (this.closed)
      return
    const within = isUnder(top, this.real) ? top : this.real
    // A directory this deep cannot hold a file the glob reaches.
    if (depthOf(within) - depthOf(this.real) >= this.depth)
      return
    this.rescanWanted.add(within)
    this.droppedWanted ||= dropped
    this.scheduleRescan()
  }

  async close(): Promise<void> {
    if (this.closed)
      return
    this.closed = true
    this.hub.release(this)
    for (const timer of [this.flushTimer, this.rescanTimer]) {
      if (timer)
        this.hub.cancel(timer)
    }
    this.pending.clear()
    this.rescanWanted.clear()
    this.known.clear()
    this.below.clear()
    await this.delegate?.close()
  }

  fail(error: unknown): void {
    if (this.closed)
      return
    if (this.listenerCount('error') > 0)
      this.emit('error', error instanceof Error ? error : new Error(String(error)))
    else
      console.error('[FileWatcher] shared stream watcher error:', error)
  }

  private flush(): void {
    this.flushTimer = undefined
    const now = Date.now()
    let next = Number.POSITIVE_INFINITY
    for (const [p, { due }] of this.pending) {
      if (due > now) {
        next = Math.min(next, due)
        continue
      }
      this.pending.delete(p)
      void this.check(p)
    }
    if (next !== Number.POSITIVE_INFINITY)
      this.flushTimer = this.hub.later(() => this.flush(), next - now)
  }

  /** Compare one path with its known signature. Checks of the same path run one after another. */
  private check(p: string): Promise<void> {
    const run = (this.inFlight.get(p) ?? this.scanned)
      .then(() => this.compare(p))
      .catch(error => this.fail(error))
    this.inFlight.set(p, run)
    void run.then(() => {
      if (this.inFlight.get(p) === run)
        this.inFlight.delete(p)
    })
    return run
  }

  private async compare(p: string): Promise<void> {
    if (this.closed)
      return
    const now = await this.hub.limit(() => signature(p))
    if (this.closed)
      return
    const before = this.known.get(p)
    if (now === undefined) {
      if (before !== undefined) {
        this.forget(p)
        this.report('unlink', p)
      }
    }
    else if (before === undefined) {
      this.remember(p, now.signature)
      this.report('add', p)
    }
    else if (before !== now.signature) {
      this.remember(p, now.signature)
      this.report('change', p)
    }
  }

  /**
   * First-scan variant of compare(): existing files are recorded silently.
   * A file created or edited after watching started may be seen here before
   * its OS event arrives; its timestamps say so, and it is reported now
   * because the later comparison will find nothing left to report.
   */
  private async record(p: string): Promise<void> {
    const now = await this.hub.limit(() => signature(p))
    if (this.closed || now === undefined)
      return
    this.remember(p, now.signature)
    if (now.birthtimeMs >= this.startedAt)
      this.report('add', p)
    else if (now.mtimeMs >= this.startedAt)
      this.report('change', p)
  }

  private async walk(top: string, initial: boolean): Promise<void> {
    const found = new Set<string>()
    const stack: Array<[string, number]> = [[top, depthOf(top) - depthOf(this.real)]]
    while (stack.length > 0 && !this.closed) {
      const [dir, depth] = stack.pop()!
      let entries: fs.Dirent[]
      try {
        entries = await this.hub.limit(() => fs.promises.readdir(dir, { withFileTypes: true }))
      }
      catch {
        continue
      }
      const work: Array<Promise<void>> = []
      for (const entry of entries) {
        const p = `${dir}/${entry.name}`
        if (entry.isDirectory()) {
          if (depth + 1 < this.depth)
            stack.push([p, depth + 1])
        }
        else if ((entry.isFile() || entry.isSymbolicLink()) && this.wants(p)) {
          found.add(p)
          work.push(initial ? this.record(p) : this.check(p))
        }
      }
      await Promise.all(work)
    }
    // Every found file is known by now, so equal counts mean nothing went away.
    if (initial || this.closed || (this.below.get(top) ?? 0) === found.size)
      return
    const gone = [...this.known.keys()].filter(p => !found.has(p) && isUnder(p, top))
    await Promise.all(gone.map(p => this.check(p)))
  }

  private scheduleRescan(): void {
    if (this.rescanTimer || this.rescanning || this.closed)
      return
    const wait = this.droppedWanted
      ? Math.max(this.hub.settleMs, this.lastDropRescan + this.hub.dropRescanGapMs - Date.now())
      : this.hub.settleMs
    this.rescanTimer = this.hub.later(() => {
      this.rescanTimer = undefined
      void this.rescan()
    }, wait)
  }

  private async rescan(): Promise<void> {
    this.rescanning = true
    const wanted = this.rescanWanted.size > MAX_RESCAN_DIRS ? [this.real] : [...this.rescanWanted].sort((a, b) => a.length - b.length)
    const dropped = this.droppedWanted
    this.rescanWanted.clear()
    this.droppedWanted = false
    // Keep only directories that have no other wanted directory above them.
    const tops = new Set<string>()
    for (const dir of wanted) {
      let covered = false
      for (let up = dir; up.length >= this.real.length && !covered; up = path.dirname(up)) {
        covered = tops.has(up)
        if (up === '/')
          break
      }
      if (!covered)
        tops.add(dir)
    }
    try {
      await this.scanned
      if (dropped)
        this.batch = []
      for (const top of tops)
        await this.walk(top, false)
    }
    catch (error) {
      this.fail(error)
    }
    const changes = this.batch
    this.batch = undefined
    this.hub.counters.rescans++
    if (dropped)
      this.lastDropRescan = Date.now()
    try {
      if (changes && changes.length > 0 && !this.closed) {
        if (this.listenerCount('resync') > 0)
          this.emit('resync', changes)
        else
          changes.forEach(change => this.emit(change.type, change.path))
      }
    }
    catch (error) {
      this.fail(error)
    }
    // A listener that throws must not leave the target unable to rescan.
    this.rescanning = false
    if (this.rescanWanted.size > 0)
      this.scheduleRescan()
  }

  private report(type: WatchFileEvent, p: string): void {
    const file = this.given + p.slice(this.real.length)
    if (this.batch)
      this.batch.push({ type, path: file })
    else
      this.emit(type, file)
  }

  private remember(p: string, sig: string): void {
    if (!this.known.has(p))
      this.count(p, 1)
    this.known.set(p, sig)
  }

  private forget(p: string): void {
    if (this.known.delete(p))
      this.count(p, -1)
  }

  private count(p: string, delta: number): void {
    for (let dir = path.dirname(p); dir.length >= this.real.length; dir = path.dirname(dir)) {
      const n = (this.below.get(dir) ?? 0) + delta
      if (n > 0)
        this.below.set(dir, n)
      else
        this.below.delete(dir)
      if (dir === '/')
        break
    }
  }
}

interface Signature { signature: string, birthtimeMs: number, mtimeMs: number }

/** What identifies a file's current state, or undefined when there is no file. */
async function signature(p: string): Promise<Signature | undefined> {
  try {
    const stat = await fs.promises.lstat(p)
    if (!stat.isFile() && !stat.isSymbolicLink())
      return undefined
    return { signature: `${stat.mtimeMs}:${stat.size}:${stat.ino}`, birthtimeMs: stat.birthtimeMs, mtimeMs: stat.mtimeMs }
  }
  catch {
    return undefined
  }
}

export class SharedStreamWatchBackend implements WatchBackend {
  readonly name = 'shared-stream'
  readonly settleMs: number
  readonly dropRescanGapMs: number
  readonly counters = { streamsOpened: 0, merges: 0, rawEvents: 0, dropped: 0, rescans: 0 }
  private readonly maxStreams: number
  private readonly overlapMs: number
  private readonly fallback: WatchBackend
  private readonly loading: Promise<FsEventsModule | undefined>
  private fsevents?: FsEventsModule
  private readonly streams = new Map<string, Stream>()
  private readonly retiring = new Set<Stream>()
  private readonly subscriptions = new Set<Subscription>()
  private readonly timers = new Set<Timer>()
  private readonly stopping = new Set<Promise<void>>()
  private clockFile?: number
  private fsCalls = 0
  private readonly fsQueue: Array<() => void> = []

  constructor(options: SharedStreamOptions = {}) {
    this.maxStreams = options.maxStreams ?? 64
    this.settleMs = options.settleMs ?? 100
    this.overlapMs = options.overlapMs ?? 1000
    this.dropRescanGapMs = options.dropRescanGapMs ?? 1000
    this.fallback = options.fallback ?? new ChokidarWatchBackend()
    const source = options.fsevents ?? loadInstalledFsEvents
    this.loading = Promise.resolve(typeof source === 'function' ? source() : source).then((module) => {
      this.fsevents = module
      return module
    }, (error: unknown) => {
      console.warn(`[FileWatcher] fsevents is not available, using ${this.fallback.name}:`, error instanceof Error ? error.message : error)
      return undefined
    })
  }

  watch(target: WatchTarget): WatchHandle {
    const directory = stripTrailingSlash(target.files ? target.path : path.dirname(target.path))
    const { matches, depth } = target.files
      ? compileFilesGlob(target.files)
      : { matches: (relative: string) => relative === path.basename(target.path), depth: 1 }
    const subscription = new Subscription(this, target, directory, resolveReal(directory), matches, depth, this.fileSystemNow())
    this.subscriptions.add(subscription)
    void this.loading.then((module) => {
      if (subscription.closed)
        return
      if (!module) {
        subscription.adopt(this.fallback.watch(target))
        return
      }
      try {
        this.attach(this.streamFor(subscription.real), subscription)
        subscription.start()
      }
      catch (error) {
        subscription.fail(error)
      }
    })
    return subscription
  }

  async close(): Promise<void> {
    await Promise.all([...this.subscriptions].map(subscription => subscription.close()))
    for (const timer of this.timers)
      clearTimeout(timer)
    this.timers.clear()
    for (const stream of [...this.streams.values(), ...this.retiring])
      this.stop(stream)
    this.streams.clear()
    this.retiring.clear()
    if (this.clockFile !== undefined) {
      fs.closeSync(this.clockFile)
      this.clockFile = undefined
    }
    await Promise.all([...this.stopping, this.fallback.close()])
  }

  /**
   * The current time as the file system stamps it, in milliseconds. File
   * timestamps are finer than `Date.now()`, and "was this file created after
   * watching started" has to be answered for files written in the same
   * millisecond. Writing to a scratch file and reading its timestamp back
   * uses the clock that stamps every other file.
   */
  private fileSystemNow(): number {
    try {
      if (this.clockFile === undefined) {
        const scratch = path.join(os.tmpdir(), `mdt-watch-clock-${process.pid}-${Math.random().toString(36).slice(2)}`)
        this.clockFile = fs.openSync(scratch, 'wx')
        fs.unlinkSync(scratch)
      }
      fs.writeSync(this.clockFile, 'x', 0)
      return fs.fstatSync(this.clockFile).mtimeMs
    }
    catch {
      // Coarser, and late by up to a millisecond: a file created within it is
      // taken for an existing one.
      return Date.now() + 1
    }
  }

  /** Open streams and what happened since the backend was created. */
  stats(): WatchBackendStats & { streamsOpened: number, merges: number, rawEvents: number } {
    const { dropped, rescans, ...rest } = this.counters
    return {
      backend: this.fsevents ? this.name : `${this.name} (${this.fallback.name})`,
      targets: this.subscriptions.size,
      streams: this.fsevents ? this.streams.size + this.retiring.size : this.fallback.stats().streams,
      droppedEvents: dropped,
      rescans,
      ...rest,
    }
  }

  /** Run after `ms`, unless the backend or the caller cancels first. */
  later(fn: () => void, ms: number): Timer {
    const timer = setTimeout(() => {
      this.timers.delete(timer)
      fn()
    }, ms)
    this.timers.add(timer)
    return timer
  }

  cancel(timer: Timer): void {
    clearTimeout(timer)
    this.timers.delete(timer)
  }

  /** Bound the file system calls in flight, so a large rescan cannot starve everything else. */
  async limit<T>(call: () => Promise<T>): Promise<T> {
    if (this.fsCalls >= MAX_FS_CALLS)
      await new Promise<void>(resolve => this.fsQueue.push(resolve))
    else
      this.fsCalls++
    try {
      return await call()
    }
    finally {
      const next = this.fsQueue.shift()
      if (next)
        next()
      else
        this.fsCalls--
    }
  }

  /** Detach a closed subscription from every stream it listens to. */
  release(subscription: Subscription): void {
    this.subscriptions.delete(subscription)
    for (const stream of [...subscription.streams])
      this.detach(stream, subscription)
  }

  private attach(stream: Stream, subscription: Subscription): void {
    let set = stream.byDir.get(subscription.real)
    if (!set)
      stream.byDir.set(subscription.real, set = new Set())
    if (set.has(subscription))
      return
    set.add(subscription)
    subscription.streams.add(stream)
    this.countAbove(stream, subscription.real, 1)
  }

  private detach(stream: Stream, subscription: Subscription): void {
    const set = stream.byDir.get(subscription.real)
    if (set?.delete(subscription))
      this.countAbove(stream, subscription.real, -1)
    if (set?.size === 0)
      stream.byDir.delete(subscription.real)
    subscription.streams.delete(stream)
    if (stream.byDir.size === 0 && this.streams.get(stream.root) === stream) {
      this.streams.delete(stream.root)
      this.stop(stream)
    }
  }

  private countAbove(stream: Stream, dir: string, delta: number): void {
    for (let up = path.dirname(dir); isUnder(up, stream.root); up = path.dirname(up)) {
      const n = (stream.above.get(up) ?? 0) + delta
      if (n > 0)
        stream.above.set(up, n)
      else
        stream.above.delete(up)
      if (up === '/')
        break
    }
  }

  private stop(stream: Stream): void {
    const stopped = stream.stop().catch(error => console.error('[FileWatcher] failed to stop a file event stream:', error))
    this.stopping.add(stopped)
    void stopped.then(() => this.stopping.delete(stopped))
  }

  private open(root: string): Stream {
    const stream: Stream = { root, byDir: new Map(), above: new Map(), stop: async () => {} }
    stream.stop = this.fsevents!.watch(root, (p, flags) => this.route(stream, p, flags))
    this.streams.set(root, stream)
    this.counters.streamsOpened++
    return stream
  }

  /** Move the subscriptions of every stream below `into` onto it, and stop those streams after the overlap. */
  private absorb(into: Stream): void {
    for (const old of [...this.streams.values()]) {
      if (old === into || !isUnder(old.root, into.root))
        continue
      this.streams.delete(old.root)
      this.retiring.add(old)
      for (const set of old.byDir.values()) {
        for (const subscription of set)
          this.attach(into, subscription)
      }
      this.later(() => {
        this.retiring.delete(old)
        for (const set of old.byDir.values()) {
          for (const subscription of set)
            subscription.streams.delete(old)
        }
        old.byDir.clear()
        old.above.clear()
        this.stop(old)
      }, this.overlapMs)
    }
  }

  private covering(dir: string): Stream | undefined {
    for (const stream of this.streams.values()) {
      if (isUnder(dir, stream.root))
        return stream
    }
    return undefined
  }

  private streamFor(dir: string): Stream {
    const existing = this.covering(dir)
    if (existing)
      return existing
    const opened = this.open(dir)
    this.absorb(opened)
    while (this.streams.size > this.maxStreams) {
      const roots = [...this.streams.keys()]
      let best: string | undefined
      for (let i = 0; i < roots.length; i++) {
        for (let j = i + 1; j < roots.length; j++) {
          const ancestor = commonAncestor(roots[i], roots[j])
          if (depthOf(ancestor) >= MIN_ANCESTOR_DEPTH && (best === undefined || ancestor.length > best.length))
            best = ancestor
        }
      }
      // Roots with nothing in common (other volumes) keep their own streams.
      if (best === undefined)
        break
      this.counters.merges++
      this.absorb(this.open(best))
    }
    return this.covering(dir) ?? opened
  }

  private route(stream: Stream, p: string, flags: number): void {
    this.counters.rawEvents++
    if (flags & HISTORY_DONE)
      return
    const dropped = (flags & DROPPED) !== 0
    if (dropped)
      this.counters.dropped++

    if (dropped || (flags & (ITEM_IS_DIR | ROOT_CHANGED)) !== 0) {
      // Subscriptions at or above the directory compare that directory again.
      for (let dir = p; isUnder(dir, stream.root); dir = path.dirname(dir)) {
        const set = stream.byDir.get(dir)
        if (set) {
          for (const subscription of set)
            subscription.requestRescan(p, dropped)
        }
        if (dir === '/')
          break
      }
      // Subscriptions below it lost or gained their whole tree.
      if (stream.above.has(p) || !isUnder(p, stream.root)) {
        for (const [dir, set] of stream.byDir) {
          if (dir !== p && isUnder(dir, p)) {
            for (const subscription of set)
              subscription.requestRescan(dir, dropped)
          }
        }
      }
      return
    }

    for (let dir = path.dirname(p); isUnder(dir, stream.root); dir = path.dirname(dir)) {
      const set = stream.byDir.get(dir)
      if (set) {
        for (const subscription of set) {
          if (subscription.wants(p))
            subscription.touch(p)
        }
      }
      if (dir === '/')
        break
    }
  }
}
