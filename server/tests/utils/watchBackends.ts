import type { WatchBackend } from '../../services/fileWatcher/watchBackend'
import process from 'node:process'
import { ChokidarWatchBackend } from '../../services/fileWatcher/chokidarBackend'
import { SharedStreamWatchBackend } from '../../services/fileWatcher/sharedStreamBackend'

export interface WatchBackendUnderTest {
  name: string
  create: () => WatchBackend
  /**
   * Also run the cases chokidar 3 misses on macOS: the files of a directory
   * that is moved into the watched tree (always), and the creation of a
   * single watched file that did not exist yet (about one run in three).
   */
  strict: boolean
}

/** Every backend that can run on this platform. */
export function watchBackendsUnderTest(): WatchBackendUnderTest[] {
  const backends: WatchBackendUnderTest[] = [
    { name: 'chokidar', create: () => new ChokidarWatchBackend(), strict: false },
  ]
  if (process.platform === 'darwin')
    backends.push({ name: 'shared-stream', create: () => new SharedStreamWatchBackend(), strict: true })
  return backends
}
