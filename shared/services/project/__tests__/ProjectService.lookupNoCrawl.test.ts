/**
 * MDT-299 T1: getProjectByCodeOrId answers from the registry when a registered
 * project matches, and returns the same project as the crawl-based lookup in
 * every case, including duplicate-code precedence.
 */

import type { Project } from '../../../models/Project.js'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { TestEnvironment } from '../../../test-lib/index.js'
import { ProjectService } from '../../ProjectService.js'
import { ProjectScanner } from '../ProjectScanner.js'

describe('ProjectService.getProjectByCodeOrId without a search-path crawl (MDT-299 T1)', () => {
  let testEnv: TestEnvironment
  let configDir: string
  let root: string
  let searchPath: string
  let crawl: jest.SpyInstance
  let caseCounter = 0

  beforeAll(async () => {
    testEnv = new TestEnvironment()
    await testEnv.setup()
    configDir = testEnv.getConfigDirectory()
  })

  beforeEach(() => {
    caseCounter += 1
    root = join(testEnv.getTempDirectory(), `lookup-${caseCounter}`)
    searchPath = join(root, 'search')
    mkdirSync(searchPath, { recursive: true })
    rmSync(join(configDir, 'projects'), { recursive: true, force: true })
    mkdirSync(join(configDir, 'projects'), { recursive: true })
    writeGlobalConfig(true)
    crawl = jest.spyOn(ProjectScanner.prototype, 'scanForDiscoveryConfigs')
  })

  afterEach(() => {
    crawl.mockRestore()
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  function writeGlobalConfig(autoDiscover: boolean): void {
    writeFileSync(join(configDir, 'config.toml'), `[discovery]\nautoDiscover = ${autoDiscover}\nsearchPaths = ["${searchPath}"]\nmaxDepth = 3\n`)
  }

  function makeProject(dir: string, code: string, id?: string): string {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '.mdt-config.toml'), `[project]\nname = "${code}"\ncode = "${code}"\n${id ? `id = "${id}"\n` : ''}ticketsPath = "docs/CRs"\n`)
    return dir
  }

  function register(file: string, projectPath: string): void {
    writeFileSync(join(configDir, 'projects', `${file}.toml`), `[project]\npath = "${projectPath}"\nactive = true\n`)
  }

  /** The lookup before T1: the first match in a freshly crawled project list. */
  async function crawlLookup(ref: string): Promise<Project | null> {
    const normalized = ref.toLowerCase()
    return (await new ProjectService(true).getAllProjects(true))
      .find(project => project.id === ref || project.project.code?.toLowerCase() === normalized) ?? null
  }

  async function lookup(ref: string, service = new ProjectService(true)) {
    crawl.mockClear()
    const project = await service.getProjectByCodeOrId(ref)
    return { path: project?.project.path ?? null, crawls: crawl.mock.calls.length }
  }

  it('finds a registered in-range project by code and by id without crawling', async () => {
    const alpha = makeProject(join(searchPath, 'alpha'), 'ALP')
    register('alpha', alpha)

    expect(await lookup('alp')).toEqual({ path: alpha, crawls: 0 })
    expect(await lookup('alpha')).toEqual({ path: alpha, crawls: 0 })
  })

  it('keeps the registry order for two registered projects with the same code', async () => {
    const first = makeProject(join(root, 'out', 'aaa'), 'DUP')
    const second = makeProject(join(searchPath, 'bbb'), 'DUP')
    register('bbb', second)
    register('aaa', first)
    const expected = (await crawlLookup('DUP'))?.project.path

    expect(await lookup('DUP')).toEqual({ path: expected, crawls: 0 })
  })

  it('prefers the registered project over a discovered one with the same code', async () => {
    makeProject(join(searchPath, 'scanned'), 'SAM')
    const registered = makeProject(join(root, 'out', 'kept'), 'SAM')
    register('kept', registered)

    expect((await crawlLookup('SAM'))?.project.path).toBe(registered)
    expect(await lookup('SAM')).toEqual({ path: registered, crawls: 0 })
  })

  it('still crawls, with the same result, when only a discovered project matches', async () => {
    makeProject(join(searchPath, 'scanned'), 'SCN')
    makeProject(join(searchPath, 'other'), 'SCN')
    const expected = (await crawlLookup('SCN'))?.project.path

    expect(expected).toBeDefined()
    expect(await lookup('SCN')).toEqual({ path: expected, crawls: 1 })
    expect(await lookup('NONE')).toEqual({ path: null, crawls: 1 })
  })

  it('answers from a valid cache as before', async () => {
    const alpha = makeProject(join(searchPath, 'alpha'), 'ALP')
    const service = new ProjectService(true)
    await service.getAllProjects()
    register('alpha', alpha)
    rmSync(join(alpha, '.mdt-config.toml'))

    expect(await lookup('ALP', service)).toEqual({ path: alpha, crawls: 0 })
  })

  it('reads only the registry when auto-discovery is disabled', async () => {
    const alpha = makeProject(join(searchPath, 'alpha'), 'ALP')
    makeProject(join(searchPath, 'beta'), 'BET')
    register('alpha', alpha)
    writeGlobalConfig(false)

    expect(await lookup('ALP')).toEqual({ path: alpha, crawls: 0 })
    expect(await lookup('BET')).toEqual({ path: null, crawls: 0 })
  })
})
