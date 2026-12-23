/**
 * MDT-300 AC-13: `discovery.maxDepth` sets how many directory levels the
 * discovery scan visits, counting the search path itself as level 1. The
 * default, 3, is the depth the scan always used, so configs that set nothing
 * or the default value find the same projects as before.
 */

import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { TestEnvironment } from '../../../test-lib/index.js'
import { ProjectManager } from '../../../tools/ProjectManager.js'
import { ProjectService } from '../../ProjectService.js'
import { discoveryScanDepth, ProjectScanner } from '../ProjectScanner.js'

describe('discovery.maxDepth (MDT-300 AC-13)', () => {
  let testEnv: TestEnvironment
  let configDir: string
  let searchPath: string
  let caseCounter = 0
  const scanner = new ProjectScanner(true)

  /** Projects at depth 0 (the search path) to 3 below it. */
  const levels = ['', 'd1', 'd1/d2', 'd1/d2/d3']

  beforeAll(async () => {
    testEnv = new TestEnvironment()
    await testEnv.setup()
    configDir = testEnv.getConfigDirectory()
  })

  beforeEach(() => {
    caseCounter += 1
    searchPath = join(testEnv.getTempDirectory(), `depth-${caseCounter}`, 'search')
    levels.forEach((relative, depth) => makeProject(join(searchPath, relative), `LV${depth}`))
    rmSync(join(configDir, 'projects'), { recursive: true, force: true })
    mkdirSync(join(configDir, 'projects'), { recursive: true })
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  function makeProject(dir: string, code: string): void {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '.mdt-config.toml'), `[project]\nname = "${code}"\ncode = "${code}"\nticketsPath = "docs/CRs"\n`)
  }

  function writeGlobalConfig(maxDepthLine: string): void {
    writeFileSync(join(configDir, 'config.toml'), `[discovery]\nautoDiscover = true\nsearchPaths = ["${searchPath}"]\n${maxDepthLine}\n`)
  }

  function scannedCodes(scanDepth?: number): string[] {
    return scanner.autoDiscoverProjects([searchPath], scanDepth).map(project => project.project.code).sort()
  }

  it('defaults to 3 levels for a missing or invalid value', () => {
    expect(discoveryScanDepth()).toBe(3)
    expect(discoveryScanDepth({})).toBe(3)
    expect(discoveryScanDepth({ maxDepth: 0 })).toBe(3)
    expect(discoveryScanDepth({ maxDepth: 2.5 })).toBe(3)
    expect(discoveryScanDepth({ maxDepth: 5 })).toBe(5)
  })

  it('keeps the previous scan result for the default depth', () => {
    expect(scannedCodes()).toEqual(['LV0', 'LV1', 'LV2'])
    expect(scannedCodes(3)).toEqual(['LV0', 'LV1', 'LV2'])
  })

  it('scans fewer or more levels for another depth, and the reachability check agrees', () => {
    expect(scannedCodes(1)).toEqual(['LV0'])
    expect(scannedCodes(4)).toEqual(['LV0', 'LV1', 'LV2', 'LV3'])

    for (const scanDepth of [1, 2, 3, 4]) {
      levels.forEach((relative, depth) => {
        expect(scanner.mayDiscover([searchPath], join(searchPath, relative), scanDepth)).toBe(depth < scanDepth)
      })
    }
  })

  it.each([
    ['no maxDepth', '', ['LV0', 'LV1', 'LV2']],
    ['the default maxDepth = 3', 'maxDepth = 3', ['LV0', 'LV1', 'LV2']],
    ['maxDepth = 2', 'maxDepth = 2', ['LV0', 'LV1']],
    ['maxDepth = 4', 'maxDepth = 4', ['LV0', 'LV1', 'LV2', 'LV3']],
  ])('getAllProjects honors %s', async (_label, maxDepthLine, expected) => {
    writeGlobalConfig(maxDepthLine)

    const codes = (await new ProjectService(true).getAllProjects(true)).map(project => project.project.code).sort()

    expect(codes).toEqual(expected)
  })

  it('registers a current project that maxDepth puts out of range, without crawling for it', async () => {
    writeGlobalConfig('maxDepth = 2')
    const crawl = jest.spyOn(ProjectScanner.prototype, 'scanForDiscoveryConfigs')

    try {
      const result = await new ProjectService(true).resolveCurrentProject({ cwd: join(searchPath, 'd1', 'd2') })

      expect(result.context).toEqual({ detectedFrom: join(searchPath, 'd1', 'd2'), outOfDiscoveryRange: true })
      expect(crawl).not.toHaveBeenCalled()
      expect(readdirSync(join(configDir, 'projects'))).toEqual(['d2.toml'])
    }
    finally {
      crawl.mockRestore()
    }
  })

  it('registers a created project exactly when the scan cannot reach it', async () => {
    writeGlobalConfig('')
    const manager = new ProjectManager(true)
    const reachable = join(searchPath, 'n1', 'n2')
    const tooDeep = join(searchPath, 'n1', 'n2', 'n3')
    mkdirSync(tooDeep, { recursive: true })

    await manager.createProject({ name: 'Reachable', code: 'REA', path: reachable })
    await manager.createProject({ name: 'Too Deep', code: 'DEEP', path: tooDeep })

    expect(readdirSync(join(configDir, 'projects')).sort()).toEqual(['n3.toml'])
    expect(existsSync(join(tooDeep, '.mdt-config.toml'))).toBe(true)
    const listed = (await new ProjectService(true).getAllProjects(true)).map(project => project.project.code)
    expect(listed).toEqual(expect.arrayContaining(['REA', 'DEEP']))
  })
})
