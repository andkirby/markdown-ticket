/**
 * MDT-299 (F-S1): resolveCurrentProject must not crawl discovery search paths
 * when the result is decided by the registry and the scanner's path rules.
 *
 * Evidence is collected two ways: the scanner's crawl entry point, and every
 * directory listing under the search path (a crawl lists each directory it
 * visits; a registry lookup lists none).
 */

import fs, { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { TestEnvironment } from '../../../test-lib/index.js'
import { ProjectService } from '../../ProjectService.js'
import { ProjectScanner } from '../ProjectScanner.js'

describe('ProjectService.resolveCurrentProject without a search-path crawl (MDT-299)', () => {
  let testEnv: TestEnvironment
  let configDir: string
  let searchPath: string
  let crawl: jest.SpyInstance
  let readdir: jest.SpyInstance
  let caseCounter = 0

  beforeAll(async () => {
    testEnv = new TestEnvironment()
    await testEnv.setup()
    configDir = testEnv.getConfigDirectory()
  })

  beforeEach(() => {
    caseCounter += 1
    searchPath = join(testEnv.getTempDirectory(), `case-${caseCounter}`, 'search')
    // Siblings a crawl would have to visit.
    for (let index = 0; index < 5; index++)
      mkdirSync(join(searchPath, `sibling-${index}`, 'nested'), { recursive: true })
    fs.rmSync(join(configDir, 'projects'), { recursive: true, force: true })
    mkdirSync(join(configDir, 'projects'), { recursive: true })
    writeFileSync(join(configDir, 'config.toml'), `[discovery]\nautoDiscover = true\nsearchPaths = ["${searchPath}"]\nmaxDepth = 3\n`)
    crawl = jest.spyOn(ProjectScanner.prototype, 'scanForDiscoveryConfigs')
    readdir = jest.spyOn(fs, 'readdirSync')
  })

  afterEach(() => {
    crawl.mockRestore()
    readdir.mockRestore()
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  function makeProject(dir: string, code: string): string {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '.mdt-config.toml'), `[project]\nname = "${code}"\ncode = "${code}"\nticketsPath = "docs/CRs"\n`)
    return dir
  }

  function register(file: string, body: string): void {
    writeFileSync(join(configDir, 'projects', `${file}.toml`), body)
  }

  function searchPathListings(): string[] {
    return readdir.mock.calls
      .map(call => String(call[0]))
      .filter(listed => listed === searchPath || listed.startsWith(`${searchPath}/`))
  }

  async function resolve(cwd: string) {
    readdir.mockClear()
    crawl.mockClear()
    return new ProjectService(true).resolveCurrentProject({ cwd })
  }

  it('resolves a registered in-range project from the registry alone', async () => {
    const projectPath = makeProject(join(searchPath, 'sibling-2', 'alpha'), 'ALP')
    register('alpha', `[project]\npath = "${projectPath}"\nactive = true\n`)

    const result = await resolve(projectPath)

    expect(result.data?.project.code).toBe('ALP')
    expect(crawl).not.toHaveBeenCalled()
    expect(searchPathListings()).toEqual([])
  })

  it('resolves a global-only registered project containing the cwd from the registry alone', async () => {
    const projectPath = join(searchPath, 'sibling-3', 'nested')
    register('global', `[project]\nname = "G"\ncode = "GLO"\npath = "${projectPath}"\nactive = true\n\n[metadata]\nglobalOnly = true\n`)

    const result = await resolve(projectPath)

    expect(result.data?.project.code).toBe('GLO')
    expect(crawl).not.toHaveBeenCalled()
    expect(searchPathListings()).toEqual([])
  })

  it('auto-registers an out-of-range project without a crawl', async () => {
    const projectPath = makeProject(join(searchPath, 'sibling-1', 'nested', 'beta'), 'BET')

    const result = await resolve(projectPath)

    expect(result.context).toEqual({ detectedFrom: projectPath, outOfDiscoveryRange: true })
    expect(crawl).not.toHaveBeenCalled()
    expect(searchPathListings()).toEqual([])
  })

  it('checks only the ancestors of an excluded path, not the whole tree', async () => {
    const projectPath = makeProject(join(searchPath, 'node_modules', 'gamma'), 'GAM')

    const result = await resolve(projectPath)

    expect(result.context).toEqual({ detectedFrom: projectPath, outOfDiscoveryRange: true })
    expect(crawl).not.toHaveBeenCalled()
    expect(searchPathListings()).toEqual([searchPath])
  })

  it('returns none outside every project without a crawl', async () => {
    const cwd = join(searchPath, 'sibling-4', 'nested')

    const result = await resolve(cwd)

    expect(result.data).toBeNull()
    expect(crawl).not.toHaveBeenCalled()
    expect(searchPathListings()).toEqual([])
  })

  it('still crawls for an unregistered in-range project, whose duplicate-code status needs the full scan', async () => {
    const projectPath = makeProject(join(searchPath, 'sibling-0', 'delta'), 'DEL')

    const result = await resolve(projectPath)

    expect(result.data?.autoDiscovered).toBe(true)
    expect(result.context).toEqual({ detectedFrom: projectPath })
    expect(crawl).toHaveBeenCalledTimes(1)
  })
})
