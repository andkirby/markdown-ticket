import type { BuildIdentity, ReleaseErrorKind, StableCandidate } from '@mdt/domain-contracts'

export const RELEASE_ENDPOINT = 'https://api.github.com/repos/andkirby/markdown-ticket/releases/latest'
export const COOLDOWN_MS = 60_000
export const CADENCE_MS = 6 * 3_600_000
export const RESPONSE_LIMIT = 256 * 1024
export class DiscoveryFailure extends Error {
  constructor(readonly kind: ReleaseErrorKind) {
    super(kind)
  }
}
export function compareRelease(current: BuildIdentity, candidate: StableCandidate | null) {
  if (current.source !== 'release' || !current.version)
    return 'non-comparable' as const
  if (!candidate)
    return null
  const left = current.version.split('.').map(BigInt)
  const right = candidate.version.split('.').map(BigInt)
  for (let i = 0;
    i < 3;
    i++) {
    if (right[i] > left[i])
      return 'update-available' as const
    if (right[i] < left[i])
      return 'up-to-date' as const
  }
  return 'up-to-date' as const
}
export function failureDelay(failures: number) {
  return Math.min(CADENCE_MS, COOLDOWN_MS * 2 ** Math.min(failures, 12))
}
/** Provider deadlines extend the local budget; they never shorten it. */
export function providerDeadline(headers: Headers, now: number): number {
  const retry = headers.get('retry-after')
  const seconds = retry && /^\d+$/u.test(retry) ? Number(retry) : null
  const retryAt = seconds !== null ? now + seconds * 1000 : retry ? Date.parse(retry) : Number.NaN
  const reset = headers.get('x-ratelimit-reset')
  const resetAt = headers.get('x-ratelimit-remaining') === '0' && reset && /^\d+$/u.test(reset) ? Number(reset) * 1000 : Number.NaN
  const dates = [now, retryAt, resetAt].filter(n => Number.isSafeInteger(n) && n <= 8_640_000_000_000_000)
  return Math.max(...dates)
}
