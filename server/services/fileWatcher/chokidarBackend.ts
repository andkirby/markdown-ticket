import type { WatchBackend, WatchBackendStats, WatchHandle, WatchTarget } from './watchBackend.js'
import * as path from 'node:path'
import * as chokidar from 'chokidar'

// ponytail: followSymlinks:false avoids ELOOP crashes when a watched tree contains
// recursive symlinks (e.g. Xcode's Ruby.framework/Headers/ruby/ruby/...). MDT only
// needs markdown files, never symlink targets. Re-enable per-watcher if a project
// legitimately stores tickets behind symlinks.
const OPTS = { ignoreInitial: true, persistent: true, followSymlinks: false, awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 100 } }

/** The chokidar glob for a target. A trailing slash on the directory is kept as given. */
export function chokidarPattern(target: WatchTarget): string {
  if (!target.files)
    return target.path
  return target.path.endsWith('/') ? `${target.path}${target.files}` : path.join(target.path, target.files)
}

/** One chokidar watcher per target. */
export class ChokidarWatchBackend implements WatchBackend {
  readonly name = 'chokidar'
  private readonly open = new Set<chokidar.FSWatcher>()

  watch(target: WatchTarget): WatchHandle {
    const watcher = chokidar.watch(chokidarPattern(target), OPTS)
    this.open.add(watcher)
    return {
      on(event: string, listener: (...args: any[]) => void) {
        watcher.on(event, listener)
        return this
      },
      close: () => {
        this.open.delete(watcher)
        return watcher.close()
      },
    }
  }

  /** chokidar opens about one system watcher per target and hides dropped events. */
  stats(): WatchBackendStats {
    return { backend: this.name, targets: this.open.size, streams: this.open.size, droppedEvents: null, rescans: null }
  }

  async close(): Promise<void> {}
}
