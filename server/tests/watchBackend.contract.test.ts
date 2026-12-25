/**
 * MDT-301: what every WatchBackend must do, run against each backend that
 * works on this platform. Real files, real watchers.
 */
import type { WatchBackend, WatchHandle, WatchTarget } from '../services/fileWatcher/watchBackend'
import * as fs from 'node:fs'
import * as os from 'node:os'
import * as path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from '@jest/globals'
import { watchBackendsUnderTest } from './utils/watchBackends'

interface Seen { type: string, file: string }

describe.each(watchBackendsUnderTest())('WatchBackend contract: $name', ({ create, strict }) => {
  let backend: WatchBackend
  let root: string
  let handles: WatchHandle[]
  let seen: Seen[]

  beforeEach(() => {
    backend = create()
    // Not resolved on purpose: on macOS the temp directory sits behind a
    // symlink, and reported paths must keep the prefix the caller passed.
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'mdt-watch-contract-'))
    handles = []
    seen = []
  })

  afterEach(async () => {
    await Promise.all(handles.map(handle => handle.close()))
    await backend.close()
    fs.rmSync(root, { recursive: true, force: true })
  })

  async function watch(target: WatchTarget): Promise<WatchHandle> {
    const handle = backend.watch(target)
    handles.push(handle)
    handle.on('add', file => seen.push({ type: 'add', file }))
      .on('change', file => seen.push({ type: 'change', file }))
      .on('unlink', file => seen.push({ type: 'unlink', file }))
      .on('error', (error) => { throw error })
    await new Promise<void>(resolve => handle.on('ready', resolve))
    return handle
  }

  async function expectEvent(type: string, file: string): Promise<void> {
    const deadline = Date.now() + 8000
    while (!seen.some(event => event.type === type && event.file === file)) {
      if (Date.now() > deadline)
        throw new Error(`no ${type} for ${path.relative(root, file)}; saw ${JSON.stringify(seen.map(e => `${e.type} ${path.relative(root, e.file)}`))}`)
      await new Promise(resolve => setTimeout(resolve, 20))
    }
  }

  const quiet = (ms = 600) => new Promise(resolve => setTimeout(resolve, ms))
  const file = (...parts: string[]) => path.join(root, ...parts)

  it('does not report files that existed before watching started', async () => {
    fs.writeFileSync(file('old.md'), 'old')
    await watch({ path: root, files: '**/*.md' })
    fs.writeFileSync(file('new.md'), 'new')
    await expectEvent('add', file('new.md'))
    expect(seen.filter(event => event.type === 'add').map(event => event.file)).toEqual([file('new.md')])
  })

  it('reports create, edit and delete, at any depth', async () => {
    await watch({ path: root, files: '**/*.md' })

    fs.writeFileSync(file('top.md'), 'one')
    await expectEvent('add', file('top.md'))
    fs.mkdirSync(file('a', 'b'), { recursive: true })
    fs.writeFileSync(file('a', 'b', 'deep.md'), 'one')
    await expectEvent('add', file('a', 'b', 'deep.md'))

    await quiet(300)
    fs.writeFileSync(file('top.md'), 'two, and longer')
    fs.writeFileSync(file('a', 'b', 'deep.md'), 'two, and longer')
    await expectEvent('change', file('top.md'))
    await expectEvent('change', file('a', 'b', 'deep.md'))

    fs.rmSync(file('top.md'))
    fs.rmSync(file('a', 'b', 'deep.md'))
    await expectEvent('unlink', file('top.md'))
    await expectEvent('unlink', file('a', 'b', 'deep.md'))
  })

  it('reports a rename as the old file going away and the new one appearing', async () => {
    fs.writeFileSync(file('before.md'), 'text')
    await watch({ path: root, files: '**/*.md' })
    fs.renameSync(file('before.md'), file('after.md'))
    await expectEvent('unlink', file('before.md'))
    await expectEvent('add', file('after.md'))
  })

  it('reports the files of a directory that is removed', async () => {
    fs.mkdirSync(file('MDT-001'))
    fs.writeFileSync(file('MDT-001', 'notes.md'), 'text')
    await watch({ path: root, files: '**/*.md' })
    fs.rmSync(file('MDT-001'), { recursive: true })
    await expectEvent('unlink', file('MDT-001', 'notes.md'))
  })

  // chokidar 3 on macOS does not look inside a directory that is moved into a
  // watched tree; the files in it stay unreported until they change. Not
  // checked on Linux, so the case is skipped for chokidar everywhere.
  const itStrict = strict ? it : it.skip
  itStrict('reports the files of a directory that is moved in', async () => {
    const outside = fs.mkdtempSync(path.join(os.tmpdir(), 'mdt-watch-contract-outside-'))
    try {
      fs.mkdirSync(path.join(outside, 'MDT-001'))
      fs.writeFileSync(path.join(outside, 'MDT-001', 'notes.md'), 'text')
      await watch({ path: root, files: '**/*.md' })
      fs.renameSync(path.join(outside, 'MDT-001'), file('MDT-001'))
      await expectEvent('add', file('MDT-001', 'notes.md'))
    }
    finally {
      fs.rmSync(outside, { recursive: true, force: true })
    }
  })

  it('reports only files that match the glob', async () => {
    fs.mkdirSync(file('sub'))
    await watch({ path: root, files: '**/*.{md,html,htm}' })
    fs.writeFileSync(file('skip.txt'), 'x')
    fs.writeFileSync(file('skip.mdx'), 'x')
    fs.writeFileSync(file('sub', 'page.html'), 'x')
    fs.writeFileSync(file('.hidden.md'), 'x')
    fs.writeFileSync(file('doc.md'), 'x')
    await expectEvent('add', file('doc.md'))
    await expectEvent('add', file('sub', 'page.html'))
    await expectEvent('add', file('.hidden.md'))
    await quiet()
    expect(seen.map(event => path.relative(root, event.file)).sort()).toEqual(['.hidden.md', 'doc.md', 'sub/page.html'])
  })

  it('keeps a one-level glob to one level', async () => {
    fs.mkdirSync(file('nested'))
    await watch({ path: root, files: '*.toml' })
    fs.writeFileSync(file('nested', 'deep.toml'), 'x')
    fs.writeFileSync(file('project.toml'), 'x')
    await expectEvent('add', file('project.toml'))
    await quiet()
    expect(seen.map(event => path.relative(root, event.file))).toEqual(['project.toml'])
  })

  it('matches a named file one directory down', async () => {
    await watch({ path: root, files: '*/HEAD' })
    fs.mkdirSync(file('feature'))
    fs.writeFileSync(file('feature', 'gitdir'), 'x')
    fs.writeFileSync(file('feature', 'HEAD'), 'ref: refs/heads/feature')
    await expectEvent('add', file('feature', 'HEAD'))
    fs.rmSync(file('feature'), { recursive: true })
    await expectEvent('unlink', file('feature', 'HEAD'))
    expect(seen.map(event => path.relative(root, event.file))).toEqual(['feature/HEAD', 'feature/HEAD'])
  })

  it('watches a single file', async () => {
    fs.writeFileSync(file('README.md'), 'one')
    await watch({ path: file('README.md') })
    fs.writeFileSync(file('OTHER.md'), 'x')
    fs.writeFileSync(file('README.md'), 'two, and longer')
    await expectEvent('change', file('README.md'))
    fs.rmSync(file('README.md'))
    await expectEvent('unlink', file('README.md'))
    expect(seen.filter(event => event.file !== file('README.md'))).toEqual([])
  })

  itStrict('reports a single watched file that is created later', async () => {
    await watch({ path: file('README.md') })
    fs.writeFileSync(file('README.md'), 'one')
    await expectEvent('add', file('README.md'))
  })

  it('reports nothing after the handle is closed, and other handles keep working', async () => {
    fs.mkdirSync(file('one'))
    fs.mkdirSync(file('two'))
    const first = await watch({ path: file('one'), files: '**/*.md' })
    await watch({ path: file('two'), files: '**/*.md' })
    await first.close()
    fs.writeFileSync(file('one', 'late.md'), 'x')
    fs.writeFileSync(file('two', 'seen.md'), 'x')
    await expectEvent('add', file('two', 'seen.md'))
    await quiet()
    expect(seen.map(event => path.relative(root, event.file))).toEqual(['two/seen.md'])
  })

  it('counts open targets and system watchers (AC-9)', async () => {
    expect(backend.stats()).toMatchObject({ backend: backend.name, targets: 0, streams: 0 })
    fs.mkdirSync(file('one'))
    fs.mkdirSync(file('two'))
    const first = await watch({ path: file('one'), files: '**/*.md' })
    await watch({ path: file('two'), files: '**/*.md' })
    const open = backend.stats()
    expect(open.targets).toBe(2)
    expect(open.streams).toBeGreaterThanOrEqual(1)
    expect(open.streams).toBeLessThanOrEqual(2)
    await first.close()
    expect(backend.stats().targets).toBe(1)
  })

  it('gives two handles on the same directory their own events', async () => {
    const other: Seen[] = []
    await watch({ path: root, files: '**/*.md' })
    const second = backend.watch({ path: root, files: '**/*.html' })
    handles.push(second)
    second.on('add', f => other.push({ type: 'add', file: f }))
    await new Promise<void>(resolve => second.on('ready', resolve))
    fs.writeFileSync(file('a.md'), 'x')
    fs.writeFileSync(file('a.html'), 'x')
    await expectEvent('add', file('a.md'))
    await quiet()
    expect(seen.map(event => path.relative(root, event.file))).toEqual(['a.md'])
    expect(other.map(event => path.relative(root, event.file))).toEqual(['a.html'])
  })
})
