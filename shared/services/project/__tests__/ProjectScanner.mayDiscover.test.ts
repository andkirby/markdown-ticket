/**
 * MDT-299 (F-S1): ProjectScanner.mayDiscover agrees with the crawl.
 *
 * For a fixture tree that exercises every scan rule, each config directory's
 * mayDiscover answer is compared with what scanForDiscoveryConfigs returns:
 * a scanned project must never be reported as unreachable, and directories the
 * scan rejects for path-local reasons must be reported as unreachable.
 */

import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ProjectScanner } from '../ProjectScanner.js'

describe('ProjectScanner.mayDiscover (MDT-299)', () => {
  let base: string
  let searchPath: string
  let secondSearchPath: string
  const scanner = new ProjectScanner(true)

  function project(dir: string, code: string, id?: string): string {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '.mdt-config.toml'), `[project]\nname = "${code}"\ncode = "${code}"\n${id ? `id = "${id}"\n` : ''}ticketsPath = "docs/CRs"\n`)
    return dir
  }

  beforeAll(() => {
    base = mkdtempSync(join(tmpdir(), 'mdt-299-scanner-'))
    searchPath = join(base, 'search')
    secondSearchPath = join(base, 'second')
    project(searchPath, 'ROOT')
    project(join(searchPath, 'one'), 'ONE')
    project(join(searchPath, 'one', 'two'), 'TWO')
    project(join(searchPath, 'one', 'two', 'three'), 'THREE')
    project(join(searchPath, '.hidden', 'hid'), 'HID')
    project(join(searchPath, 'node_modules', 'nm'), 'NM')
    project(join(searchPath, 'badid'), 'BAD', 'other')
    project(join(searchPath, 'badid', 'under'), 'UNDER')
    mkdirSync(join(searchPath, 'broken'), { recursive: true })
    writeFileSync(join(searchPath, 'broken', '.mdt-config.toml'), '[project]\nname = 1\n')
    project(join(searchPath, 'broken', 'below'), 'BELOW')
    project(join(base, 'outside', 'linked'), 'LINKED')
    symlinkSync(join(base, 'outside'), join(searchPath, 'link'))
    project(join(searchPath, 'dupe'), 'DUP')
    project(join(secondSearchPath, 'dupe2'), 'DUP')
  })

  afterAll(() => {
    rmSync(base, { recursive: true, force: true })
  })

  const cases: Array<[string, boolean]> = [
    ['', true],
    ['one', true],
    ['one/two', true],
    ['one/two/three', false],
    ['.hidden/hid', false],
    ['node_modules/nm', false],
    ['badid', false],
    ['badid/under', false],
    ['broken', false],
    ['broken/below', true],
    ['link/linked', false],
    ['dupe', true],
  ]

  it.each(cases)('search/%s -> %s', (relative, expected) => {
    expect(scanner.mayDiscover([searchPath, secondSearchPath], join(searchPath, relative))).toBe(expected)
  })

  it('never reports a scanned project as unreachable', () => {
    const scanned = scanner.scanForDiscoveryConfigs([searchPath, secondSearchPath])
    expect(scanned.length).toBeGreaterThan(0)
    for (const { projectPath } of scanned)
      expect(scanner.mayDiscover([searchPath, secondSearchPath], projectPath)).toBe(true)

    const scannedReal = new Set(scanned.map(({ projectPath }) => realpathSync(projectPath)))
    for (const [relative, expected] of cases) {
      if (!expected)
        expect(scannedReal.has(realpathSync(join(searchPath, relative)))).toBe(false)
    }
    expect(scannedReal.has(realpathSync(join(secondSearchPath, 'dupe2')))).toBe(false)
  })

  it('matches by real path and reports a duplicate code as undecided', () => {
    expect(scanner.mayDiscover([secondSearchPath], realpathSync(join(secondSearchPath, 'dupe2')))).toBe(true)
    expect(scanner.mayDiscover([searchPath], join(secondSearchPath, 'dupe2'))).toBe(false)
  })

  it('finds a reachable project above a cwd, comparing real paths', () => {
    mkdirSync(join(searchPath, 'one', 'deep'), { recursive: true })
    symlinkSync(join(searchPath, 'one', 'deep'), join(base, 'cwd-link'))
    expect(scanner.mayDiscoverContaining([searchPath], join(base, 'cwd-link'))).toBe(true)
    expect(scanner.mayDiscoverContaining([searchPath], join(base, 'outside'))).toBe(false)
  })
})
