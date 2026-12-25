/**
 * Prototype of the proposed macOS watcher: a small pool of FSEvents streams
 * shared by all subscriptions ("hub"). Benchmark code, not production code.
 *
 * - A subscription is a directory plus a path filter. It attaches to a stream
 *   whose root is the directory or an ancestor; attaching changes nothing in
 *   the OS, so no other subscription can lose events.
 * - A new stream opens only when no stream covers the directory. Above
 *   `maxStreams`, the two roots with the deepest common ancestor are replaced
 *   by one stream on that ancestor. Old and new streams overlap for
 *   `overlapMs`, so the switch has no gap.
 * - Events are derived from state: each subscription keeps path -> mtime for
 *   its matching files, read once at start. A raw event only says "look at
 *   this path"; the type (add, change, unlink) comes from comparing a fresh
 *   stat with the known state. Duplicate or coalesced raw events are harmless,
 *   and a subtree can be compared again at any time (directory moves, dropped
 *   events).
 */
import fs from 'node:fs'
import path from 'node:path'

const FLAG_MUST_SCAN = 0x1
const FLAG_DROPPED = 0x2 | 0x4
const FLAG_ROOT_CHANGED = 0x20
const FLAG_IS_DIR = 0x20000

const isUnder = (p, root) => p === root || root === '/' || p.startsWith(`${root}/`)
const depth = p => p.split('/').filter(Boolean).length

function commonAncestor(a, b) {
  const as = a.split('/')
  const bs = b.split('/')
  let i = 0
  while (i < as.length && i < bs.length && as[i] === bs[i])
    i++
  return as.slice(0, i).join('/') || '/'
}

