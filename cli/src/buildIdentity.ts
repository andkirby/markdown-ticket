import { readBuildIdentity } from '@mdt/shared/utils/buildIdentity.node.js'

// In source mode the adjacent manifest is absent: do not borrow dist identity.
export const cliBuildIdentity = readBuildIdentity(new URL('./build-identity.json', import.meta.url), 'cli')
