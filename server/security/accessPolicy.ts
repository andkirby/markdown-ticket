const PublicReadApiPrefix = {
  DOCUMENTS: '/api/documents',
  EVENTS: '/api/events',
  PROJECTS: '/api/projects',
} as const

/**
 * MDT-221: the raw-preview prefix is carved out of public-read so it does not
 * inherit the broad /api/documents anonymous + read-session-readable grant.
 * This is defense-in-depth — the handler's HMAC token check (gate G2) is the
 * primary gate and works regardless; the carve-out prevents the prefix from
 * being a quiet public-readable surface and prevents HEAD/OPTIONS method
 * creep. The GET-only exemption in apiAuth.ts re-admits the request narrowly
 * so the handler can enforce the token. See architecture.md §3.1.
 */
const RAW_PREVIEW_PREFIX = '/api/documents/raw-preview'
const TICKET_IDENTITY_DIAGNOSTICS = /^\/api\/projects\/[^/]+\/ticket-identities(?:\/|$)/i
const RELEASE_DISCOVERY = /^\/api\/system\/releases(?:\/|$)/i
const CREATION_RECOVERY = /^\/api\/projects\/[^/]+\/cloud-sync\/creation-recovery(?:\/|$)/i

const OwnerOnlyApiPrefix = {
  BUILD: '/api/system/build',
  CACHE: '/api/cache',
  CONFIG: '/api/config',
  DIRECTORIES: '/api/directories',
  FILESYSTEM: '/api/filesystem',
  READ_TOKENS: '/api/read-tokens',
} as const

export function isReleaseDiscoveryRoute(path: string): boolean {
  return RELEASE_DISCOVERY.test(path.split('?')[0] ?? path)
}

function isSafeReadMethod(method: string): boolean {
  return ['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase())
}

export function isPublicReadRoute(path: string, method: string): boolean {
  if (!isSafeReadMethod(method)) {
    return false
  }
  if (path.startsWith(RAW_PREVIEW_PREFIX) || isOwnerOnlyRoute(path)) {
    return false
  }

  return path.startsWith(PublicReadApiPrefix.PROJECTS)
    || path.startsWith(PublicReadApiPrefix.DOCUMENTS)
    || path.startsWith(PublicReadApiPrefix.EVENTS)
}

export function isReadOnlyMutationCandidate(path: string, method: string): boolean {
  if (isSafeReadMethod(method)) {
    return false
  }

  return path.startsWith(PublicReadApiPrefix.PROJECTS)
    || path.startsWith(PublicReadApiPrefix.DOCUMENTS)
}

export function isOwnerOnlyRoute(path: string): boolean {
  return isReleaseDiscoveryRoute(path)
    || TICKET_IDENTITY_DIAGNOSTICS.test(path.split('?')[0] ?? path)
    || path.startsWith(OwnerOnlyApiPrefix.BUILD)
    || CREATION_RECOVERY.test(path.split('?')[0] ?? path)
    || path.startsWith(OwnerOnlyApiPrefix.CACHE)
    || path.startsWith(OwnerOnlyApiPrefix.CONFIG)
    || path.startsWith(OwnerOnlyApiPrefix.DIRECTORIES)
    || path.startsWith(OwnerOnlyApiPrefix.FILESYSTEM)
    || path.startsWith(OwnerOnlyApiPrefix.READ_TOKENS)
}
