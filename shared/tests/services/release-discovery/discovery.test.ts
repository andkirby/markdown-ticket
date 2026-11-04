import type { BuildIdentity } from '@mdt/domain-contracts'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'bun:test'
import { ReleaseDiscoveryService } from '../../../services/release-discovery/ReleaseDiscoveryService.js'

const identity: BuildIdentity = { schemaVersion: 1, component: 'backend', version: '1.2.3', source: 'release', commit: 'a'.repeat(40), dirty: false, buildId: '11111111-1111-4111-8111-111111111111' }
const release = (version = '1.3.0') => ({ id: 42, tag_name: `v${version}`, html_url: `https://github.com/andkirby/markdown-ticket/releases/tag/v${version}`, published_at: '2026-11-04T12:00:00Z', draft: false, prerelease: false })
const handles: ReleaseDiscoveryService[] = []
const dirs: string[] = []
afterEach(async () => {
  await Promise.all(handles.splice(0).map(h => h.stop()))
  await Promise.all(dirs.splice(0).map(dir => rm(dir, { recursive: true, force: true })))
})
async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), 'mdt-271-'))
  dirs.push(directory)
  let enabled = true
  let time = Date.parse('2026-11-04T13:00:00Z')
  const requests: RequestInit[] = []
  const urls: string[] = []
  let respond: (init?: RequestInit) => Promise<Response> = async () => Response.json(release(), { headers: { ETag: '"one"' } })
  const timers: { delay: number, run: () => void, cancelled: boolean }[] = []
  function create(build = identity) {
    const h = new ReleaseDiscoveryService({ directory, identity: build, readEnabled: async () => enabled, now: () => time, fetch: async (url, init) => {
      urls.push(String(url))
      requests.push(init ?? {})
      return respond(init)
    }, schedule: (run, delay) => {
      const timer = { delay, run, cancelled: false }
      timers.push(timer)
      return () => {
        timer.cancelled = true
      }
    } })
    handles.push(h)
    return h
  }
  return { directory, requests, urls, timers, create, advance: (ms: number) => {
    time += ms
  }, enable: (v: boolean) => {
    enabled = v
  }, respond: (fn: typeof respond) => {
    respond = fn
  } }
}

