import type { StableCandidate } from '@mdt/domain-contracts'
import { GitHubStableReleaseSchema, ReleaseETagSchema, StableCandidateSchema } from '@mdt/domain-contracts'
import { DiscoveryFailure, providerDeadline, RELEASE_ENDPOINT, RESPONSE_LIMIT } from './policy.js'

export type ReleaseFetch = (url: string, init: RequestInit) => Promise<Response>
export function validETag(value: string | null) {
  const result = ReleaseETagSchema.safeParse(value)
  return result.success ? result.data : null
}

export async function fetchRelease(options: {
  fetch: ReleaseFetch
  signal: AbortSignal
  etag: string | null
  now: () => number
  saveDeadline: (deadline: number) => Promise<void>
  timeoutMs?: number
}): Promise<{ candidate: StableCandidate | null, etag: string | null, notModified: boolean }> {
  const controller = new AbortController()
  let timedOut = false
  const abort = () => controller.abort()
  options.signal.addEventListener('abort', abort, { once: true })
  if (options.signal.aborted)
    abort()
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, options.timeoutMs ?? 8000)
  timer.unref?.()
  try {
    const headers = new Headers({ 'Accept': 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'markdown-ticket-release-discovery' })
    if (options.etag)
      headers.set('If-None-Match', options.etag)
    const response = await options.fetch(RELEASE_ENDPOINT, { headers, signal: controller.signal, redirect: 'manual' })
    await options.saveDeadline(providerDeadline(response.headers, options.now()))
    if (controller.signal.aborted) {
      await response.body?.cancel()
      throw new DiscoveryFailure(timedOut ? 'timeout' : 'interrupted')
    }
    const etag = validETag(response.headers.get('etag'))
    if (response.status === 304)
      return { candidate: null, etag, notModified: true }
    if (response.status !== 200) {
      await response.body?.cancel()
      throw new DiscoveryFailure(response.status === 404 ? 'no-release' : [403, 429].includes(response.status) ? 'rate-limited' : 'upstream')
    }
    const declared = response.headers.get('content-length')
    if (declared && Number(declared) > RESPONSE_LIMIT) {
      await response.body?.cancel()
      throw new DiscoveryFailure('response-too-large')
    }
    if (!response.body)
      throw new DiscoveryFailure('invalid-response')
    const reader = response.body.getReader()
    const buffer = new Uint8Array(RESPONSE_LIMIT)
    let size = 0
    try {
      while (true) {
        const chunk = await reader.read()
        if (controller.signal.aborted)
          throw new DiscoveryFailure(timedOut ? 'timeout' : 'interrupted')
        if (chunk.done)
          break
        if (size + chunk.value.byteLength > RESPONSE_LIMIT)
          throw new DiscoveryFailure('response-too-large')
        buffer.set(chunk.value, size)
        size += chunk.value.byteLength
      }
    }
    finally {
      await reader.cancel().catch(() => {})
      reader.releaseLock()
    }
    let raw: unknown
    try {
      raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, size)))
    }
    catch {
      throw new DiscoveryFailure('invalid-response')
    }
    const parsed = GitHubStableReleaseSchema.safeParse(raw)
    if (!parsed.success || !parsed.data.tag_name.startsWith('v'))
      throw new DiscoveryFailure('invalid-response')
    const candidate = StableCandidateSchema.safeParse({ id: parsed.data.id, version: parsed.data.tag_name.slice(1), url: parsed.data.html_url, publishedAt: parsed.data.published_at })
    if (!candidate.success)
      throw new DiscoveryFailure('invalid-response')
    return { candidate: candidate.data, etag, notModified: false }
  }
  catch (error) {
    if (error instanceof DiscoveryFailure)
      throw error
    throw new DiscoveryFailure(timedOut ? 'timeout' : options.signal.aborted ? 'interrupted' : 'network')
  }
  finally {
    clearTimeout(timer)
    options.signal.removeEventListener('abort', abort)
  }
}
