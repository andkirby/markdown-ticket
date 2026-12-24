import type { SuperAgentTest } from 'supertest'
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import { cleanupAuthenticatedTestEnvironment, setupAuthenticatedTestEnvironment } from './setup'

// Exercise the production project services rather than the API suite's default shared mock.
jest.mock('@mdt/shared/services/ProjectService.js', () => jest.requireActual('../../../shared/services/ProjectService.ts'))

const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_CONFIG_NOSYSTEM: '1' }
const git = (cwd: string, ...args: string[]) => execFileSync('git', args, { cwd, stdio: 'ignore', env: gitEnv })

/**
 * MDT-300: an old registry entry that points at a linked worktree is loaded
 * from the main checkout; a REST update must write there too.
 * Rule: docs/architecture/project-identity-and-worktrees.md (Registry Rules).
 */
describe('PUT /api/projects/:code/update for a registry entry that points at a linked worktree', () => {
  let tempDir: string
  let authRequest: SuperAgentTest
  let canonical: string
  let worktree: string
  let registryFile: string

  beforeAll(async () => {
    const context = await setupAuthenticatedTestEnvironment()
    ;({ tempDir, authRequest } = context)
    const root = realpathSync(tempDir)
    canonical = join(root, 'a', 'proj')
    worktree = join(root, 'b', 'proj')
    mkdirSync(canonical, { recursive: true })
    writeFileSync(join(canonical, '.mdt-config.toml'), '[project]\nname = "Proj"\ncode = "PRJ"\nticketsPath = "docs/CRs"\nstartNumber = 1\ncounterFile = ".mdt-next"\n')
    git(canonical, 'init', '-q')
    git(canonical, 'add', '.')
    git(canonical, 'commit', '-q', '-m', 'init')
    git(canonical, 'worktree', 'add', '-q', '-b', 'PRJ-001', worktree)
    mkdirSync(join(context.configDir, 'projects'), { recursive: true })
    registryFile = join(context.configDir, 'projects', 'proj.toml')
    writeFileSync(registryFile, `[project]\npath = "${worktree}"\nactive = true\n\n[metadata]\ndateRegistered = "2024-01-01"\nlastAccessed = "2024-01-02"\nversion = "1.0.0"\n`)
  })

  afterAll(async () => {
    await cleanupAuthenticatedTestEnvironment(authRequest, tempDir)
  })

  it('writes the main checkout that the project list shows, and leaves the worktree and the registry file alone', async () => {
    const worktreeConfig = readFileSync(join(worktree, '.mdt-config.toml'), 'utf8')
    const registry = readFileSync(registryFile, 'utf8')

    const response = await authRequest.put('/api/projects/PRJ/update').send({ description: 'from rest' })

    expect(response.status).toBe(200)
    expect(response.body.project.path).toBe(canonical)
    expect(response.body.project.description).toBe('from rest')
    expect(readFileSync(join(canonical, '.mdt-config.toml'), 'utf8')).toContain('description = "from rest"')
    expect(readFileSync(join(worktree, '.mdt-config.toml'), 'utf8')).toBe(worktreeConfig)
    expect(readFileSync(registryFile, 'utf8')).toBe(registry)
  })
})
