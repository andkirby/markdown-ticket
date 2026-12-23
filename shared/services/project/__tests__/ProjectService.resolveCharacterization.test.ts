/**
 * MDT-299 (F-S1): characterization of ProjectService.resolveCurrentProject.
 *
 * These tests pin the observable result of current-project resolution on a
 * real, isolated filesystem (CONFIG_DIR and project trees under a temp dir):
 * the returned project, its context flags, and the global registry files
 * written. They were recorded against the crawl-based resolver before the
 * MDT-299 refactor and must keep passing after it.
 */

import type { Project } from '../../../models/Project.js'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { TestEnvironment } from '../../../test-lib/index.js'
import { ProjectService } from '../../ProjectService.js'

interface LocalConfigOptions {
  code: string
  id?: string
  name?: string
}

describe('ProjectService.resolveCurrentProject characterization (MDT-299)', () => {
  let testEnv: TestEnvironment
  let configDir: string
  let registryDir: string
  let root: string
  let caseCounter = 0

  beforeAll(async () => {
    testEnv = new TestEnvironment()
    await testEnv.setup()
    configDir = testEnv.getConfigDirectory()
    registryDir = join(configDir, 'projects')
  })

  beforeEach(() => {
    caseCounter += 1
    root = join(testEnv.getTempDirectory(), `case-${caseCounter}`)
    mkdirSync(root, { recursive: true })
    rmSync(registryDir, { recursive: true, force: true })
    mkdirSync(registryDir, { recursive: true })
    rmSync(join(configDir, 'config.toml'), { force: true })
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  function writeGlobalConfig(searchPaths: string[], autoDiscover = true): void {
    const paths = searchPaths.map(searchPath => JSON.stringify(searchPath)).join(', ')
    writeFileSync(join(configDir, 'config.toml'), `[discovery]\nautoDiscover = ${autoDiscover}\nsearchPaths = [${paths}]\nmaxDepth = 3\n`)
  }

  function makeProject(dir: string, options: LocalConfigOptions): string {
    mkdirSync(dir, { recursive: true })
    const idLine = options.id ? `id = "${options.id}"\n` : ''
    writeFileSync(
      join(dir, '.mdt-config.toml'),
      `[project]\nname = "${options.name ?? options.code}"\ncode = "${options.code}"\n${idLine}ticketsPath = "docs/CRs"\nstartNumber = 1\ncounterFile = ".mdt-next"\n`,
    )
    return dir
  }

  function registerReference(file: string, projectPath: string): void {
    writeFileSync(
      join(registryDir, `${file}.toml`),
      `[project]\npath = "${projectPath}"\nactive = true\n\n[metadata]\ndateRegistered = "2024-01-01"\nlastAccessed = "2024-01-02"\nversion = "1.0.0"\n`,
    )
  }

  function registerGlobalOnly(file: string, projectPath: string, code: string): void {
    writeFileSync(
      join(registryDir, `${file}.toml`),
      `[project]\nname = "Global ${code}"\ncode = "${code}"\npath = "${projectPath}"\nticketsPath = "docs/CRs"\nactive = true\n\n[metadata]\ndateRegistered = "2024-01-01"\nlastAccessed = "2024-01-02"\nversion = "1.0.0"\nglobalOnly = true\n`,
    )
  }

  /** Registry snapshot: file name -> registered path. */
  function registrySnapshot(): Record<string, string> {
    const snapshot: Record<string, string> = {}
    for (const file of readdirSync(registryDir).filter(name => name.endsWith('.toml')).sort()) {
      const match = /path = "([^"]*)"/.exec(readFileSync(join(registryDir, file), 'utf8'))
      snapshot[file] = match?.[1] ?? ''
    }
    return snapshot
  }

  function git(cwd: string, ...args: string[]): void {
    execFileSync('git', args, { cwd, stdio: 'ignore', env: { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t' } })
  }

  async function resolve(cwd: string, service = new ProjectService(true)) {
    return service.resolveCurrentProject({ cwd })
  }

  function summary(project: Project | null) {
    if (!project)
      return null
    return {
      id: project.id,
      code: project.project.code,
      path: project.project.path,
      autoDiscovered: project.autoDiscovered,
      registryFile: project.registryFile,
      dateRegistered: project.metadata.dateRegistered,
    }
  }

  describe('registered project', () => {
    it('returns the registry-backed project inside the search paths without registry writes', async () => {
      const searchPath = join(root, 'search')
      const projectPath = makeProject(join(searchPath, 'alpha'), { code: 'ALP' })
      writeGlobalConfig([searchPath])
      registerReference('alpha', projectPath)
      const before = registrySnapshot()

      const result = await resolve(join(projectPath))

      expect(summary(result.data)).toEqual({
        id: 'alpha',
        code: 'ALP',
        path: projectPath,
        autoDiscovered: undefined,
        registryFile: join(registryDir, 'alpha.toml'),
        dateRegistered: '2024-01-01',
      })
      expect(result.context).toEqual({ detectedFrom: projectPath })
      expect(registrySnapshot()).toEqual(before)
    })

    it('returns the registry-backed project outside the search paths without registry writes', async () => {
      const searchPath = join(root, 'search')
      mkdirSync(searchPath, { recursive: true })
      const projectPath = makeProject(join(root, 'elsewhere', 'beta'), { code: 'BET' })
      writeGlobalConfig([searchPath])
      registerReference('beta', projectPath)
      const before = registrySnapshot()

      const nested = join(projectPath, 'docs', 'deep')
      mkdirSync(nested, { recursive: true })
      const result = await resolve(nested)

      expect(summary(result.data)).toMatchObject({ id: 'beta', code: 'BET', path: projectPath, registryFile: join(registryDir, 'beta.toml') })
      expect(result.context).toEqual({ detectedFrom: projectPath })
      expect(registrySnapshot()).toEqual(before)
    })

    it('prefers the registry entry over the discovered copy of the same in-range project', async () => {
      const searchPath = join(root, 'search')
      const projectPath = makeProject(join(searchPath, 'gamma'), { code: 'GAM' })
      writeGlobalConfig([searchPath])
      registerReference('gamma', projectPath)

      const result = await resolve(projectPath)

      expect(result.data?.registryFile).toBe(join(registryDir, 'gamma.toml'))
      expect(result.data?.autoDiscovered).toBeUndefined()
    })

    it('returns a global-only registered project containing the cwd when no local config exists', async () => {
      const searchPath = join(root, 'search')
      const projectPath = join(searchPath, 'global-only')
      mkdirSync(join(projectPath, 'sub'), { recursive: true })
      writeGlobalConfig([searchPath])
      registerGlobalOnly('global-only', projectPath, 'GLO')
      const before = registrySnapshot()

      const result = await resolve(join(projectPath, 'sub'))

      expect(summary(result.data)).toMatchObject({ code: 'GLO', path: projectPath })
      expect(result.context).toEqual({ detectedFrom: projectPath })
      expect(registrySnapshot()).toEqual(before)
    })

    it('resolves a registered project when auto-discovery is disabled', async () => {
      const projectPath = makeProject(join(root, 'nodisc'), { code: 'NOD' })
      writeGlobalConfig([root], false)
      registerReference('nodisc', projectPath)

      const result = await resolve(projectPath)

      expect(summary(result.data)).toMatchObject({ id: 'nodisc', code: 'NOD', registryFile: join(registryDir, 'nodisc.toml') })
      expect(result.context).toEqual({ detectedFrom: projectPath })
    })
  })

  describe('unregistered project inside discovery range', () => {
    it('returns the auto-discovered project at depth 0..2 without registering it', async () => {
      const searchPath = join(root, 'search')
      const depth0 = makeProject(searchPath, { code: 'DZ0' })
      const depth2 = makeProject(join(searchPath, 'group', 'delta'), { code: 'DEL' })
      writeGlobalConfig([searchPath])

      const result0 = await resolve(depth0)
      const result2 = await resolve(join(depth2))

      expect(summary(result0.data)).toMatchObject({ code: 'DZ0', path: depth0, autoDiscovered: true, registryFile: undefined })
      expect(result0.context).toEqual({ detectedFrom: depth0 })
      expect(summary(result2.data)).toMatchObject({ id: 'delta', code: 'DEL', path: depth2, autoDiscovered: true, registryFile: undefined })
      expect(result2.context).toEqual({ detectedFrom: depth2 })
      expect(registrySnapshot()).toEqual({})
    })

    it('reports the crawl path, not the cwd path, when reached through a symlinked directory', async () => {
      const searchPath = join(root, 'search')
      const realPath = makeProject(join(searchPath, 'real', 'eps'), { code: 'EPS' })
      symlinkSync(join(searchPath, 'real'), join(searchPath, 'link'))
      writeGlobalConfig([searchPath])

      const viaLink = join(searchPath, 'link', 'eps')
      const result = await resolve(viaLink)

      expect(summary(result.data)).toMatchObject({ code: 'EPS', path: realPath, autoDiscovered: true })
      expect(result.context).toEqual({ detectedFrom: viaLink })
      expect(registrySnapshot()).toEqual({})
    })

    it('resolves through a symlinked search path', async () => {
      const realSearch = join(root, 'real-search')
      makeProject(join(realSearch, 'zeta'), { code: 'ZET' })
      const linkedSearch = join(root, 'linked-search')
      symlinkSync(realSearch, linkedSearch)
      writeGlobalConfig([linkedSearch])

      const cwd = join(realSearch, 'zeta')
      const result = await resolve(cwd)

      expect(summary(result.data)).toMatchObject({ code: 'ZET', path: join(linkedSearch, 'zeta'), autoDiscovered: true })
      expect(result.context).toEqual({ detectedFrom: cwd })
      expect(registrySnapshot()).toEqual({})
    })

    it('returns a discovered project containing a symlinked cwd that detection cannot see', async () => {
      const searchPath = join(root, 'search')
      const projectPath = makeProject(join(searchPath, 'eta'), { code: 'ETA' })
      mkdirSync(join(projectPath, 'deep', 'sub'), { recursive: true })
      const outside = join(root, 'outside')
      mkdirSync(outside, { recursive: true })
      symlinkSync(join(projectPath, 'deep'), join(outside, 'link'))
      writeGlobalConfig([searchPath])

      const result = await resolve(join(outside, 'link', 'sub'))

      expect(summary(result.data)).toMatchObject({ code: 'ETA', path: projectPath, autoDiscovered: true })
      expect(result.context).toEqual({ detectedFrom: projectPath })
      expect(registrySnapshot()).toEqual({})
    })
  })

  describe('unregistered project outside discovery range (MDT-147 auto-registration)', () => {
    async function expectAutoRegistered(projectPath: string, id: string, code: string) {
      const result = await resolve(projectPath)
      expect(summary(result.data)).toMatchObject({ id, code, path: projectPath, autoDiscovered: true })
      expect(result.context).toEqual({ detectedFrom: projectPath, outOfDiscoveryRange: true })
      expect(registrySnapshot()).toEqual({ [`${id}.toml`]: projectPath })
    }

    it('registers a project deeper than the scan depth', async () => {
      const searchPath = join(root, 'search')
      const projectPath = makeProject(join(searchPath, 'a', 'b', 'theta'), { code: 'THE' })
      writeGlobalConfig([searchPath])
      await expectAutoRegistered(projectPath, 'theta', 'THE')
    })

    it('registers a project outside every search path', async () => {
      const searchPath = join(root, 'search')
      mkdirSync(searchPath, { recursive: true })
      const projectPath = makeProject(join(root, 'other', 'iota'), { code: 'IOT' })
      writeGlobalConfig([searchPath])
      await expectAutoRegistered(projectPath, 'iota', 'IOT')
    })

    it('registers a project under a hidden directory', async () => {
      const searchPath = join(root, 'search')
      const projectPath = makeProject(join(searchPath, '.hidden', 'kappa'), { code: 'KAP' })
      writeGlobalConfig([searchPath])
      await expectAutoRegistered(projectPath, 'kappa', 'KAP')
    })

    it('registers a project under node_modules', async () => {
      const searchPath = join(root, 'search')
      const projectPath = makeProject(join(searchPath, 'node_modules', 'lambda'), { code: 'LAM' })
      writeGlobalConfig([searchPath])
      await expectAutoRegistered(projectPath, 'lambda', 'LAM')
    })

    it('registers a project reached only through a symlink to outside the search path', async () => {
      const searchPath = join(root, 'search')
      mkdirSync(searchPath, { recursive: true })
      const target = join(root, 'target')
      makeProject(join(target, 'mu'), { code: 'MU' })
      symlinkSync(target, join(searchPath, 'link'))
      writeGlobalConfig([searchPath])
      await expectAutoRegistered(join(searchPath, 'link', 'mu'), 'mu', 'MU')
    })

    it('registers a project nested under a project whose id does not match its directory', async () => {
      const searchPath = join(root, 'search')
      const parent = makeProject(join(searchPath, 'parent'), { code: 'PAR', id: 'not-parent' })
      const projectPath = makeProject(join(parent, 'nu'), { code: 'NU' })
      writeGlobalConfig([searchPath])
      await expectAutoRegistered(projectPath, 'nu', 'NU')
    })

    it('registers a project whose own id does not match its directory', async () => {
      const searchPath = join(root, 'search')
      const projectPath = makeProject(join(searchPath, 'xi'), { code: 'XI', id: 'other-xi' })
      writeGlobalConfig([searchPath])

      const result = await resolve(projectPath)

      expect(summary(result.data)).toMatchObject({ id: 'other-xi', code: 'XI', path: projectPath, autoDiscovered: true })
      expect(result.context).toEqual({ detectedFrom: projectPath, outOfDiscoveryRange: true })
      expect(registrySnapshot()).toEqual({ 'other-xi.toml': projectPath })
    })

    it('registers an in-range project shadowed by an earlier project with the same code', async () => {
      const first = join(root, 'first')
      const second = join(root, 'second')
      const canonical = makeProject(join(first, 'omicron'), { code: 'DUP' })
      const shadowed = makeProject(join(second, 'pi'), { code: 'DUP' })
      writeGlobalConfig([first, second])

      const canonicalResult = await resolve(canonical)
      expect(summary(canonicalResult.data)).toMatchObject({ code: 'DUP', path: canonical, autoDiscovered: true })
      expect(canonicalResult.context).toEqual({ detectedFrom: canonical })
      expect(registrySnapshot()).toEqual({})

      await expectAutoRegistered(shadowed, 'pi', 'DUP')
    })

    it('registers a project nested under an in-range project shadowed by a duplicate code', async () => {
      const first = join(root, 'first')
      const second = join(root, 'second')
      makeProject(join(first, 'rho'), { code: 'DUP' })
      const shadowedParent = makeProject(join(second, 'sigma'), { code: 'DUP' })
      const nested = makeProject(join(shadowedParent, 'tau'), { code: 'TAU' })
      writeGlobalConfig([first, second])
      await expectAutoRegistered(nested, 'tau', 'TAU')
    })

    it('registers an in-range unregistered project when auto-discovery is disabled', async () => {
      const projectPath = makeProject(join(root, 'upsilon'), { code: 'UPS' })
      writeGlobalConfig([root], false)
      await expectAutoRegistered(projectPath, 'upsilon', 'UPS')
    })
  })

  describe('linked git worktree', () => {
    function makeRepoWithWorktree(canonicalPath: string, worktreePath: string, code: string): void {
      makeProject(canonicalPath, { code })
      git(canonicalPath, 'init', '-q')
      git(canonicalPath, 'add', '.')
      git(canonicalPath, 'commit', '-q', '-m', 'init')
      git(canonicalPath, 'worktree', 'add', '-q', '-b', `${code}-001`, worktreePath)
    }

    // MDT-300 AC-11 changed these two cases: before it, the worktree was
    // registered under the canonical id, replacing the canonical path. Now it
    // resolves from its own files and is never registered.
    it('returns the canonical registered project from its checkout and resolves an out-of-range worktree without registering it', async () => {
      const searchPath = join(root, 'search')
      const canonical = join(searchPath, 'phi')
      const worktree = join(root, 'worktrees', 'wt1', 'phi')
      makeRepoWithWorktree(canonical, worktree, 'PHI')
      writeGlobalConfig([searchPath])
      registerReference('phi', canonical)

      const canonicalResult = await resolve(canonical)
      expect(summary(canonicalResult.data)).toMatchObject({ code: 'PHI', path: canonical, registryFile: join(registryDir, 'phi.toml') })
      expect(registrySnapshot()).toEqual({ 'phi.toml': canonical })

      const worktreeResult = await resolve(worktree)
      expect(summary(worktreeResult.data)).toMatchObject({ id: 'phi', code: 'PHI', path: worktree, autoDiscovered: true })
      expect(worktreeResult.context).toEqual({ detectedFrom: worktree, linkedWorktree: true, canonicalProjectPath: realpathSync(canonical) })
      expect(registrySnapshot()).toEqual({ 'phi.toml': canonical })
    })

    it('resolves an in-range same-code worktree without registering it', async () => {
      const first = join(root, 'first')
      const second = join(root, 'second')
      const canonical = join(first, 'chi')
      const worktree = join(second, 'chi')
      makeRepoWithWorktree(canonical, worktree, 'CHI')
      writeGlobalConfig([first, second])

      const result = await resolve(worktree)

      expect(summary(result.data)).toMatchObject({ id: 'chi', code: 'CHI', path: worktree, autoDiscovered: true })
      expect(result.context).toEqual({ detectedFrom: worktree, linkedWorktree: true, canonicalProjectPath: realpathSync(canonical) })
      expect(registrySnapshot()).toEqual({})
    })
  })

  describe('no project', () => {
    it('returns none when the cwd is outside every project', async () => {
      const searchPath = join(root, 'search')
      makeProject(join(searchPath, 'psi'), { code: 'PSI' })
      const cwd = join(root, 'nowhere')
      mkdirSync(cwd, { recursive: true })
      writeGlobalConfig([searchPath])

      const result = await resolve(cwd)

      expect(result).toEqual({ data: null, context: { none: true, searchedFrom: cwd } })
      expect(registrySnapshot()).toEqual({})
    })

    it('throws a validation error when the detected config cannot be loaded', async () => {
      const projectPath = join(root, 'broken')
      mkdirSync(projectPath, { recursive: true })
      writeFileSync(join(projectPath, '.mdt-config.toml'), '[project]\nname = 1\n')
      writeGlobalConfig([root])

      await expect(resolve(projectPath)).rejects.toThrow('Detected project configuration could not be loaded')
      expect(registrySnapshot()).toEqual({})
    })
  })

  describe('fresh reads', () => {
    it('sees registry, local-config and search-path changes made between calls on one service', async () => {
      const searchPath = join(root, 'search')
      const projectPath = makeProject(join(searchPath, 'omega'), { code: 'OME', name: 'Before' })
      writeGlobalConfig([searchPath])
      const service = new ProjectService(true)

      // Prime the 30s project cache through an ordinary caller.
      expect((await service.getAllProjects()).map(project => project.project.code)).toContain('OME')
      expect((await resolve(projectPath, service)).data?.autoDiscovered).toBe(true)

      makeProject(projectPath, { code: 'OME', name: 'After' })
      registerReference('omega', projectPath)
      const registered = await resolve(projectPath, service)
      expect(registered.data?.project.name).toBe('After')
      expect(registered.data?.registryFile).toBe(join(registryDir, 'omega.toml'))

      rmSync(join(registryDir, 'omega.toml'))
      writeGlobalConfig([join(root, 'empty-search')])
      const outOfRange = await resolve(projectPath, service)
      expect(outOfRange.context).toEqual({ detectedFrom: projectPath, outOfDiscoveryRange: true })
      expect(registrySnapshot()).toEqual({ 'omega.toml': projectPath })
    })

    it('leaves getAllProjects returning the full discovered list after resolution', async () => {
      const searchPath = join(root, 'search')
      const registeredPath = makeProject(join(searchPath, 'reg'), { code: 'REG' })
      makeProject(join(searchPath, 'disc'), { code: 'DSC' })
      writeGlobalConfig([searchPath])
      registerReference('reg', registeredPath)
      const service = new ProjectService(true)

      await resolve(registeredPath, service)
      const codes = (await service.getAllProjects()).map(project => project.project.code).sort()

      expect(codes).toEqual(['DSC', 'REG'])
    })

    // Review finding on F-S1: the crawl-based resolver refreshed a cache that
    // was already filled; the registry-only path must not leave it stale.
    it.each([
      ['registered', true],
      ['out of range', false],
    ])('refreshes a previously filled project list when resolving a %s project', async (_label, registered) => {
      const searchPath = join(root, 'search')
      const projectPath = registered
        ? makeProject(join(searchPath, 'cached'), { code: 'CAC', name: 'Before' })
        : makeProject(join(root, 'outside', 'cached'), { code: 'CAC', name: 'Before' })
      writeGlobalConfig([searchPath])
      registerReference('cached', projectPath)
      const service = new ProjectService(true)
      expect((await service.listProjects()).data.map(project => project.project.name)).toEqual(['Before'])

      makeProject(projectPath, { code: 'CAC', name: 'After' })
      const current = await resolve(projectPath, service)

      expect(current.data?.project.name).toBe('After')
      expect((await service.listProjects()).data.map(project => project.project.name)).toEqual(['After'])
    })
  })

  describe('duplicate registered ids', () => {
    function registeredProject(id: string, projectPath: string, code: string): Project {
      return {
        id,
        project: { id, name: code, code, path: projectPath, configFile: join(projectPath, '.mdt-config.toml'), active: true, description: '', repository: '', ticketsPath: 'docs/CRs' },
        metadata: { dateRegistered: '2024-01-01', lastAccessed: '2024-01-02', version: '1.0.0' },
      }
    }

    function serviceWith(registered: Project[], discovered: Project[]) {
      const discovery = {
        getRegisteredProjects: jest.fn(() => registered),
        autoDiscoverProjects: jest.fn(() => discovered),
        registerProject: jest.fn(),
      }
      return { discovery, service: new ProjectService(discovery, undefined, undefined, undefined, undefined, true) }
    }

    it('drops a later registered entry with a repeated id, so its checkout falls back to registration', async () => {
      const first = makeProject(join(root, 'one', 'dupe'), { code: 'DU1' })
      const second = makeProject(join(root, 'two', 'dupe'), { code: 'DU2' })
      writeGlobalConfig([])
      const { discovery, service } = serviceWith([registeredProject('dupe', first, 'DU1'), registeredProject('dupe', second, 'DU2')], [])

      const firstResult = await resolve(first, service)
      expect(firstResult.data?.project.code).toBe('DU1')
      expect(firstResult.context).toEqual({ detectedFrom: first })

      const secondResult = await resolve(second, service)
      expect(secondResult.data?.project.code).toBe('DU2')
      expect(secondResult.context).toEqual({ detectedFrom: second, outOfDiscoveryRange: true })
      expect(discovery.registerProject).toHaveBeenCalledTimes(1)
    })

    it('keeps a later registered entry with a repeated id when auto-discovery is disabled', async () => {
      const first = makeProject(join(root, 'one', 'dupe'), { code: 'DU1' })
      const second = makeProject(join(root, 'two', 'dupe'), { code: 'DU2' })
      writeGlobalConfig([], false)
      const { discovery, service } = serviceWith([registeredProject('dupe', first, 'DU1'), registeredProject('dupe', second, 'DU2')], [])

      const secondResult = await resolve(second, service)
      expect(secondResult.data?.project.code).toBe('DU2')
      expect(secondResult.context).toEqual({ detectedFrom: second })
      expect(discovery.registerProject).not.toHaveBeenCalled()
    })
  })

  it('uses real temp paths only', () => {
    expect(existsSync(registryDir)).toBe(true)
    expect(realpathSync(configDir)).not.toContain('/.config/markdown-ticket')
  })
})
