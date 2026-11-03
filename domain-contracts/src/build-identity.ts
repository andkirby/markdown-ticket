import { z } from 'zod'

const BuildComponent = { FRONTEND: 'frontend', BACKEND: 'backend', CLI: 'cli', MCP: 'mcp' } as const
const BuildComponents = [BuildComponent.FRONTEND, BuildComponent.BACKEND, BuildComponent.CLI, BuildComponent.MCP] as const

export const StableReleaseVersionSchema = z.string().regex(/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/)

/** Artifact provenance, never a claim of cryptographic publisher trust. */
export const BuildIdentitySchema = z.strictObject({
  schemaVersion: z.literal(1),
  component: z.enum(BuildComponents),
  version: StableReleaseVersionSchema.nullable(),
  commit: z.string().regex(/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/).nullable(),
  source: z.enum(['release', 'development', 'unknown']),
  dirty: z.boolean().nullable(),
  buildId: z.uuid().nullable(),
}).refine((value) => {
  if (value.source === 'unknown')
    return value.version === null && value.commit === null && value.dirty === null
  if (value.commit === null || value.dirty === null || value.buildId === null)
    return false
  return value.source === 'release'
    ? value.version !== null && value.dirty === false
    : value.version === null
}, { error: 'Inconsistent build provenance' })

export type BuildIdentity = Readonly<z.infer<typeof BuildIdentitySchema>>
