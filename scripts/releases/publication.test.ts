/** MDT-276: exact publication, real Git boundaries and out-of-process provider acceptance. */
import type { PublicationInput, PublicationPorts } from './publication'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'bun:test'

const roots: string[] = []
afterEach(() => roots.splice(0).forEach(path => rmSync(path, { recursive: true, force: true })))
const input: PublicationInput = { repository: 'example/project', tag: 'v1.2.3', commit: 'a'.repeat(40), notes: 'Release notes\n' }
async function modules() {
  expect(existsSync(new URL('./publication.ts', import.meta.url))).toBe(true)
  return { policy: await import('./publication'), adapters: await import('./adapters') }
}
function release(overrides: Record<string, unknown> = {}) {
  return { id: 31, tag_name: input.tag, name: input.tag, body: input.notes, draft: false, prerelease: false, html_url: `https://github.com/${input.repository}/releases/tag/${input.tag}`, ...overrides }
}
function fixture() {
  let stored: unknown = null
  let creates = 0
  let reads = 0
  let verifies = 0
  const ports: PublicationPorts = {
    source: { verify: async () => {
      verifies++
    } },
    provider: {
      resolveTag: async () => input.commit,
      findRelease: async () => stored,
      readRelease: async () => {
        reads++
        return stored
      },
      createRelease: async (payload) => {
        creates++
        stored = release()
        expect(payload).toMatchObject({ tag_name: input.tag, target_commitish: input.commit, body: input.notes, draft: false, prerelease: false })
        return stored
      },
    },
  }
  return { ports, set: (value: unknown) => {
    stored = value
  }, counts: () => ({ creates, reads, verifies }) }
}
async function code(promise: Promise<unknown>, expected: string) {
  try {
    await promise
    throw new Error('Expected failure')
  }
  catch (error) {
    expect(error).toHaveProperty('code', expected)
    expect(String(error)).not.toContain('secret-fixture')
  }
}
describe('publication policy', () => {
  test('local preparation has no upstream calls and is never publication success', async () => {
    const { policy } = await modules()
    const f = fixture()
    f.ports.provider.resolveTag = async () => {
      throw new Error('network must not run')
    }
    expect(await policy.publishStableRelease(input, f.ports, false)).toMatchObject({ status: 'prepared', commit: input.commit, version: '1.2.3' })
    expect(f.counts()).toEqual({ creates: 0, reads: 0, verifies: 1 })
  })
  test('create is accepted only after persisted readback; replay never posts again', async () => {
    const { policy } = await modules()
    const f = fixture()
    expect(await policy.publishStableRelease(input, f.ports, true)).toMatchObject({ status: 'published', releaseId: 31, commit: input.commit })
    expect(f.counts().reads).toBe(1)
    expect(await policy.publishStableRelease(input, f.ports, true)).toMatchObject({ status: 'replayed', releaseId: 31 })
    expect(f.counts().creates).toBe(1)
  })
  test('lost create response reconciles the persisted release without a second POST', async () => {
    const { policy } = await modules()
    const f = fixture()
    let attempts = 0
    f.ports.provider.createRelease = async () => {
      attempts++
      f.set(release())
      throw new Error('secret-fixture lost response')
    }
    expect(await policy.publishStableRelease(input, f.ports, true)).toMatchObject({ status: 'reconciled', releaseId: 31 })
    expect(attempts).toBe(1)
  })
  test.each([{ body: 'different' }, { tag_name: 'v9.0.0' }, { name: 'different' }, { draft: true }, { prerelease: true }, { html_url: 'https://evil.invalid/release' }])('conflicting existing release fails without mutation: %j', async (change) => {
    const { policy } = await modules()
    const f = fixture()
    f.set(release(change))
    await code(policy.publishStableRelease(input, f.ports, true), 'release-conflict')
    expect(f.counts().creates).toBe(0)
  })
  test.each(['main', 'v1.0.0-beta.1', 'v01.2.3', '--help'])('rejects nonstable/unsafe tag %s before I/O', async (tag) => {
    const { policy } = await modules()
    const f = fixture()
    await code(policy.publishStableRelease({ ...input, tag }, f.ports, true), 'invalid-input')
    expect(f.counts().verifies).toBe(0)
  })
  test.each([{ commit: 'main' }, { repository: '../project' }, { repository: 'example/../project' }, { notes: '' }, { notes: 'x'.repeat(131073) }])('rejects invalid identity or notes before I/O', async (change) => {
    const { policy } = await modules()
    await code(policy.publishStableRelease({ ...input, ...change }, fixture().ports, true), 'invalid-input')
  })
  test('remote tag mismatch prevents any creation', async () => {
    const { policy } = await modules()
    const f = fixture()
    f.ports.provider.resolveTag = async () => 'b'.repeat(40)
    await code(policy.publishStableRelease(input, f.ports, true), 'source-mismatch')
    expect(f.counts().creates).toBe(0)
  })
  test('tag moving before POST is detected instead of silently creating from a new commit', async () => {
    const { policy } = await modules()
    const f = fixture()
    let calls = 0
    f.ports.provider.resolveTag = async () => ++calls === 1 ? input.commit : 'b'.repeat(40)
    await code(policy.publishStableRelease(input, f.ports, true), 'source-mismatch')
    expect(f.counts().creates).toBe(0)
  })
  test('source movement after creation and failed readback never claim success', async () => {
    const { policy } = await modules()
    const f = fixture()
    let calls = 0
    f.ports.provider.resolveTag = async () => ++calls <= 2 ? input.commit : 'b'.repeat(40)
    await code(policy.publishStableRelease(input, f.ports, true), 'publication-uncertain')
    const g = fixture()
    g.ports.provider.readRelease = async () => {
      throw new Error('secret-fixture')
    }
    await code(policy.publishStableRelease(input, g.ports, true), 'publication-uncertain')
  })
  test('provider failure is sanitized and an unobserved create is uncertain', async () => {
    const { policy } = await modules()
    const f = fixture()
    f.ports.provider.findRelease = async () => {
      throw new Error('secret-fixture provider details')
    }
    await code(policy.publishStableRelease(input, f.ports, true), 'provider-failed')
    const g = fixture()
    g.ports.provider.createRelease = async () => {
      throw new Error('secret-fixture')
    }
    await code(policy.publishStableRelease(input, g.ports, true), 'publication-uncertain')
  })
})
function git(root: string, ...args: string[]) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}
function gitFixture(annotated: boolean) {
  const root = mkdtempSync(join(tmpdir(), 'mdt-publication-'))
  roots.push(root)
  git(root, 'init', '-q')
  writeFileSync(join(root, 'source'), 'original')
  git(root, 'add', '.')
  git(root, '-c', 'user.name=Publication Test', '-c', 'user.email=publication@example.invalid', 'commit', '-qm', 'fixture')
  git(root, 'remote', 'add', 'origin', `https://github.com/${input.repository}.git`)
  if (annotated)
    git(root, '-c', 'user.name=Publication Test', '-c', 'user.email=publication@example.invalid', 'tag', '-am', 'fixture', input.tag)
  else
    git(root, 'tag', input.tag)
  return { root, selected: { ...input, commit: git(root, 'rev-parse', 'HEAD') } }
}
describe('real source and provider command adapters', () => {
  test.each([false, true])('exact existing local lightweight/annotated tag stays pinned after branch advance (%s)', async (annotated) => {
    const { adapters } = await modules()
    const f = gitFixture(annotated)
    git(f.root, '-c', 'user.name=Publication Test', '-c', 'user.email=publication@example.invalid', 'commit', '--allow-empty', '-qm', 'branch advances')
    await adapters.createGitSource(f.root).verify(f.selected)
    await code(adapters.createGitSource(f.root).verify({ ...f.selected, commit: git(f.root, 'rev-parse', 'HEAD') }), 'source-mismatch')
    git(f.root, 'remote', 'set-url', 'origin', 'https://github.com/wrong/project.git')
    await code(adapters.createGitSource(f.root).verify(f.selected), 'source-mismatch')
  })
  test('annotated remote tag is dereferenced; fixed host and argv keep token/commands out of arguments', async () => {
    const { adapters } = await modules()
    const calls: string[][] = []
    const provider = adapters.createGitHubProvider(input.repository, async (_binary, args) => {
      calls.push(args)
      return JSON.stringify({ object: args.includes(`repos/${input.repository}/git/ref/tags/${input.tag}`) ? { type: 'tag', sha: 'b'.repeat(40) } : { type: 'commit', sha: input.commit } })
    })
    expect(await provider.resolveTag(input.tag)).toBe(input.commit)
    expect(calls).toHaveLength(2)
    for (const args of calls) {
      expect(args).toContain('--hostname')
      expect(args).toContain('github.com')
      expect(args.join(' ')).not.toContain('secret-fixture')
    }
  })
  test('malformed/cyclic remote tag and provider errors fail boundedly', async () => {
    const { adapters } = await modules()
    let calls = 0
    const cyclic = adapters.createGitHubProvider(input.repository, async () => {
      calls++
      return JSON.stringify({ object: { type: 'tag', sha: 'b'.repeat(40) } })
    })
    await code(cyclic.resolveTag(input.tag), 'provider-failed')
    expect(calls).toBeLessThanOrEqual(8)
    await code(adapters.createGitHubProvider(input.repository, async () => '{invalid').resolveTag(input.tag), 'provider-failed')
  })
  test('actual maintainer command defaults local and handles create/lost-response/replay/conflict through a subprocess provider fixture', async () => {
    await modules()
    const f = gitFixture(true)
    const bin = join(f.root, 'bin')
    mkdirSync(bin)
    const state = join(f.root, 'provider.json')
    const log = join(f.root, 'calls.jsonl')
    const notes = join(f.root, 'notes.md')
    writeFileSync(notes, input.notes)
    writeFileSync(state, JSON.stringify({ commit: f.selected.commit, release: null, lost: true }))
    writeFileSync(join(bin, 'gh'), `#!/usr/bin/env bun
import {readFileSync,writeFileSync,appendFileSync} from 'node:fs';
const path=process.env.MDT_PUBLICATION_FIXTURE;const state=JSON.parse(readFileSync(path));const args=process.argv.slice(2);const endpoint=args[args.indexOf('--hostname')+2];const method=args[args.indexOf('--method')+1];appendFileSync(process.env.MDT_PUBLICATION_LOG,JSON.stringify({method,endpoint})+'\\n');
let result;if(endpoint.includes('/git/ref/'))result={object:{type:'commit',sha:state.commit}};
else if(method==='POST'){const body=await Bun.stdin.json();state.release={id:31,...body,html_url:'https://github.com/example/project/releases/tag/v1.2.3'};writeFileSync(path,JSON.stringify(state));if(state.lost){console.error('lost response fixture');process.exit(1)}result=state.release}
else if(state.release)result=state.release;else{console.error('HTTP 404');process.exit(1)}
console.log(JSON.stringify(result));
`, { mode: 0o755 })
    const command = new URL('../publish-stable-release.ts', import.meta.url).pathname
    const args = [command, '--repository', input.repository, '--tag', input.tag, '--commit', f.selected.commit, '--notes', notes]
    const invoke = (publish = false) => Bun.spawnSync([process.execPath, ...args, ...(publish ? ['--publish'] : [])], { cwd: f.root, env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, MDT_PUBLICATION_FIXTURE: state, MDT_PUBLICATION_LOG: log, GH_TOKEN: 'secret-fixture' } })
    const prepared = invoke()
    expect(prepared.exitCode).toBe(0)
    expect(JSON.parse(prepared.stdout.toString()).status).toBe('prepared')
    expect(existsSync(log)).toBe(false)
    const published = invoke(true)
    expect(published.exitCode).toBe(0)
    expect(JSON.parse(published.stdout.toString()).status).toBe('reconciled')
    const replay = invoke(true)
    expect(replay.exitCode).toBe(0)
    expect(JSON.parse(replay.stdout.toString()).status).toBe('replayed')
    writeFileSync(notes, 'conflicting notes')
    const conflict = invoke(true)
    expect(conflict.exitCode).toBe(1)
    expect(JSON.parse(conflict.stderr.toString()).error).toBe('release-conflict')
    const calls = readFileSync(log, 'utf8').trim().split('\n').map(line => JSON.parse(line) as {
      method: string
    })
    expect(calls.filter(call => call.method === 'POST')).toHaveLength(1)
    for (const result of [prepared, published, replay, conflict])
      expect(result.stdout.toString() + result.stderr.toString()).not.toContain('secret-fixture')
  })
})

