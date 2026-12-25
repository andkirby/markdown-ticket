import type { WatchBackend, WatchHandle, WatchTarget } from './watchBackend.js'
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

  watch(target: WatchTarget): WatchHandle {
    return chokidar.watch(chokidarPattern(target), OPTS)
  }

  async close(): Promise<void> {}
}
