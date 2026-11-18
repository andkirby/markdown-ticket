import type * as ConfigCLI from '@mdt/shared/tools/config-cli.js'
import { promises as fs, readFileSync } from 'node:fs'
import * as path from 'node:path'
import { validateGlobalConfig, validateUserConfig } from '@mdt/domain-contracts'
import { TestEnvironment } from '@mdt/shared/test-lib'
import { parseToml } from '@mdt/shared/utils/toml.js'
import { GlobalConfigStorageAdapter } from '../../../../services/config/adapters/GlobalConfigStorageAdapter.js'
import { UserConfigStorageAdapter } from '../../../../services/config/adapters/UserConfigStorageAdapter.js'

const { ConfigManager } = jest.requireActual<typeof ConfigCLI>('../../../../../shared/tools/config-cli.ts')

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((accept) => {
    resolve = accept
  })
  return { promise, resolve }
}

describe('config resource write coordination (MDT-278)', () => {
  let env: TestEnvironment
  let configDir: string

  beforeEach(async () => {
    env = new TestEnvironment()
    await env.setup()
    configDir = env.getConfigDirectory()
  })

  afterEach(async () => {
    jest.restoreAllMocks()
    await env.cleanup()
  })

  // Synchronous snapshots wrapped in promises force both uncoordinated writers
  // to read the same bytes before either can replace them. No timing race.
  it('preserves both global mutations across separate adapter instances', async () => {
    const file = path.join(configDir, 'config.toml')
    await fs.writeFile(file, '[links]\nenableTicketLinks = true\nenableDocumentLinks = true\n')
    const first = new GlobalConfigStorageAdapter(configDir)
    const second = new GlobalConfigStorageAdapter(path.join(configDir, 'unused', '..'))
    for (const adapter of [first, second]) {
      jest.spyOn(adapter, 'read').mockImplementation(async () => validateGlobalConfig(parseToml(readFileSync(file, 'utf8'))))
    }
    await Promise.all([
      first.write(c => ({ ...c, links: { ...c.links, enableTicketLinks: false } })),
      second.write(c => ({ ...c, links: { ...c.links, enableDocumentLinks: false } })),
    ])
    const saved = await new GlobalConfigStorageAdapter(configDir).read()
    expect(saved.links.enableTicketLinks).toBe(false)
    expect(saved.links.enableDocumentLinks).toBe(false)
  })

  it('preserves both user mutations across separate adapter instances', async () => {
    const file = path.join(configDir, 'user.toml')
    await fs.writeFile(file, '[ui.projectSelector]\nvisibleCount = 7\n[ui.ticketKey]\ntypeIconNearKey = false\n')
    const first = new UserConfigStorageAdapter(configDir)
    const second = new UserConfigStorageAdapter(configDir)
    for (const adapter of [first, second]) {
      jest.spyOn(adapter, 'read').mockImplementation(async () => validateUserConfig(parseToml(readFileSync(file, 'utf8'))))
    }
    await Promise.all([
      first.write(c => ({ ...c, ui: { ...c.ui, projectSelector: { ...c.ui.projectSelector, visibleCount: 12 } } })),
      second.write(c => ({ ...c, ui: { ...c.ui, ticketKey: { ...c.ui.ticketKey, typeIconNearKey: true } } })),
    ])
    const saved = await new UserConfigStorageAdapter(configDir).read()
    expect(saved.ui.projectSelector.visibleCount).toBe(12)
    expect(saved.ui.ticketKey.typeIconNearKey).toBe(true)
  })

  it('orders repeated values for one setting and resolves parent-directory symlink aliases', async () => {
    const alias = path.join(env.getTempDirectory(), 'alias')
    await fs.symlink(configDir, alias, 'dir')
    await Promise.all([7, 10, 12, 15].map((visibleCount, index) => new UserConfigStorageAdapter(index % 2 ? alias : configDir)
      .write(c => ({ ...c, ui: { ...c.ui, projectSelector: { ...c.ui.projectSelector, visibleCount } } }))))
    expect((await new UserConfigStorageAdapter(configDir).read()).ui.projectSelector.visibleCount).toBe(15)
  })

  it('lets other resources progress while the first replacement is blocked', async () => {
    const entered = deferred()
    const finish = deferred()
    const rename = fs.rename.bind(fs)
    jest.spyOn(fs, 'rename').mockImplementation(async (source, target) => {
      if (target === path.join(configDir, 'user.toml')) {
        entered.resolve()
        await finish.promise
      }
      await rename(source, target)
    })
    const blocked = new UserConfigStorageAdapter(configDir).write(c => c)
    try {
      await entered.promise
      await new GlobalConfigStorageAdapter(configDir).write(c => c)
      await new UserConfigStorageAdapter(path.join(configDir, 'other')).write(c => c)
    }
    finally {
      finish.resolve()
      await blocked
    }
  })

  it('resolves aliases before a nested config directory exists', async () => {
    const alias = path.join(env.getTempDirectory(), 'alias')
    await fs.symlink(configDir, alias, 'dir')
    const first = new UserConfigStorageAdapter(path.join(configDir, 'missing', 'nested'))
    const second = new UserConfigStorageAdapter(path.join(alias, 'missing', 'nested'))
    await Promise.all([
      first.write(c => ({ ...c, ui: { ...c.ui, projectSelector: { ...c.ui.projectSelector, visibleCount: 12 } } })),
      second.write(c => ({ ...c, ui: { ...c.ui, ticketKey: { ...c.ui.ticketKey, typeIconNearKey: true } } })),
    ])
    const saved = await first.read()
    expect(saved.ui.projectSelector.visibleCount).toBe(12)
    expect(saved.ui.ticketKey.typeIconNearKey).toBe(true)
  })

  it.each(['read', 'mutator', 'rename'] as const)('releases after %s failure and preserves bytes on rejected replacement', async (failure) => {
    const first = new UserConfigStorageAdapter(configDir)
    const second = new UserConfigStorageAdapter(configDir)
    const original = '[ui.projectSelector]\nvisibleCount = 9\n'
    await fs.writeFile(first.filePath, original)
    if (failure === 'read')
      jest.spyOn(first, 'read').mockRejectedValueOnce(new Error('read failed'))
    if (failure === 'rename')
      jest.spyOn(fs, 'rename').mockRejectedValueOnce(new Error('rename failed'))
    const rejected = first.write((current) => {
      if (failure === 'mutator')
        throw new Error('mutator failed')
      return current
    })
    await expect(rejected).rejects.toThrow(`${failure} failed`)
    expect(await fs.readFile(first.filePath, 'utf8')).toBe(original)
    await second.write(c => ({ ...c, ui: { ...c.ui, ticketKey: { ...c.ui.ticketKey, typeIconNearKey: true } } }))
    const saved = await second.read()
    expect(saved.ui.projectSelector.visibleCount).toBe(9)
    expect(saved.ui.ticketKey.typeIconNearKey).toBe(true)
    expect((await fs.readdir(configDir)).some(file => file.endsWith('.tmp'))).toBe(false)
  })

  it('shares the resource queue with ConfigManager.set and standalone replacement', async () => {
    const entered = deferred()
    const finish = deferred()
    const file = path.join(configDir, 'config.toml')
    const first = new GlobalConfigStorageAdapter(configDir)
    const initial = await first.read()
    const manager = new ConfigManager(file)
    const rename = fs.rename.bind(fs)
    jest.spyOn(fs, 'rename').mockImplementation(async (source, target) => {
      entered.resolve()
      await finish.promise
      await rename(source, target)
    })
    const blocked = first.write(c => ({ ...c, links: { ...c.links, enableTicketLinks: false } }))
    await entered.promise
    const set = manager.set('links.enableDocumentLinks', 'false')
    const read = jest.spyOn(manager, 'readConfig')
    try {
      await new Promise<void>(resolve => setImmediate(resolve))
      expect(read).not.toHaveBeenCalled()
    }
    finally {
      finish.resolve()
      await Promise.all([blocked, set])
    }
    const saved = await first.read()
    expect(saved.links.enableTicketLinks).toBe(false)
    expect(saved.links.enableDocumentLinks).toBe(false)

    // Whole-object replacements intentionally retain replacement semantics,
    // but still finish before the next adapter's read/modify/write begins.
    await Promise.all([
      manager.writeConfig(initial),
      first.write(c => ({ ...c, links: { ...c.links, enableTicketLinks: false } })),
    ])
    expect((await first.read()).links.enableTicketLinks).toBe(false)
  })

  it('queues standalone ConfigManager replacement behind an active adapter write', async () => {
    const entered = deferred()
    const finish = deferred()
    const adapter = new GlobalConfigStorageAdapter(configDir)
    const manager = new ConfigManager(adapter.filePath)
    const replacement = await adapter.read()
    const rename = fs.rename.bind(fs)
    jest.spyOn(fs, 'rename').mockImplementation(async (source, target) => {
      entered.resolve()
      await finish.promise
      await rename(source, target)
    })
    const blocked = adapter.write(c => c)
    await entered.promise
    let replaced = false
    const next = manager.writeConfig(replacement).then(() => {
      replaced = true
    })
    try {
      await new Promise<void>(resolve => setImmediate(resolve))
      expect(replaced).toBe(false)
    }
    finally {
      finish.resolve()
      await Promise.all([blocked, next])
    }
    expect(replaced).toBe(true)
  })
})
