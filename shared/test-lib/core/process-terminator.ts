/**
 * Process Terminator for MDT-113
 *
 * Handles graceful and forceful termination of child processes.
 * Extracted from ProcessLifecycleManager to focus solely on
 * process termination concerns including SIGTERM/SIGKILL handling,
 * tree-kill for process tree cleanup, and exit waiting.
 */

import type { ChildProcess } from 'node:child_process'
import treeKill from 'tree-kill'
import { closeAllStreams } from '../utils/process-streams.js'

/** How long a SIGKILLed process may take to be reaped before termination reports failure. */
const FORCE_KILL_EXIT_TIMEOUT_MS = 5000

/** `killed` only means a signal was sent through child.kill(); exit and signal codes mean it ended. */
function hasExited(process: ChildProcess): boolean {
  return process.exitCode !== null || process.signalCode !== null
}

/**
 * Options for process termination
 */
interface TerminationOptions {
  /** Signal to send for graceful termination (default: SIGTERM) */
  signal?: NodeJS.Signals
  /** Grace period in ms before SIGKILL (default: 5000) */
  gracefulTimeout?: number
}

/**
 * Result of a termination operation
 */
interface TerminationResult {
  /** The signal that was sent */
  signal: NodeJS.Signals
  /** Whether the process had to be forcefully killed */
  forceKilled: boolean
}

/**
 * Manages process termination with graceful shutdown and force kill fallback
 */
export class ProcessTerminator {
  /** Map of server types to their SIGKILL timeout IDs */
  private sigkillTimeouts: Map<string, NodeJS.Timeout> = new Map()

  /**
   * Terminate a process gracefully with SIGTERM, fallback to SIGKILL
   *
   * @param serverType - Server identifier (e.g., 'frontend', 'backend', 'mcp')
   * @param process - Child process to terminate
   * @param options - Termination options
   * @returns Promise resolving to termination result
   *
   * @example
   * ```ts
   * const terminator = new ProcessTerminator();
   * const result = await terminator.terminate('backend', childProcess, {
   *   signal: 'SIGTERM',
   *   gracefulTimeout: 5000
   * });
   * console.log(`Process terminated with ${result.signal}`);
   * ```
   */
  async terminate(
    serverType: string,
    process: ChildProcess | undefined,
    options?: TerminationOptions,
  ): Promise<TerminationResult> {
    if (!process)
      return { signal: 'SIGTERM', forceKilled: false }

    const { signal = 'SIGTERM', gracefulTimeout = 5000 } = options || {}

    // Remove event listeners before killing process
    closeAllStreams(process)

    if (!process.pid || hasExited(process))
      return { signal, forceKilled: false }
    const pid = process.pid

    // Signal the entire process tree; a failed delivery escalates at once.
    const delivered = await new Promise<boolean>((resolve) => {
      treeKill(pid, signal, err => resolve(!err))
    })
    if (delivered && await this.waitForExit(process, gracefulTimeout))
      return { signal, forceKilled: false }

    // The child ignored the signal (or delivery failed): escalate and confirm the exit.
    await this.forceKill(pid)
    if (!await this.waitForExit(process, FORCE_KILL_EXIT_TIMEOUT_MS))
      throw new Error(`${serverType} process ${pid} did not exit after SIGKILL`)
    return { signal, forceKilled: true }
  }

  /**
   * Force kill a process immediately with SIGKILL
   *
   * @param pid - Process ID to kill
   * @returns Promise resolving when kill is complete
   *
   * @example
   * ```ts
   * const terminator = new ProcessTerminator();
   * await terminator.forceKill(12345);
   * ```
   */
  async forceKill(pid: number): Promise<void> {
    return new Promise<void>((resolve) => {
      treeKill(pid, 'SIGKILL', () => resolve())
    })
  }

  /**
   * Wait for process to exit with timeout
   *
   * @param process - Child process to wait for
   * @param timeout - Timeout in milliseconds
   * @returns Promise resolving to true when the process exited, false on timeout
   *
   * @private
   */
  private async waitForExit(process: ChildProcess, timeout: number): Promise<boolean> {
    if (hasExited(process))
      return true

    return new Promise((resolve) => {
      let timeoutId: NodeJS.Timeout

      function cleanup(): void {
        clearTimeout(timeoutId)
        process.off('exit', onExit)
      }

      function onExit(): void {
        cleanup()
        resolve(true)
      }

      process.once('exit', onExit)
      timeoutId = setTimeout(() => {
        cleanup()
        resolve(hasExited(process))
      }, timeout)
    })
  }

  /**
   * Clear a pending SIGKILL timeout for a server
   *
   * @param serverType - Server identifier
   *
   * @example
   * ```ts
   * const terminator = new ProcessTerminator();
   * terminator.clearSigkillTimeout('backend');
   * ```
   */
  clearSigkillTimeout(serverType: string): void {
    const timeout = this.sigkillTimeouts.get(serverType)
    if (timeout) {
      clearTimeout(timeout)
      this.sigkillTimeouts.delete(serverType)
    }
  }

  /**
   * Clean up all resources (clears all pending timeouts)
   *
   * @example
   * ```ts
   * const terminator = new ProcessTerminator();
   * // ... use terminator ...
   * terminator.dispose();
   * ```
   */
  dispose(): void {
    this.sigkillTimeouts.forEach(timeout => clearTimeout(timeout))
    this.sigkillTimeouts.clear()
  }
}
