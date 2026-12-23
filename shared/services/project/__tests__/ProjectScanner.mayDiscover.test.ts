/**
 * MDT-299 (F-S1): ProjectScanner.mayDiscover agrees with the crawl.
 *
 * For a fixture tree that exercises every scan rule, each config directory's
 * mayDiscover answer is compared with what scanForDiscoveryConfigs returns:
 * a scanned project must never be reported as unreachable, and directories the
 * scan rejects for path-local reasons must be reported as unreachable.
 */

import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { ProjectService } from '../../ProjectService.js'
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

  // Review finding on F-S1: the probe used the migrating discovery loader, so
  // it rewrote legacy configs that the crawl it replaces never read.
  describe('reads configs without writing them', () => {
    const legacy = '[project]\nname = "Legacy"\ncode = "LEG"\npath = "../bad-path"\n'

    it('leaves legacy configs on the probed path byte-identical', () => {
      const probeSearch = join(base, 'probe-search')
      project(join(probeSearch, 'a'), 'SHD')
      mkdirSync(join(probeSearch, 'p', 'child'), { recursive: true })
      writeFileSync(join(probeSearch, 'p', '.mdt-config.toml'), legacy.replace('LEG', 'SHD'))
      writeFileSync(join(probeSearch, 'p', 'child', '.mdt-config.toml'), legacy)

      scanner.mayDiscover([probeSearch], join(probeSearch, 'p', 'child'))
      scanner.mayDiscoverContaining([probeSearch], join(probeSearch, 'p', 'child'))

      expect(readFileSync(join(probeSearch, 'p', '.mdt-config.toml'), 'utf8')).toBe(legacy.replace('LEG', 'SHD'))
      expect(readFileSync(join(probeSearch, 'p', 'child', '.mdt-config.toml'), 'utf8')).toBe(legacy)
    })

    it('resolving a child of a shadowed parent leaves its legacy config as the crawl did', async () => {
      const configDir = mkdtempSync(join(tmpdir(), 'mdt-300-probe-config-'))
      const previousConfigDir = process.env.CONFIG_DIR
      const shadowSearch = join(base, 'shadow-search')
      project(join(shadowSearch, 'a'), 'SHD')
      project(join(shadowSearch, 'p'), 'SHD')
      mkdirSync(join(shadowSearch, 'p', 'child'), { recursive: true })
      writeFileSync(join(shadowSearch, 'p', 'child', '.mdt-config.toml'), legacy)
      writeFileSync(join(configDir, 'config.toml'), `[discovery]\nautoDiscover = true\nsearchPaths = ["${shadowSearch}"]\n`)
      process.env.CONFIG_DIR = configDir

      try {
        await expect(new ProjectService(true).resolveCurrentProject({ cwd: join(shadowSearch, 'p', 'child') }))
          .rejects
          .toThrow('Detected project configuration could not be loaded')
        expect(readFileSync(join(shadowSearch, 'p', 'child', '.mdt-config.toml'), 'utf8')).toBe(legacy)
      }
      finally {
        process.env.CONFIG_DIR = previousConfigDir
        rmSync(configDir, { recursive: true, force: true })
      }
    })
  })
})
