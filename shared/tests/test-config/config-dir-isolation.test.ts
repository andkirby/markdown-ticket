/**
 * Guard: this runner must isolate CONFIG_DIR before tests load (MDT-299 F-R1).
 * Without it, product code falls back to the user's ~/.config registry.
 */
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import process from 'node:process'

describe('run-scoped CONFIG_DIR isolation', () => {
  it('points CONFIG_DIR at this worker\'s own directory under the runner-created temp directory', () => {
    // Workers sharing one directory race on the write probe and fall back to ~/.config.
    const configDir = process.env.CONFIG_DIR ?? ''
    expect(configDir.startsWith(join(tmpdir(), 'mdt-test-config-'))).toBe(true)
    expect(basename(configDir)).toBe(`worker-${process.env.JEST_WORKER_ID}`)
  })
})
