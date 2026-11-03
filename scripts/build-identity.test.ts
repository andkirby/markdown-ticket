import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { afterEach, describe, expect, test } from 'bun:test'

const temporary: string[] = []
afterEach(() => temporary.splice(0).forEach(p => rmSync(p, { recursive: true, force: true })))

function fixture(git = true) {
  const root = mkdtempSync(join(tmpdir(), 'mdt-identity-'))
  temporary.push(root)
  if (git) {
    run(root, 'init', '-q')
    writeFileSync(join(root, 'source.txt'), 'original')
    run(root, 'add', '.')
    run(root, '-c', 'user.name=Identity Test', '-c', 'user.email=identity@example.invalid', 'commit', '-qm', 'fixture')
  }
  return root
}
function run(root: string, ...args: string[]) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim()
}
async function helpers() {
  expect(existsSync(new URL('../shared/utils/buildIdentity.node.ts', import.meta.url))).toBe(true)
  return import('../shared/utils/buildIdentity.node')
}

describe('native artifact provenance', () => {
  test('a clean exact annotated stable tag captures normalized release and full commit', async () => {
    const { captureBuildIdentity } = await helpers()
    const root = fixture()
    run(root, '-c', 'user.name=Identity Test', '-c', 'user.email=identity@example.invalid', 'tag', '-am', 'release', 'v1.2.3')
    const identity = captureBuildIdentity('backend', root)
    expect(identity).toMatchObject({ schemaVersion: 1, component: 'backend', version: '1.2.3', commit: run(root, 'rev-parse', 'HEAD'), source: 'release', dirty: false })
    expect(identity.buildId).toMatch(/^[\da-f-]{36}$/)
    expect(captureBuildIdentity('backend', root).buildId).not.toBe(identity.buildId)
  })

  test.each(['modified', 'untracked', 'ahead', 'prerelease', 'ambiguous', 'invalid-version'])('%s source never claims a stable release', async (state) => {
    const { captureBuildIdentity } = await helpers()
    const root = fixture()
    run(root, 'tag', state === 'prerelease' ? 'v1.2.3-beta.1' : state === 'invalid-version' ? 'v01.2.3' : 'v1.2.3')
    if (state === 'modified')
      writeFileSync(join(root, 'source.txt'), 'changed')
    if (state === 'untracked')
      writeFileSync(join(root, 'new.txt'), 'changed')
    if (state === 'ahead')
      run(root, '-c', 'user.name=Identity Test', '-c', 'user.email=identity@example.invalid', 'commit', '--allow-empty', '-qm', 'ahead')
    if (state === 'ambiguous')
      run(root, 'tag', 'v2.0.0')
    const identity = captureBuildIdentity('cli', root)
    expect(identity.source).toBe('development')
    expect(identity.version).toBeNull()
    expect(identity.commit).toBe(run(root, 'rev-parse', 'HEAD'))
    expect(identity.dirty).toBe(state === 'modified' || state === 'untracked')
  })

  test('absent metadata is unknown, not package version or an enclosing repository', async () => {
    const { captureBuildIdentity } = await helpers()
    const root = fixture(false)
    writeFileSync(join(root, 'package.json'), '{"version":"9.9.9"}')
    expect(captureBuildIdentity('frontend', root)).toMatchObject({ source: 'unknown', version: null, commit: null, dirty: null })
    const nested = fixture()
    const child = join(nested, 'child')
    // A directory inside a repository is not a separate build root.
    expect(captureBuildIdentity('frontend', child).source).toBe('unknown')
  })

  test('validated artifact snapshots are frozen and unaffected by later disk changes', async () => {
    const { captureBuildIdentity, readBuildIdentity } = await helpers()
    const root = fixture()
    run(root, 'tag', 'v1.2.3')
    const file = pathToFileURL(join(root, 'build-identity.json'))
    const original = captureBuildIdentity('backend', root)
    writeFileSync(file, JSON.stringify(original))
    const snapshot = readBuildIdentity(file, 'backend')
    writeFileSync(file, '{}')
    expect(snapshot).toEqual(original)
    expect(Object.isFrozen(snapshot)).toBe(true)
    expect(readBuildIdentity(file, 'backend').source).toBe('unknown')
  })

  test('missing, malformed, inconsistent and wrong-component manifests fail to unknown', async () => {
    const { captureBuildIdentity, readBuildIdentity } = await helpers()
    const root = fixture()
    run(root, 'tag', 'v1.2.3')
    const file = pathToFileURL(join(root, 'build-identity.json'))
    expect(readBuildIdentity(file, 'backend').source).toBe('unknown')
    const valid = captureBuildIdentity('backend', root)
    for (const content of ['bad json', JSON.stringify({ ...valid, component: 'cli' }), JSON.stringify({ ...valid, dirty: true }), JSON.stringify({ ...valid, commit: 'oops' }), JSON.stringify({ ...valid, secret: 'must-not-leak' })]) {
      writeFileSync(file, content)
      const identity = readBuildIdentity(file, 'backend')
      expect(identity).toEqual({ schemaVersion: 1, component: 'backend', source: 'unknown', version: null, commit: null, dirty: null, buildId: null })
    }
  })
})
