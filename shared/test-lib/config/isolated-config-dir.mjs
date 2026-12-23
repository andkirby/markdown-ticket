/**
 * Run-scoped CONFIG_DIR isolation for unit test runners (MDT-299 F-R1).
 *
 * Product code resolves its config directory from CONFIG_DIR and falls back to
 * ~/.config/markdown-ticket. Test runners call createIsolatedConfigDir() before
 * any test module loads, so nothing in a test process can reach the user's
 * real registry. TestEnvironment still creates its own per-test directory and
 * restores this one on cleanup.
 *
 * Plain ESM (no TypeScript) so Jest globalSetup and Bun preload can load it
 * without a transform.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, sep } from 'node:path'
import process from 'node:process'

const MARKER = 'MDT_TEST_ISOLATED_CONFIG_DIR'

/** Create a fresh temp CONFIG_DIR and point process.env at it (always overrides). */
export function createIsolatedConfigDir() {
  const dir = mkdtempSync(join(tmpdir(), 'mdt-test-config-'))
  process.env.CONFIG_DIR = dir
  process.env[MARKER] = dir
  return dir
}

/** Remove the directory created by createIsolatedConfigDir(); never anything else. */
export function removeIsolatedConfigDir() {
  const dir = process.env[MARKER]
  if (!dir || !dir.startsWith(tmpdir() + sep))
    return
  rmSync(dir, { recursive: true, force: true })
  delete process.env[MARKER]
}