describe('notes input boundary', () => {
  test('rejects a FIFO promptly instead of blocking on a nonregular input', async () => {
    const f = gitFixture(false)
    const path = join(f.root, 'notes.pipe')
    execFileSync('mkfifo', [path])
    const command = new URL('../publish-stable-release.ts', import.meta.url).pathname
    const child = Bun.spawn([process.execPath, command, '--repository', input.repository, '--tag', input.tag, '--commit', f.selected.commit, '--notes', path], { cwd: f.root, stdout: 'pipe', stderr: 'pipe' })
    const deadline = setTimeout(() => child.kill('SIGKILL'), 1500)
    try {
      expect(await child.exited).toBe(1)
      expect(JSON.parse(await new Response(child.stderr).text()).error).toBe('invalid-input')
    }
    finally {
      clearTimeout(deadline)
    }
  })
  test('rejects malformed UTF-8 instead of publishing replacement characters', () => {
    const f = gitFixture(false)
    const path = join(f.root, 'invalid.md')
    writeFileSync(path, new Uint8Array([0xC3, 0x28]))
    const command = new URL('../publish-stable-release.ts', import.meta.url).pathname
    const result = Bun.spawnSync([process.execPath, command, '--repository', input.repository, '--tag', input.tag, '--commit', f.selected.commit, '--notes', path], { cwd: f.root })
    expect(result.exitCode).toBe(1)
    expect(JSON.parse(result.stderr.toString()).error).toBe('invalid-input')
  })
  test('valid UTF-8 with a BOM keeps the exact notes byte digest', () => {
    const f = gitFixture(false)
    const path = join(f.root, 'bom.md')
    const bytes = new Uint8Array([0xEF, 0xBB, 0xBF, 0x4F, 0x4B, 0x0A])
    writeFileSync(path, bytes)
    const command = new URL('../publish-stable-release.ts', import.meta.url).pathname
    const result = Bun.spawnSync([process.execPath, command, '--repository', input.repository, '--tag', input.tag, '--commit', f.selected.commit, '--notes', path], { cwd: f.root })
    expect(result.exitCode).toBe(0)
    expect(JSON.parse(result.stdout.toString()).notesSha256).toBe(new Bun.CryptoHasher('sha256').update(bytes).digest('hex'))
  })
})
