import type { WatchBackend } from './watchBackend.js'
import process from 'node:process'
import { ChokidarWatchBackend } from './chokidarBackend.js'
import { SharedStreamWatchBackend } from './sharedStreamBackend.js'

/**
 * The backend for this platform (MDT-301): shared FSEvents streams on macOS,
 * chokidar everywhere else. `forced` comes from `MDT_WATCH_BACKEND` and is the
 * way back to chokidar on macOS without a new release.
 */
export function createWatchBackend(forced?: 'chokidar', platform: string = process.platform): WatchBackend {
  if (platform !== 'darwin' || forced === 'chokidar')
    return new ChokidarWatchBackend()
  return new SharedStreamWatchBackend()
}
