/**
 * Guard: this runner must isolate CONFIG_DIR before tests load (MDT-299 F-R1).
 * Without it, product code falls back to the user's ~/.config registry.
 */
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'bun:test'

describe('run-scoped CONFIG_DIR isolation', () => {
  it('points CONFIG_DIR at the runner-created temp directory', () => {
    expect(process.env.CONFIG_DIR?.startsWith(join(tmpdir(), 'mdt-test-config-'))).toBe(true)
  })
})