describe('MDT-271 durable installation discovery', () => {
  test('disabled default performs no upstream request or budget write', async () => {
    const f = await fixture()
    f.enable(false)
    const h = f.create()
    await h.start()
    expect((await h.check()).state).toBe('disabled')
    expect(f.requests).toHaveLength(0)
    expect(await readFile(join(f.directory, 'updates/control.json')).catch(() => null)).toBeNull()
    expect(f.timers.filter(t => !t.cancelled)).toHaveLength(0)
  })
  test.each([['1.3.0', 'update-available'], ['1.2.3', 'up-to-date'], ['1.2.2', 'up-to-date'], ['1.10.0', 'update-available']])('compares stable %s numerically as %s', async (version, expected) => {
    const f = await fixture()
    f.respond(async () => Response.json(release(version)))
    const state = await f.create().check()
    expect(state.comparison).toBe(expected)
    expect(state.state).toBe('available')
    expect(state.freshness).toBe('fresh')
  })
  test('unknown and development identities remain non-comparable', async () => {
    for (const build of [{ ...identity, source: 'unknown' as const, version: null, commit: null, dirty: null, buildId: null }, { ...identity, source: 'development' as const, version: null, dirty: true }]) {
      const f = await fixture()
      expect((await f.create(build).check()).comparison).toBe('non-comparable')
    }
  })
  test.each([{ draft: true }, { prerelease: true }, { tag_name: 'v2.0.0-rc.1' }, { tag_name: 'v01.2.3' }, { html_url: 'https://attacker.invalid/release' }, { published_at: 'garbage' }, { id: -1 }])('rejects unsafe feed metadata %j', async (override) => {
    const f = await fixture()
    f.respond(async () => Response.json({ ...release(), ...override }))
    const s = await f.create().check()
    expect(s.state).toBe('unavailable')
    expect(s.error).toBe('invalid-response')
    expect(s.candidate).toBeNull()
  })
  test('same-process callers and a second service share one durable reservation', async () => {
    const f = await fixture()
    let finish!: () => void
    let entered!: () => void
    const started = new Promise<void>((r) => {
      entered = r
    })
    const block = new Promise<void>((r) => {
      finish = r
    })
    f.respond(async () => {
      entered()
      await block
      return Response.json(release())
    })
    const a = f.create()
    const b = f.create()
    const one = a.check()
    await started
    const two = a.check()
    expect((await b.check()).checking).toBe(true)
    expect(f.requests).toHaveLength(1)
    finish()
    await Promise.all([one, two])
    await b.check()
    expect(f.requests).toHaveLength(1)
    expect((await b.snapshot()).installationId).toBe((await a.snapshot()).installationId)
  })
  test('200, restart and conditional 304 preserve candidate and ETag with refreshed time', async () => {
    const f = await fixture()
    const a = f.create()
    const first = await a.check()
    await a.stop()
    f.advance(60_000)
    f.respond(async () => new Response(null, { status: 304 }))
    const b = f.create()
    const second = await b.check()
    expect(new Headers(f.requests[1]?.headers).get('If-None-Match')).toBe('"one"')
    expect(second.candidate).toEqual(first.candidate)
    expect(second.lastSuccessAt).not.toBe(first.lastSuccessAt)
    expect(second.freshness).toBe('fresh')
    expect(second.installationId).toBe(first.installationId)
  })
  test('304 without cache is unavailable and next eligible request is unconditional', async () => {
    const f = await fixture()
    f.respond(async () => new Response(null, { status: 304 }))
    const h = f.create()
    expect((await h.check()).error).toBe('invalid-response')
    f.advance(60_000)
    f.respond(async () => Response.json(release()))
    expect((await h.check()).state).toBe('available')
    expect(new Headers(f.requests[1]?.headers).has('If-None-Match')).toBe(false)
  })
  test.each([[404, 'no-release'], [403, 'rate-limited'], [429, 'rate-limited'], [502, 'upstream'], [302, 'upstream']])('status %s stays unavailable as %s with last-known data', async (status, error) => {
    const f = await fixture()
    const h = f.create()
    const good = await h.check()
    f.advance(60_000)
    f.respond(async () => new Response('private body', { status }))
    const failed = await h.check()
    expect(failed.state).toBe('unavailable')
    expect(failed.error).toBe(error)
    expect(failed.candidate).toEqual(good.candidate)
    expect(failed.lastSuccessAt).toBe(good.lastSuccessAt)
    expect(failed.freshness).toBe('stale')
  })
  test('network, malformed and streamed oversized bodies are categorized without leakage', async () => {
    for (const [response, error] of [
      [async () => {
        throw new Error('/secret/token')
      }, 'network'],
      [async () => new Response('{broken'), 'invalid-response'],
      [async () => new Response('x'.repeat(256 * 1024 + 1)), 'response-too-large'],
    ] as const) {
      const f = await fixture()
      f.respond(response)
      const s = await f.create().check()
      expect(s.error).toBe(error)
      expect(JSON.stringify(s)).not.toContain('/secret')
      expect(JSON.stringify(s)).not.toContain(f.directory)
    }
  })
  test('retry-after persists across restart and toggling; reset headers can extend it', async () => {
    const f = await fixture()
    f.respond(async () => new Response(null, { status: 429, headers: { 'Retry-After': '7200', 'X-RateLimit-Remaining': '0', 'X-RateLimit-Reset': String(Date.parse('2026-11-04T16:00:00Z') / 1000) } }))
    const a = f.create()
    expect((await a.check()).nextAllowedAt).toBe('2026-11-04T16:00:00.000Z')
    await a.stop()
    const b = f.create()
    f.enable(false)
    await b.refreshConfiguration()
    f.enable(true)
    await b.refreshConfiguration()
    f.advance(7_200_000)
    await b.check()
    expect(f.requests).toHaveLength(1)
    f.advance(3_600_000)
    await b.check()
    expect(f.requests).toHaveLength(2)
  })
  test('anonymous 304 consumes the same hard cooldown', async () => {
    const f = await fixture()
    const h = f.create()
    await h.check()
    f.advance(60_000)
    f.respond(async () => new Response(null, { status: 304 }))
    await h.check()
    await h.check()
    expect(f.requests).toHaveLength(2)
  })
  test('corrupt cache cannot erase the persisted provider deadline', async () => {
    const f = await fixture()
    const a = f.create()
    await a.check()
    f.advance(60_000)
    f.respond(async () => new Response(null, { status: 429, headers: { 'Retry-After': '7200' } }))
    await a.check()
    await a.stop()
    await writeFile(join(f.directory, 'updates/cache.json'), '{broken')
    const b = f.create()
    expect((await b.check()).state).toBe('unavailable')
    expect(f.requests).toHaveLength(2)
    f.advance(7_200_000)
    f.respond(async () => Response.json(release()))
    expect((await b.check()).state).toBe('available')
  })
  test('corrupt control fails closed without breaking read access', async () => {
    const f = await fixture()
    const h = f.create()
    await h.check()
    await writeFile(join(f.directory, 'updates/control.json'), '{}')
    f.advance(60_000)
    expect((await h.check()).error).toBe('storage')
    expect(f.requests).toHaveLength(1)
  })
  test('request target and headers cannot accept external inputs or credentials', async () => {
    const f = await fixture()
    await f.create().check()
    expect(f.urls).toEqual(['https://api.github.com/repos/andkirby/markdown-ticket/releases/latest'])
    expect(f.requests[0]?.redirect).toBe('manual')
    expect(new Headers(f.requests[0]?.headers).has('authorization')).toBe(false)
  })
  test('disable aborts and settles in-flight work; no new timer survives', async () => {
    const f = await fixture()
    let entered!: () => void
    const started = new Promise<void>((r) => {
      entered = r
    })
    f.respond(async init => new Promise((_resolve, reject) => {
      entered()
      init?.signal?.addEventListener('abort', () => reject(new Error('abort')), { once: true })
    }))
    const h = f.create()
    await h.start()
    const checking = h.check()
    await started
    f.enable(false)
    await h.refreshConfiguration()
    await checking
    expect((await h.snapshot()).state).toBe('disabled')
    expect(f.timers.filter(t => !t.cancelled)).toHaveLength(0)
  })
  test('stop awaits a transport that ignores abort and prevents post-stop writes', async () => {
    const f = await fixture()
    let finish!: () => void
    let entered!: () => void
    const started = new Promise<void>((r) => {
      entered = r
    })
    const blocked = new Promise<void>((r) => {
      finish = r
    })
    f.respond(async () => {
      entered()
      await blocked
      return Response.json(release())
    })
    const h = f.create()
    const work = h.check()
    await started
    let stopped = false
    const stopping = h.stop().then(() => {
      stopped = true
    })
    await new Promise(r => setTimeout(r, 15))
    expect(stopped).toBe(false)
    finish()
    await Promise.all([work, stopping])
    const before = await readFile(join(f.directory, 'updates/control.json'), 'utf8')
    f.advance(86_400_000)
    await h.check()
    expect(await readFile(join(f.directory, 'updates/control.json'), 'utf8')).toBe(before)
    expect(f.requests).toHaveLength(1)
  })
  test('runtime construction has no timers and scheduled cadence differs from manual cooldown', async () => {
    const f = await fixture()
    const h = f.create()
    expect(f.timers).toHaveLength(0)
    await h.start()
    const first = f.timers.find(t => !t.cancelled)
    expect(first?.delay).toBe(0)
    await h.check()
    expect(f.timers.filter(t => !t.cancelled).at(-1)?.delay).toBe(6 * 3_600_000)
    f.advance(60_000)
    await h.check()
    expect(f.requests).toHaveLength(2)
  })
})

