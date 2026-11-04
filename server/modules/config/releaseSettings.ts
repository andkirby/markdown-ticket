import { validateGlobalConfig } from '@mdt/domain-contracts'
import { GlobalConfigStorageAdapter } from '../../services/config/adapters/GlobalConfigStorageAdapter.js'
import { ConfigApplicationService } from '../../services/config/ConfigApplicationService.js'

/** Fixed selector, existing config writer; callers never receive the adapter's local path. */
export function createReleaseSettings(configDir: string) {
  const global = new GlobalConfigStorageAdapter(configDir)
  const service = new ConfigApplicationService({ adapterResolver: { resolve: () => ({
    scope: 'global',
    read: () => global.read(),
    write: mutator => global.write(current => validateGlobalConfig(mutator(current))),
  }) } })
  return async (enabled: boolean): Promise<void> => {
    await service.applyConfig('updates.enabled', enabled)
  }
}