export function createHub({ maxStreams = 64, minAncestorDepth = 2, track = true, settleMs = 100, overlapMs = 1000, load, onError = () => {} }) {
  const fsevents = load('fsevents')
  /** root -> { root, stop, byDir: Map<dir, Set<sub>> } */
  const streams = new Map()
  const timers = new Set()
  const counters = { streamsOpened: 0, merges: 0, raw: 0, emitted: 0, resyncs: 0, overCap: 0 }
  let closed = false

  const later = (fn, ms) => {
    const t = setTimeout(() => {
      timers.delete(t)
      if (!closed)
        fn()
    }, ms)
    timers.add(t)
    return t
  }

  function openStream(root) {
    const s = { root, byDir: new Map(), stop: null }
    s.stop = fsevents.watch(root, (p, flags) => onRaw(s, p, flags))
    streams.set(root, s)
    counters.streamsOpened++
    return s
  }

  function attach(s, sub) {
    let set = s.byDir.get(sub.dir)
    if (!set)
      s.byDir.set(sub.dir, set = new Set())
    set.add(sub)
    sub.streams.add(s)
  }

  function detach(s, sub) {
    const set = s.byDir.get(sub.dir)
    set?.delete(sub)
    if (set?.size === 0)
      s.byDir.delete(sub.dir)
    sub.streams.delete(s)
    if (s.byDir.size === 0 && streams.get(s.root) === s) {
      streams.delete(s.root)
      void s.stop().catch(onError)
    }
  }

  /** Move every subscription of the streams under `into.root` onto `into`, then stop them after the overlap. */
  function absorb(into) {
    for (const old of [...streams.values()]) {
      if (old === into || !isUnder(old.root, into.root))
        continue
      streams.delete(old.root)
      for (const set of old.byDir.values()) {
        for (const sub of set) attach(into, sub)
      }
      later(() => {
        for (const set of [...old.byDir.values()]) {
          for (const sub of [...set]) sub.streams.delete(old)
        }
        old.byDir.clear()
        void old.stop().catch(onError)
      }, overlapMs)
    }
  }

  function streamFor(dir) {
    for (const s of streams.values()) {
      if (isUnder(dir, s.root))
        return s
    }
    const s = openStream(dir)
    absorb(s)
    while (streams.size > maxStreams) {
      const roots = [...streams.keys()]
      let best
      for (let i = 0; i < roots.length; i++) {
        for (let j = i + 1; j < roots.length; j++) {
          const anc = commonAncestor(roots[i], roots[j])
          if (depth(anc) >= minAncestorDepth && (!best || anc.length > best.length))
            best = anc
        }
      }
      if (!best) {
        counters.overCap++
        break
      }
      counters.merges++
      absorb(openStream(best))
    }
    for (const candidate of streams.values()) {
      if (isUnder(dir, candidate.root))
        return candidate
    }
    return s
  }

  function onRaw(s, p, flags) {
    counters.raw++
    const subtree = (flags & (FLAG_IS_DIR | FLAG_MUST_SCAN | FLAG_DROPPED | FLAG_ROOT_CHANGED)) !== 0
    // Subscriptions at or above the path.
    for (let d = subtree ? p : path.dirname(p); ; d = path.dirname(d)) {
      const set = s.byDir.get(d)
      if (set) {
        for (const sub of set) {
          if (subtree)
            sub.resyncSoon(p)
          else if (sub.wants(p))
            sub.touch(p)
        }
      }
      if (d.length <= s.root.length || d === '/')
        break
    }
    // A directory above a subscription changed (moved, deleted, events dropped).
    if (subtree) {
      for (const [dir, set] of s.byDir) {
        if (dir !== p && isUnder(dir, p)) {
          for (const sub of set) sub.resyncSoon(dir)
        }
      }
    }
  }

  function makeSub(dir, { match, ignore, onEvent }) {
    const known = new Map()
    // Known files at or below each directory, so "is anything known under
    // this directory?" costs one lookup instead of a pass over `known`.
    const below = new Map()
    const count = (p, delta) => {
      for (let d = path.dirname(p); d.length >= dir.length; d = path.dirname(d)) {
        const n = (below.get(d) ?? 0) + delta
        if (n > 0)
          below.set(d, n)
        else
          below.delete(d)
      }
    }
    const remember = (p, mtime) => {
      if (!known.has(p))
        count(p, 1)
      known.set(p, mtime)
    }
    const forget = (p) => {
      if (known.delete(p))
        count(p, -1)
    }
    const pending = new Map()
    const resyncDirs = new Set()
    const state = { closed: false }
    let resyncTimer
    let scanned = Promise.resolve()
    const emit = (type, p) => {
      counters.emitted++
      onEvent(type, p)
    }
    const wants = p => match(p) && !(ignore && ignore(p.slice(dir.length + 1)))

    async function check(p) {
      let mtime
      try {
        const st = await fs.promises.lstat(p)
        if (st.isFile())
          mtime = st.mtimeMs
      }
      catch {}
      if (state.closed)
        return
      if (!track)
        return emit(mtime === undefined ? 'unlink' : 'change', p)
      const prev = known.get(p)
      if (mtime === undefined) {
        if (prev !== undefined) {
          forget(p)
          emit('unlink', p)
        }
      }
      else if (prev === undefined) {
        remember(p, mtime)
        emit('add', p)
      }
      else if (prev !== mtime) {
        remember(p, mtime)
        emit('change', p)
      }
    }

    /** Compare a subtree with the known state. `silent` records without emitting (the first scan). */
    async function resync(top, silent) {
      counters.resyncs++
      const found = new Set()
      const stack = [top]
      while (stack.length && !state.closed) {
        const d = stack.pop()
        let entries
        try {
          entries = await fs.promises.readdir(d, { withFileTypes: true })
        }
        catch {
          continue
        }
        const files = []
        for (const e of entries) {
          const p = `${d}/${e.name}`
          if (ignore && ignore(p.slice(dir.length + 1)))
            continue
          if (e.isDirectory())
            stack.push(p)
          else if (e.isFile() && match(p))
            files.push(p)
        }
        await Promise.all(files.map(async (p) => {
          found.add(p)
          if (silent) {
            try {
              remember(p, (await fs.promises.lstat(p)).mtimeMs)
            }
            catch {}
          }
          else {
            await check(p)
          }
        }))
      }
      // Every found file is known by now, so equal counts mean nothing was removed.
      if (silent || state.closed || (below.get(top) ?? 0) === found.size)
        return
      for (const p of [...known.keys()]) {
        if (!found.has(p) && isUnder(p, top)) {
          forget(p)
          emit('unlink', p)
        }
      }
    }

    const sub = {
      dir,
      wants,
      stop() {
        state.closed = true
      },
      streams: new Set(),
      known,
      touch(p) {
        if (pending.has(p))
          return
        pending.set(p, later(() => {
          pending.delete(p)
          void scanned.then(() => check(p)).catch(onError)
        }, settleMs))
      },
      resyncSoon(top) {
        if (ignore && top !== dir && ignore(top.slice(dir.length + 1)))
          return
        resyncDirs.add(isUnder(top, dir) ? top : dir)
        resyncTimer ??= later(() => {
          resyncTimer = undefined
          const all = [...resyncDirs]
          resyncDirs.clear()
          const tops = all.filter(d => !all.some(o => o !== d && isUnder(d, o)))
          void scanned.then(() => Promise.all(tops.map(d => resync(d, false)))).catch(onError)
        }, settleMs)
      },
      start() {
        if (track)
          scanned = resync(dir, true)
        return scanned
      },
    }
    return sub
  }

  return {
    /** Resolves once the stream is attached and the first scan is done. */
    async watch(dir, options) {
      const sub = makeSub(dir, options)
      attach(streamFor(dir), sub)
      await sub.start()
      return {
        async close() {
          sub.stop()
          for (const s of [...sub.streams]) detach(s, sub)
        },
      }
    },
    async close() {
      closed = true
      for (const t of timers) clearTimeout(t)
      await Promise.all([...streams.values()].map(s => s.stop().catch(onError)))
      streams.clear()
    },
    stats: () => ({ streams: streams.size, ...counters }),
  }
}