test('an earlier failing backend observes another backend successful authoritative snapshot', async () => {
  const f = await fixture()
  f.respond(async () => {
    throw new Error('offline')
  })
  const first = f.create()
  expect((await first.check()).error).toBe('network')
  f.advance(60_000)
  f.respond(async () => Response.json(release()))
  expect((await f.create().check()).state).toBe('available')
  expect((await first.snapshot()).state).toBe('available')
  expect((await first.snapshot()).error).toBeNull()
})

test('a stale scheduled timer rechecks the shared scheduled deadline under lease', async () => {
  const f = await fixture()
  let enter!: () => void
  let finish!: () => void
  const entered = new Promise<void>((resolve) => {
    enter = resolve
  })
  const blocked = new Promise<void>((resolve) => {
    finish = resolve
  })
  f.respond(async () => {
    enter()
    await blocked
    return Response.json(release())
  })
  const a = f.create()
  const b = f.create()
  await a.start()
  const first = a.check()
  await entered
  await b.start()
  const staleTimer = f.timers.filter(t => !t.cancelled).at(-1)
  expect(staleTimer?.delay).toBe(60_000)
  finish()
  await first
  f.advance(60_000)
  staleTimer!.run()
  // Join the scheduled transition before checking its result.
  await b.check()
  expect(f.requests).toHaveLength(1)
  // A distinct explicit manual action is allowed after the hard cooldown.
  await b.check()
  expect(f.requests).toHaveLength(2)
})
