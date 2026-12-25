import type { WatchBackend } from '../../services/fileWatcher/watchBackend'
import { ChokidarWatchBackend } from '../../services/fileWatcher/chokidarBackend'

export interface WatchBackendUnderTest {
  name: string
  create: () => WatchBackend
  /** Whether files inside a directory moved into the watched tree are reported. */
  movedDirectories: boolean
}

/** Every backend that can run on this platform. */
export function watchBackendsUnderTest(): WatchBackendUnderTest[] {
  return [
    { name: 'chokidar', create: () => new ChokidarWatchBackend(), movedDirectories: false },
  ]
}
