/**
 * `project init` ids: the id written for a directory must be one discovery
 * accepts (it matches the directory name), and init must never replace another
 * project's registry entry. Rules: docs/architecture/project-identity-and-worktrees.md.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { ProjectService } from '../../../services/ProjectService.js'
import { TestEnvironment } from '../../../test-lib/index.js'
import { ProjectManager } from '../../ProjectManager.js'

describe('project init ids', () => {
  let testEnv: TestEnvironment
  let registryDir: string
  let root: string
  let caseCounter = 0

  beforeAll(async () => {
    testEnv = new TestEnvironment()
    await testEnv.setup()
    registryDir = join(testEnv.getConfigDirectory(), 'projects')
  })

  beforeEach(() => {
    caseCounter += 1
    root = join(realpathSync(testEnv.getTempDirectory()), `id-case-${caseCounter}`)
    mkdirSync(root, { recursive: true })
    rmSync(registryDir, { recursive: true, force: true })
    mkdirSync(registryDir, { recursive: true })
    rmSync(join(testEnv.getConfigDirectory(), 'config.toml'), { force: true })
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  function registryFiles(): Record<string, string> {
    return Object.fromEntries(readdirSync(registryDir).sort().map(file => [file, readFileSync(join(registryDir, file), 'utf8')]))
  }

  async function init(dir: string, code: string) {
    mkdirSync(dir, { recursive: true })
    return new ProjectManager(true).createProject({ name: code, code, path: dir, ticketsPath: 'docs/CRs' })
  }

  it('gives My.Proj, my_proj and MyProj ids that match their directories, and lists all three', async () => {
    const dirs = [join(root, 'a', 'My.Proj'), join(root, 'b', 'my_proj'), join(root, 'c', 'MyProj')]

    const created = [await init(dirs[0], 'DOT'), await init(dirs[1], 'UND'), await init(dirs[2], 'CAM')]

    expect(created.map(project => project.id)).toEqual(['my.proj', 'my_proj', 'myproj'])
    expect(Object.keys(registryFiles())).toEqual(['my.proj.toml', 'my_proj.toml', 'myproj.toml'])
    const listed = await new ProjectService(true).getAllProjects(true)
    expect(listed.map(project => [project.id, project.project.path]).sort()).toEqual([
      ['my.proj', dirs[0]],
      ['my_proj', dirs[1]],
      ['myproj', dirs[2]],
    ])
  })

  it('keeps the id it gave before for a plain directory name', async () => {
    const project = await init(join(root, 'plain-name2'), 'PLN')
    expect(project.id).toBe('plain-name2')
    expect(Object.keys(registryFiles())).toEqual(['plain-name2.toml'])
  })

  it('refuses, before writing anything, a directory whose id another project\'s registry entry holds', async () => {
    await init(join(root, 'a', 'MyProj'), 'FST')
    const before = registryFiles()
    const second = join(root, 'b', 'myproj')
    mkdirSync(second, { recursive: true })

    await expect(new ProjectManager(true).createProject({ name: 'Second', code: 'SEC', path: second, ticketsPath: 'docs/CRs' }))
      .rejects
      .toThrow('Project id "myproj" is already registered for another project')

    expect(registryFiles()).toEqual(before)
    expect(readdirSync(second)).toEqual([])
  })

  it('refuses before creating the directory when the project path would be created', async () => {
    await init(join(root, 'a', 'proj'), 'FST')
    const second = join(root, 'b', 'proj')

    await expect(new ProjectManager(true).createProject({ name: 'Second', code: 'SEC', path: second, ticketsPath: 'docs/CRs', createProjectPath: true }))
      .rejects
      .toThrow('already registered for another project')

    expect(existsSync(second)).toBe(false)
  })

  it('replaces an entry whose directory no longer exists', async () => {
    const gone = join(root, 'gone', 'proj')
    await init(gone, 'GONE')
    rmSync(gone, { recursive: true, force: true })
    const moved = join(root, 'moved', 'proj')

    await init(moved, 'MOVED')

    expect(readFileSync(join(registryDir, 'proj.toml'), 'utf8')).toContain(`path = "${moved}"`)
  })

  it('refuses a directory name that cannot be a project id, before writing anything', async () => {
    const dir = join(root, 'My Proj')
    mkdirSync(dir, { recursive: true })

    await expect(new ProjectManager(true).createProject({ name: 'Spaced', code: 'SPC', path: dir, ticketsPath: 'docs/CRs' }))
      .rejects
      .toThrow('Directory name "My Proj" cannot be used as a project id')

    expect(registryFiles()).toEqual({})
    expect(readdirSync(dir)).toEqual([])
  })
})
