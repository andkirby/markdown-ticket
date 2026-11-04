import { z } from 'zod'
import { BuildIdentitySchema, StableReleaseVersionSchema } from './build-identity'

export const ReleaseError = {
  NETWORK: 'network',
  TIMEOUT: 'timeout',
  NO_RELEASE: 'no-release',
  RATE_LIMITED: 'rate-limited',
  INVALID_RESPONSE: 'invalid-response',
  RESPONSE_TOO_LARGE: 'response-too-large',
  UPSTREAM: 'upstream',
  CACHE_CORRUPT: 'cache-corrupt',
  STORAGE: 'storage',
  COORDINATION: 'coordination',
  INTERRUPTED: 'interrupted',
} as const
export const ReleaseErrors = [ReleaseError.NETWORK, ReleaseError.TIMEOUT, ReleaseError.NO_RELEASE, ReleaseError.RATE_LIMITED, ReleaseError.INVALID_RESPONSE, ReleaseError.RESPONSE_TOO_LARGE, ReleaseError.UPSTREAM, ReleaseError.CACHE_CORRUPT, ReleaseError.STORAGE, ReleaseError.COORDINATION, ReleaseError.INTERRUPTED] as const
export const ReleaseErrorSchema = z.enum(ReleaseErrors)
export type ReleaseErrorKind = z.infer<typeof ReleaseErrorSchema>
export const StableCandidateSchema = z.strictObject({
  id: z.number().int().positive(),
  version: StableReleaseVersionSchema.max(100),
  url: z.string().max(220),
  publishedAt: z.iso.datetime(),
}).refine(c => c.url === `https://github.com/andkirby/markdown-ticket/releases/tag/v${c.version}`, 'Untrusted release link')
export type StableCandidate = z.infer<typeof StableCandidateSchema>
export const ReleaseSnapshotSchema = z.strictObject({
  enabled: z.boolean(),
  installationId: z.uuid().nullable(),
  current: BuildIdentitySchema,
  state: z.enum(['disabled', 'available', 'unavailable']),
  comparison: z.enum(['update-available', 'up-to-date', 'non-comparable']).nullable(),
  candidate: StableCandidateSchema.nullable(),
  checking: z.boolean(),
  freshness: z.enum(['fresh', 'stale', 'empty']),
  lastAttemptAt: z.iso.datetime().nullable(),
  lastSuccessAt: z.iso.datetime().nullable(),
  nextAllowedAt: z.iso.datetime().nullable(),
  nextScheduledAt: z.iso.datetime().nullable(),
  error: ReleaseErrorSchema.nullable(),
})
export type ReleaseSnapshot = z.infer<typeof ReleaseSnapshotSchema>
export const ReleaseSettingsSchema = z.strictObject({ enabled: z.boolean() })

// Pure upstream/persistence boundaries. Filesystem and HTTP behavior remain shared-owned.
export const GitHubStableReleaseSchema = z.object({ id: z.number().int().positive(), tag_name: z.string().max(101), html_url: z.string().max(220), published_at: z.iso.datetime(), draft: z.literal(false), prerelease: z.literal(false) })
export const ReleaseETagSchema = z.string().max(512).regex(/^(?:W\/)?"[\x21\x23-\x7E]*"$/u)

const ReleaseTimeSchema = z.number().int().min(0).max(8_640_000_000_000_000)
export const ReleaseControlSchema = z.strictObject({ schemaVersion: z.literal(1), installationId: z.uuid(), lastAttempt: ReleaseTimeSchema.nullable(), lastSuccess: ReleaseTimeSchema.nullable(), nextAllowed: ReleaseTimeSchema, nextScheduled: ReleaseTimeSchema, failures: z.number().int().min(0).max(1000), error: ReleaseErrorSchema.nullable() })
export const ReleaseCacheSchema = z.strictObject({ schemaVersion: z.literal(1), candidate: StableCandidateSchema, checkedAt: ReleaseTimeSchema, etag: z.string().max(512).nullable().refine(v => v === null || ReleaseETagSchema.safeParse(v).success) })
export const ReleaseLeaseSchema = z.strictObject({ host: z.string().max(255), pid: z.number().int().positive(), token: z.uuid() })
export type ReleaseControl = z.infer<typeof ReleaseControlSchema>
export type ReleaseCache = z.infer<typeof ReleaseCacheSchema>

export const ReleaseEmptyRequestSchema = z.strictObject({})
