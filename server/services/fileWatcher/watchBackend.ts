/**
 * The port between MDT and whatever reports file changes (MDT-301).
 *
 * `PathWatcherService` decides what to watch and what an event means for a
 * project. A backend only answers "which of these files appeared, changed or
 * went away", so it can be replaced per platform without touching that logic.
 */

/** What to watch: one file, or the files below a directory that match a glob. */
export interface WatchTarget {
  /** Absolute path of a directory, or of a single file when `files` is omitted. */
  path: string
  /**
   * Files to report, as a glob relative to `path`. Supported syntax: `*` within
   * one path segment, a leading `**` for any depth, and `{a,b}` alternatives.
   * Dotfiles match like any other name.
   */
  files?: string
}

export type WatchFileEvent = 'add' | 'change' | 'unlink'

export interface WatchChange { type: WatchFileEvent, path: string }

/**
 * One watched target. Files that exist when watching starts are not reported;
 * `ready` fires once later changes are certain to be reported.
 *
 * `resync` replaces single events when a backend had to compare a whole
 * directory again because the system dropped events: it carries every
 * difference found, and is not emitted when there is none. A backend that
 * never rescans never emits it. Without a `resync` listener the differences
 * arrive as single events instead.
 */
export interface WatchHandle {
  on: ((event: WatchFileEvent, listener: (filePath: string) => void) => this)
    & ((event: 'error', listener: (error: Error) => void) => this)
    & ((event: 'ready', listener: () => void) => this)
    & ((event: 'resync', listener: (changes: WatchChange[]) => void) => this)
  close: () => Promise<void>
}

export interface WatchBackend {
  /** Short name for logs and diagnostics. */
  readonly name: string
  watch: (target: WatchTarget) => WatchHandle
  /** Release everything the backend still holds. Handles must be closed first. */
  close: () => Promise<void>
}
