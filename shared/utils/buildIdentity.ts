import type { BuildIdentity } from '@mdt/domain-contracts'
import { BuildIdentitySchema } from '@mdt/domain-contracts'

export function unknownBuildIdentity(component: BuildIdentity['component']): BuildIdentity {
  return Object.freeze({ schemaVersion: 1, component, version: null, commit: null, source: 'unknown', dirty: null, buildId: null })
}

export function parseBuildIdentity(value: unknown, component: BuildIdentity['component']): BuildIdentity {
  const parsed = BuildIdentitySchema.safeParse(value)
  return parsed.success && parsed.data.component === component
    ? Object.freeze(parsed.data)
    : unknownBuildIdentity(component)
}

/** Human/protocol label; full diagnostics retain the complete SHA and build ID. */
export function buildIdentityVersion(identity: BuildIdentity): string {
  return identity.version ?? (identity.commit
    ? `0.0.0-dev.${identity.commit.slice(0, 12)}${identity.dirty ? '.dirty' : ''}`
    : '0.0.0-unknown')
}
