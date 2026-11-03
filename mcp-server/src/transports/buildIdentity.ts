import type { BuildIdentity } from '@mdt/domain-contracts'
import { ReadResourceRequestSchema } from '@modelcontextprotocol/sdk/types.js'

export const BUILD_IDENTITY_RESOURCE = {
  uri: 'mdt://build-identity',
  name: 'Build identity',
  description: 'Immutable provenance of this running MCP artifact',
  mimeType: 'application/json',
} as const

export function buildIdentityContents(identity: BuildIdentity) {
  return { contents: [{ uri: BUILD_IDENTITY_RESOURCE.uri, mimeType: BUILD_IDENTITY_RESOURCE.mimeType, text: JSON.stringify(identity) }] }
}

/** Shared by the HTTP dispatchers; the stdio SDK owns its request validation. */
export function buildIdentityResourceReply(method: unknown, params: unknown, identity: BuildIdentity) {
  if (method === 'resources/list')
    return { result: { resources: [BUILD_IDENTITY_RESOURCE] } }
  if (method !== 'resources/read')
    return undefined
  const parsed = ReadResourceRequestSchema.shape.params.safeParse(params)
  if (!parsed.success || parsed.data.uri !== BUILD_IDENTITY_RESOURCE.uri)
    return { error: { code: -32602, message: 'Unknown resource URI' } }
  return { result: buildIdentityContents(identity) }
}
