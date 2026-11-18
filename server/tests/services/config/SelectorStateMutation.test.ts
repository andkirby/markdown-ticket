import { promises as fs } from 'node:fs'
import * as path from 'node:path'
import { TestEnvironment } from '@mdt/shared/test-lib'
import { SystemService } from '../../../modules/system/SystemService.js'

describe('selector accent resource mutation (MDT-278)', () => {
  let env: TestEnvironment
  let configDir: string
  const state = {
    MDT: { favorite: true, lastUsedAt: '2026-11-10T10:00:00Z', count: 42, accent: '#123456' },
    OTHER: { favorite: false, lastUsedAt: null, count: 3 },
  }

  beforeEach(async () => {
    env = new TestEnvironment()
    await env.setup()
    configDir = env.getConfigDirectory()
    await new SystemService({}).writeSelectorState(configDir, state)
  })

  afterEach(async () => {
    jest.restoreAllMocks()
    await env.cleanup()
  })

  it('merges set/clear into the latest state and preserves usage and other projects', async () => {
    const owner = new SystemService({})
    const latest = { ...state, MDT: { ...state.MDT, favorite: false, count: 43 } }
    await owner.writeSelectorState(configDir, latest)
    expect(await owner.mutateSelectorAccent(configDir, { projectCode: 'MDT', accent: '#ABCDEF' })).toEqual({
      ...latest,
      MDT: { ...latest.MDT, accent: '#abcdef' },
    })
    const cleared = await owner.mutateSelectorAccent(configDir, { projectCode: 'MDT', accent: null })
    expect(cleared).toEqual({ ...latest, MDT: { favorite: false, count: 43, lastUsedAt: state.MDT.lastUsedAt } })
    expect(await owner.loadSelectorState(configDir)).toEqual(cleared)
  })

  it('serializes concurrent accents across service instances and legacy replacement', async () => {
    const owner = new SystemService({})
    const other = new SystemService({})
    await Promise.all([
      owner.writeSelectorState(configDir, { ...state, NEW: { favorite: true, count: 1, lastUsedAt: null } }),
      other.mutateSelectorAccent(configDir, { projectCode: 'MDT', accent: '#ff0000' }),
      owner.mutateSelectorAccent(configDir, { projectCode: 'OTHER', accent: '#00ff00' }),
    ])
    expect(await other.loadSelectorState(configDir)).toEqual({
      ...state,
      NEW: { favorite: true, count: 1, lastUsedAt: null },
      MDT: { ...state.MDT, accent: '#ff0000' },
      OTHER: { ...state.OTHER, accent: '#00ff00' },
    })
    await owner.writeSelectorState(configDir, {})
    expect(await owner.loadSelectorState(configDir)).toEqual({})
  })

  it('clears an absent accent and initializes a missing entry with canonical defaults', async () => {
    const owner = new SystemService({})
    const saved = await owner.mutateSelectorAccent(configDir, { projectCode: 'NEW', accent: null })
    expect(saved).toEqual({ ...state, NEW: { favorite: false, lastUsedAt: null, count: 0 } })
  })

  it('releases the shared selector queue after failed replacement and removes temp files', async () => {
    const owner = new SystemService({})
    const original = await fs.readFile(path.join(configDir, 'project-selector.json'), 'utf8')
    jest.spyOn(fs, 'rename').mockRejectedValueOnce(new Error('replace failed'))
    const rejected = owner.mutateSelectorAccent(configDir, { projectCode: 'MDT', accent: '#abcdef' })
    const next = new SystemService({}).mutateSelectorAccent(configDir, { projectCode: 'OTHER', accent: '#987654' })
    await expect(rejected).rejects.toThrow('replace failed')
    // The next queued mutation preserves the failed operation's original accent.
    const saved = await next
    expect(saved.MDT).toEqual(state.MDT)
    expect(saved.OTHER.accent).toBe('#987654')
    expect(JSON.parse(original)).toEqual(state)
    expect((await fs.readdir(configDir)).some(file => file.endsWith('.tmp'))).toBe(false)
  })
})
