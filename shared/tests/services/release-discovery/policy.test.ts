import { expect, test } from 'bun:test'
import { CADENCE_MS, COOLDOWN_MS, failureDelay, providerDeadline } from '../../../services/release-discovery/policy.js'

test('failure backoff doubles and caps at six hours', () => {
  expect(failureDelay(0)).toBe(COOLDOWN_MS)
  expect(failureDelay(1)).toBe(2 * COOLDOWN_MS)
  expect(failureDelay(1000)).toBe(CADENCE_MS)
})
test('HTTP-date retry and exhausted reset extend but never shorten local deadlines', () => {
  const now = Date.parse('2026-11-04T12:00:00Z')
  expect(providerDeadline(new Headers({ 'retry-after': 'Wed, 04 Nov 2026 14:00:00 GMT' }), now)).toBe(now + 7_200_000)
  expect(providerDeadline(new Headers({ 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': String(now / 1000 + 3600) }), now)).toBe(now + 3_600_000)
  expect(providerDeadline(new Headers({ 'retry-after': 'garbage', 'x-ratelimit-reset': 'garbage' }), now)).toBe(now)
})
