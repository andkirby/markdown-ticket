/**
 * MDT-300 AC-11: no registry write from a linked Git worktree.
 *
 * Every case uses real `git worktree add` checkouts in an isolated CONFIG_DIR.
 * Registry rules: docs/architecture/project-identity-and-worktrees.md.
 */

import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { TestEnvironment } from '../../../test-lib/index.js'
import { ProjectManager } from '../../../tools/ProjectManager.js'
import { ProjectService } from '../../ProjectService.js'
import { ProjectConfigService } from '../ProjectConfigService.js'
import { ProjectRegistry } from '../ProjectRegistry.js'
import { ProjectScanner } from '../ProjectScanner.js'

const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_CONFIG_NOSYSTEM: '1' }

describe('linked git worktrees never reach the global registry (MDT-300 AC-11)', () => {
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
    // Git records real paths (macOS: /private/var), so compare in that form.
    root = join(realpathSync(testEnv.getTempDirectory()), `wt-case-${caseCounter}`)
    mkdirSync(root, { recursive: true })
    rmSync(registryDir, { recursive: true, force: true })
    mkdirSync(registryDir, { recursive: true })
    rmSync(join(configDir, 'config.toml'), { force: true })
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  function git(cwd: string, ...args: string[]): void {
    execFileSync('git', args, { cwd, stdio: 'ignore', env: gitEnv })
  }

  function writeGlobalConfig(searchPaths: string[]): void {
    const paths = searchPaths.map(searchPath => JSON.stringify(searchPath)).join(', ')
    writeFileSync(join(configDir, 'config.toml'), `[discovery]\nautoDiscover = true\nsearchPaths = [${paths}]\nmaxDepth = 3\n`)
  }

  function writeConfig(dir: string, code: string, name = code): void {
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, '.mdt-config.toml'), `[project]\nname = "${name}"\ncode = "${code}"\nticketsPath = "docs/CRs"\nstartNumber = 1\ncounterFile = ".mdt-next"\n`)
  }

  /** Canonical checkout with a committed config, plus a linked worktree of it. */
  function makeRepoWithWorktree(canonical: string, worktree: string, code: string, { configInCanonical = true } = {}): void {
    mkdirSync(canonical, { recursive: true })
    writeFileSync(join(canonical, 'README.md'), 'x')
    git(canonical, 'init', '-q')
    if (configInCanonical)
      writeConfig(canonical, code)
    git(canonical, 'add', '.')
    git(canonical, 'commit', '-q', '-m', 'init')
    git(canonical, 'worktree', 'add', '-q', '-b', `${code}-001`, worktree)
    if (!configInCanonical)
      writeConfig(worktree, code)
  }

  function registerReference(file: string, projectPath: string): void {
    writeFileSync(join(registryDir, `${file}.toml`), `[project]\npath = "${projectPath}"\nactive = true\n\n[metadata]\ndateRegistered = "2024-01-01"\nlastAccessed = "2024-01-02"\nversion = "1.0.0"\n`)
  }

  /** File name -> full content, so an untouched entry is provably byte-identical. */
  function registryFiles(): Record<string, string> {
    return Object.fromEntries(readdirSync(registryDir).sort().map(file => [file, readFileSync(join(registryDir, file), 'utf8')]))
  }

  function registryPaths(): Record<string, string> {
    return Object.fromEntries(Object.entries(registryFiles()).map(([file, body]) => [file, /path = "([^"]*)"/.exec(body)?.[1] ?? '']))
  }

  async function resolve(cwd: string, service = new ProjectService(true)) {
    return service.resolveCurrentProject({ cwd })
  }

  describe('resolveCurrentProject from a same-basename linked worktree', () => {
    it('works from the worktree and leaves the registered canonical entry unchanged', async () => {
      const canonical = join(root, 'search', 'phi')
      const worktree = join(root, '.codex', 'worktrees', '591e', 'phi')
      makeRepoWithWorktree(canonical, worktree, 'PHI')
      writeGlobalConfig([join(root, 'search')])
      registerReference('phi', canonical)
      const before = registryFiles()

      const result = await resolve(worktree)

      expect(result.data).toMatchObject({ id: 'phi', project: { code: 'PHI', path: worktree } })
      expect(result.context).toEqual({ detectedFrom: worktree, linkedWorktree: true, canonicalProjectPath: canonical })
      expect(registryFiles()).toEqual(before)
      expect((await resolve(canonical)).data?.project.path).toBe(canonical)
    })

    it('works from an in-range worktree without registering it when the canonical project is unregistered', async () => {
      const canonical = join(root, 'first', 'chi')
      const worktree = join(root, 'second', 'chi')
      makeRepoWithWorktree(canonical, worktree, 'CHI')
      writeGlobalConfig([join(root, 'first'), join(root, 'second')])

      const result = await resolve(worktree)

      expect(result.data).toMatchObject({ id: 'chi', project: { code: 'CHI', path: worktree } })
      expect(result.context).toMatchObject({ linkedWorktree: true, canonicalProjectPath: canonical })
      expect(registryFiles()).toEqual({})
    })

    it('does not register an out-of-range worktree; the canonical checkout still registers itself (MDT-147)', async () => {
      const canonical = join(root, 'repos', 'psi')
      const worktree = join(root, 'wt', 'psi')
      makeRepoWithWorktree(canonical, worktree, 'PSI')
      writeGlobalConfig([join(root, 'elsewhere')])

      await resolve(worktree)
      expect(registryFiles()).toEqual({})

      const canonicalResult = await resolve(canonical)
      expect(canonicalResult.context).toEqual({ detectedFrom: canonical, outOfDiscoveryRange: true })
      expect(registryPaths()).toEqual({ 'psi.toml': canonical })

      await resolve(worktree)
      expect(registryPaths()).toEqual({ 'psi.toml': canonical })
    })

    it('works from the worktree when the canonical checkout has no project config', async () => {
      const canonical = join(root, 'repos', 'omega')
      const worktree = join(root, 'wt', 'omega')
      makeRepoWithWorktree(canonical, worktree, 'OMG', { configInCanonical: false })
      writeGlobalConfig([join(root, 'repos')])

      const result = await resolve(worktree)

      expect(result.data).toMatchObject({ project: { code: 'OMG', path: worktree } })
      expect(registryFiles()).toEqual({})
    })

    it('works from the worktree when the canonical checkout was deleted', async () => {
      const canonical = join(root, 'repos', 'tau')
      const worktree = join(root, 'wt', 'tau')
      makeRepoWithWorktree(canonical, worktree, 'TAU')
      registerReference('tau', canonical)
      rmSync(canonical, { recursive: true, force: true })
      const before = registryFiles()

      const result = await resolve(worktree)

      expect(result.data).toMatchObject({ project: { code: 'TAU', path: worktree } })
      expect(registryFiles()).toEqual(before)
    })

    it('does not register a project nested inside a linked worktree', async () => {
      const canonical = join(root, 'repos', 'mono')
      const worktree = join(root, 'wt', 'mono')
      mkdirSync(canonical, { recursive: true })
      git(canonical, 'init', '-q')
      writeConfig(join(canonical, 'packages', 'app'), 'APP')
      git(canonical, 'add', '.')
      git(canonical, 'commit', '-q', '-m', 'init')
      git(canonical, 'worktree', 'add', '-q', '-b', 'APP-002', worktree)

      const result = await resolve(join(worktree, 'packages', 'app'))

      expect(result.data?.project.path).toBe(join(worktree, 'packages', 'app'))
      expect(result.context).toMatchObject({ linkedWorktree: true, canonicalProjectPath: join(canonical, 'packages', 'app') })
      expect(registryFiles()).toEqual({})
    })

    it('does not crawl the search paths for a linked worktree', async () => {
      const canonical = join(root, 'search', 'rho')
      const worktree = join(root, 'search', 'wts', 'rho')
      makeRepoWithWorktree(canonical, worktree, 'RHO')
      writeGlobalConfig([join(root, 'search')])
      registerReference('rho', canonical)
      const crawl = jest.spyOn(ProjectScanner.prototype, 'scanForDiscoveryConfigs')

      try {
        await resolve(worktree)
        expect(crawl).not.toHaveBeenCalled()
      }
      finally {
        crawl.mockRestore()
      }
    })

    it('still registers a git clone, which is not a linked worktree (MDT-147)', async () => {
      const origin = join(root, 'repos', 'kappa')
      mkdirSync(origin, { recursive: true })
      git(origin, 'init', '-q')
      writeConfig(origin, 'KAP')
      git(origin, 'add', '.')
      git(origin, 'commit', '-q', '-m', 'init')
      const clone = join(root, 'clones', 'kappa')
      mkdirSync(join(root, 'clones'))
      git(join(root, 'clones'), 'clone', '-q', origin, 'kappa')
      writeGlobalConfig([join(root, 'elsewhere')])

      const result = await resolve(clone)

      expect(result.context).toEqual({ detectedFrom: clone, outOfDiscoveryRange: true })
      expect(registryPaths()).toEqual({ 'kappa.toml': clone })
    })
  })

  describe('lookups by code from a linked worktree', () => {
    it('uses the worktree project for ticket operations and code lookups that find nothing else', async () => {
      const canonical = join(root, 'repos', 'nu')
      const worktree = join(root, 'wt', 'nu')
      makeRepoWithWorktree(canonical, worktree, 'NU')
      writeGlobalConfig([join(root, 'elsewhere')])
      const service = new ProjectService(true)
      const current = await resolve(worktree, service)

      expect((await service.getTicketProject(current as Parameters<ProjectService['getTicketProject']>[0]))?.project.path).toBe(worktree)
      expect(await service.getProjectByCodeOrId('NU')).toBeNull()
      expect((await service.getProjectByCodeOrIdFrom('nu', worktree))?.project.path).toBe(worktree)
      expect(await service.getProjectByCodeOrIdFrom('OTHER', worktree)).toBeNull()
      expect(registryFiles()).toEqual({})
    })

    it('keeps the registered canonical project for code lookups from the worktree', async () => {
      const canonical = join(root, 'repos', 'xi')
      const worktree = join(root, 'wt', 'xi')
      makeRepoWithWorktree(canonical, worktree, 'XI')
      registerReference('xi', canonical)

      expect((await new ProjectService(true).getProjectByCodeOrIdFrom('XI', worktree))?.project.path).toBe(canonical)
    })

    it('does not register an unregistered ordinary project when a code lookup from it finds nothing', async () => {
      const plain = join(root, 'plain', 'lambda')
      writeConfig(plain, 'LAM')
      writeGlobalConfig([join(root, 'elsewhere')])

      expect(await new ProjectService(true).getProjectByCodeOrIdFrom('NOPE', plain)).toBeNull()
      expect(registryFiles()).toEqual({})
    })
  })

  describe('auto-discovery', () => {
    it('skips a same-basename linked worktree but still finds the projects beside it', async () => {
      const canonical = join(root, 'search', 'sigma')
      const worktree = join(root, 'search', 'wts', 'sigma')
      makeRepoWithWorktree(canonical, worktree, 'SIG')
      writeConfig(join(root, 'search', 'other'), 'OTH')

      const discovered = new ProjectScanner(true).autoDiscoverProjects([join(root, 'search')])

      expect(discovered.map(project => project.project.path).sort()).toEqual([join(root, 'search', 'other'), canonical].sort())
      expect(new ProjectScanner(true).mayDiscover([join(root, 'search')], worktree)).toBe(false)
    })

    it('applies the same filtering in getAllProjects(true) as at startup', async () => {
      const canonical = join(root, 'first', 'eta')
      const worktree = join(root, 'second', 'eta')
      makeRepoWithWorktree(canonical, worktree, 'ETA')
      writeGlobalConfig([join(root, 'second'), join(root, 'first')])
      const service = new ProjectService(true)

      const startup = await service.getAllProjects()
      const refreshed = await service.getAllProjects(true)

      expect(startup.map(project => project.project.path)).toEqual([canonical])
      expect(refreshed.map(project => project.project.path)).toEqual([canonical])
    })
  })

  describe('existing registry entries that point at a linked worktree', () => {
    it('skips the worktree entry when a canonical entry with the same code exists, without touching either file', async () => {
      const canonical = join(root, 'repos', 'beta')
      const worktree = join(root, 'wt', 'beta')
      makeRepoWithWorktree(canonical, worktree, 'BET')
      registerReference('beta', canonical)
      registerReference('beta-worktree', worktree)
      const before = registryFiles()

      const projects = new ProjectService(true).getRegisteredProjects()

      expect(projects.map(project => project.project.path)).toEqual([canonical])
      expect(registryFiles()).toEqual(before)
    })

    it('loads the canonical checkout when the entry was overwritten with the worktree path, without rewriting it', async () => {
      const canonical = join(root, 'repos', 'gamma')
      const worktree = join(root, 'wt', 'gamma')
      makeRepoWithWorktree(canonical, worktree, 'GAM')
      registerReference('gamma', worktree)
      writeGlobalConfig([join(root, 'elsewhere')])
      const before = registryFiles()
      const service = new ProjectService(true)

      expect(service.getRegisteredProjects().map(project => project.project.path)).toEqual([canonical])
      expect((await resolve(canonical, service)).data?.project.path).toBe(canonical)
      expect((await resolve(worktree, service)).data?.project.path).toBe(worktree)
      expect(registryFiles()).toEqual(before)
    })

    it('keeps the entry as it is when the canonical checkout does not hold the same project', async () => {
      const canonical = join(root, 'repos', 'delta')
      const worktree = join(root, 'wt', 'delta')
      makeRepoWithWorktree(canonical, worktree, 'DEL', { configInCanonical: false })
      registerReference('delta', worktree)
      const before = registryFiles()

      expect(new ProjectService(true).getRegisteredProjects().map(project => project.project.path)).toEqual([worktree])
      expect(registryFiles()).toEqual(before)
    })
  })

  describe('writes for a registry entry that points at a linked worktree use the path loading uses', () => {
    function configOf(dir: string): string {
      return readFileSync(join(dir, '.mdt-config.toml'), 'utf8')
    }

    /** a/proj (main checkout) + b/proj (worktree), and proj.toml pointing at b/proj. */
    function repairedEntry(code: string) {
      const canonical = join(root, 'a', 'proj')
      const worktree = join(root, 'b', 'proj')
      makeRepoWithWorktree(canonical, worktree, code)
      registerReference('proj', worktree)
      writeGlobalConfig([join(root, 'elsewhere')])
      return { canonical, worktree, worktreeConfig: configOf(worktree), registry: registryFiles() }
    }

    it('ProjectService.updateVisibleProject (REST PUT) writes the main checkout and leaves the registry file alone', async () => {
      const { canonical, worktree, worktreeConfig, registry } = repairedEntry('PRJ')
      const service = new ProjectService(true)
      const loaded = (await service.getAllProjects(true)).find(project => project.id === 'proj')!
      expect(loaded.project.path).toBe(canonical)

      service.updateVisibleProject(loaded, { description: 'from rest' })

      expect(configOf(canonical)).toContain('description = "from rest"')
      expect(configOf(worktree)).toBe(worktreeConfig)
      expect(registryFiles()).toEqual(registry)
    })

    it('ProjectService.updateProject by id writes the main checkout', async () => {
      const { canonical, worktree, worktreeConfig, registry } = repairedEntry('PRJ')

      new ProjectService(true).updateProject('proj', { description: 'by id' })

      expect(configOf(canonical)).toContain('description = "by id"')
      expect(configOf(worktree)).toBe(worktreeConfig)
      expect(registryFiles()).toEqual(registry)
    })

    it('ProjectManager update, disable and enable write the main checkout', async () => {
      const { canonical, worktree, worktreeConfig, registry } = repairedEntry('PRJ')
      const manager = new ProjectManager(true)

      await manager.updateProject('PRJ', { description: 'cli' })
      expect(configOf(canonical)).toContain('description = "cli"')
      await manager.disableProject('PRJ')
      expect(configOf(canonical)).toContain('active = false')
      await manager.enableProject('PRJ')
      expect(configOf(canonical)).toContain('active = true')

      expect(configOf(worktree)).toBe(worktreeConfig)
      expect(registryFiles()).toEqual(registry)
    })

    it('document settings by project id write the main checkout', async () => {
      const { canonical, worktree, worktreeConfig, registry } = repairedEntry('PRJ')

      await new ProjectService(true).configureDocuments('proj', ['notes'])

      expect(configOf(canonical)).toContain('"notes"')
      expect(configOf(worktree)).toBe(worktreeConfig)
      expect(registryFiles()).toEqual(registry)
    })

    it('the config service refuses an id-only write it cannot resolve the way loading does', async () => {
      const { worktree, worktreeConfig, registry } = repairedEntry('PRJ')
      const config = new ProjectConfigService(true)

      expect(() => config.updateProject('proj', { description: 'raw' })).toThrow('linked git worktree')
      await expect(config.configureDocuments('proj', ['notes'])).rejects.toThrow('linked git worktree')

      expect(configOf(worktree)).toBe(worktreeConfig)
      expect(registryFiles()).toEqual(registry)
    })

    it('a skipped worktree entry cannot be written by id', async () => {
      const canonical = join(root, 'repos', 'beta')
      const worktree = join(root, 'wt', 'beta')
      makeRepoWithWorktree(canonical, worktree, 'BET')
      registerReference('beta', canonical)
      registerReference('beta-worktree', worktree)
      const before = { registry: registryFiles(), worktree: configOf(worktree) }

      expect(() => new ProjectService(true).updateProject('beta-worktree', { description: 'x' })).toThrow('linked git worktree')

      expect(registryFiles()).toEqual(before.registry)
      expect(configOf(worktree)).toBe(before.worktree)
    })

    it('ProjectManager.deleteProject removes the main checkout config, not the worktree one', async () => {
      const { canonical, worktree, worktreeConfig, registry } = repairedEntry('PRJ')

      await new ProjectManager(true).deleteProject('PRJ')

      expect(existsSync(join(canonical, '.mdt-config.toml'))).toBe(false)
      expect(configOf(worktree)).toBe(worktreeConfig)
      expect(registryFiles()).toEqual(registry)
    })
  })

  describe('a project whose checkouts are all worktrees of a bare repository', () => {
    /** `git init --bare` plus `git worktree add` for each path; the first gets a committed config with `code`. */
    function makeBareWithWorktrees(bare: string, worktrees: string[], code: string): void {
      mkdirSync(join(bare, '..'), { recursive: true })
      git(join(bare, '..'), 'init', '-q', '--bare', bare)
      git(bare, 'worktree', 'add', '-q', worktrees[0])
      writeConfig(worktrees[0], code)
      writeFileSync(join(worktrees[0], 'README.md'), 'x')
      git(worktrees[0], 'add', '.')
      git(worktrees[0], 'commit', '-q', '-m', 'init')
      worktrees.slice(1).forEach((worktree, index) => git(worktrees[0], 'worktree', 'add', '-q', '-b', `${code}-${index + 1}`, worktree))
    }

    it('`project init` in the worktree registers it', async () => {
      const bare = join(root, 'repos', 'bareproj.git')
      const worktree = join(root, 'repos', 'bareproj')
      mkdirSync(join(root, 'repos'), { recursive: true })
      git(join(root, 'repos'), 'init', '-q', '--bare', bare)
      git(bare, 'worktree', 'add', '-q', worktree)
      writeGlobalConfig([join(root, 'elsewhere')])

      const project = await new ProjectManager(true).createProject({ name: 'Bare layout', code: 'BAR', path: worktree, ticketsPath: 'docs/CRs' })

      expect(project.id).toBe('bareproj')
      expect(registryPaths()).toEqual({ 'bareproj.toml': worktree })
      expect((await new ProjectService(true).getAllProjects(true)).map(listed => listed.project.path)).toEqual([worktree])
    })

    it('registers the worktree automatically, and a second same-named worktree does not take its entry', async () => {
      const bare = join(root, 'repos', 'bareproj.git')
      const first = join(root, 'one', 'bareproj')
      const second = join(root, 'two', 'bareproj')
      makeBareWithWorktrees(bare, [first, second], 'BAR')
      writeGlobalConfig([join(root, 'elsewhere')])

      const firstResult = await resolve(first)
      expect(firstResult.context).toEqual({ detectedFrom: first, outOfDiscoveryRange: true })
      expect(registryPaths()).toEqual({ 'bareproj.toml': first })
      const registered = registryFiles()

      const secondResult = await resolve(second)
      expect(secondResult.data?.project.path).toBe(second)
      expect(secondResult.context).toEqual({ detectedFrom: second, outOfDiscoveryRange: true, registryEntryInUse: true })
      expect(registryFiles()).toEqual(registered)

      await expect(new ProjectManager(true).createProject({ name: 'Again', code: 'AGN', path: second, ticketsPath: 'docs/CRs' }))
        .rejects
        .toThrow('already')
      expect(registryFiles()).toEqual(registered)

      // The second worktree's ticket commands use its own files; a full key reaches the registered worktree.
      const service = new ProjectService(true)
      const current = await resolve(second, service)
      expect((await service.getTicketProject(current as Parameters<ProjectService['getTicketProject']>[0]))?.project.path).toBe(second)
      expect((await service.getProjectByCodeOrIdFrom('BAR', second))?.project.path).toBe(first)
    })

    it('takes over the entry when the worktree it records was removed', async () => {
      const bare = join(root, 'repos', 'bareproj.git')
      const first = join(root, 'one', 'bareproj')
      const second = join(root, 'two', 'bareproj')
      makeBareWithWorktrees(bare, [first, second], 'BAR')
      writeGlobalConfig([join(root, 'elsewhere')])
      await resolve(first)
      git(bare, 'worktree', 'remove', '--force', first)

      await resolve(second)

      expect(registryPaths()).toEqual({ 'bareproj.toml': second })
    })

    it('discovers the worktree in the search paths, and keeps a registry entry that points at it', async () => {
      const bare = join(root, 'search', 'bareproj.git')
      const worktree = join(root, 'search', 'bareproj')
      makeBareWithWorktrees(bare, [worktree], 'BAR')
      writeGlobalConfig([join(root, 'search')])

      expect((await new ProjectService(true).getAllProjects(true)).map(project => project.project.path)).toEqual([worktree])
      expect(new ProjectScanner(true).mayDiscover([join(root, 'search')], worktree, 3)).toBe(true)

      rmSync(join(configDir, 'config.toml'))
      registerReference('bareproj', worktree)
      expect(new ProjectService(true).getRegisteredProjects().map(project => project.project.path)).toEqual([worktree])
    })

    it('keeps an orphaned worktree unregistered when its bare repository is gone', async () => {
      const bare = join(root, 'repos', 'bareproj.git')
      const worktree = join(root, 'wt', 'bareproj')
      makeBareWithWorktrees(bare, [worktree], 'BAR')
      rmSync(bare, { recursive: true, force: true })
      writeGlobalConfig([join(root, 'wt')])

      const result = await resolve(worktree)

      expect(result.data?.project.path).toBe(worktree)
      expect(result.context).toMatchObject({ linkedWorktree: true })
      expect(registryFiles()).toEqual({})
      expect((await new ProjectService(true).getAllProjects(true))).toEqual([])
      await expect(new ProjectManager(true).createProject({ name: 'Orphan', code: 'ORP', path: worktree, ticketsPath: 'docs/CRs' }))
        .rejects
        .toThrow('linked git worktree')
    })
  })

  describe('automatic registration of an ordinary project', () => {
    it('does not take the entry of a same-named project elsewhere that still exists', async () => {
      const first = join(root, 'one', 'same')
      const second = join(root, 'two', 'same')
      writeConfig(first, 'ONE')
      writeConfig(second, 'TWO')
      writeGlobalConfig([join(root, 'elsewhere')])
      await resolve(first)
      const registered = registryFiles()

      const result = await resolve(second)

      expect(result.data).toMatchObject({ project: { code: 'TWO', path: second } })
      expect(result.context).toMatchObject({ registryEntryInUse: true })
      expect(registryFiles()).toEqual(registered)

      // Ticket commands there still act on its own files.
      const service = new ProjectService(true)
      const current = await resolve(second, service)
      expect((await service.getTicketProject(current as Parameters<ProjectService['getTicketProject']>[0]))?.project.path).toBe(second)
      expect((await service.getProjectByCodeOrIdFrom('TWO', second))?.project.path).toBe(second)
      expect(await service.getProjectByCodeOrIdFrom('TWO', first)).toBeNull()
      expect(registryFiles()).toEqual(registered)
    })
  })

  describe('explicit registration', () => {
    it('rejects ProjectManager.createProject for a linked worktree path and writes nothing', async () => {
      const canonical = join(root, 'repos', 'zeta')
      const worktree = join(root, 'wt', 'zeta')
      makeRepoWithWorktree(canonical, worktree, 'ZET', { configInCanonical: false })
      rmSync(join(worktree, '.mdt-config.toml'))
      writeGlobalConfig([join(root, 'elsewhere')])

      await expect(new ProjectManager(true).createProject({ name: 'Zeta', code: 'ZETA', path: worktree }))
        .rejects
        .toThrow(`Register the canonical checkout instead: ${canonical}`)
      expect(registryFiles()).toEqual({})
      expect(existsSync(join(worktree, '.mdt-config.toml'))).toBe(false)
      expect(existsSync(join(worktree, '.mdt-next'))).toBe(false)

      await new ProjectManager(true).createProject({ name: 'Zeta', code: 'ZETA', path: canonical })
      expect(registryPaths()).toEqual({ 'zeta.toml': canonical })
    })

    it('refuses a linked worktree path at the registry write itself', async () => {
      const canonical = join(root, 'repos', 'iota')
      const worktree = join(root, 'wt', 'iota')
      makeRepoWithWorktree(canonical, worktree, 'IOT')
      const project = (await resolve(worktree)).data!

      expect(() => new ProjectRegistry(true).registerProject(project)).toThrow('linked git worktree')
      expect(registryFiles()).toEqual({})
    })
  })
})
