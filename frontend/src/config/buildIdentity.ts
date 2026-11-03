import { parseBuildIdentity } from '@mdt/shared/utils/buildIdentity'

/** Frozen into this browser bundle by Vite, independent of backend/cwd state. */
export const frontendBuildIdentity = parseBuildIdentity(import.meta.env.MDT_BUILD_IDENTITY, 'frontend')
