/**
 * MDT-300 AC-11: commands run in a linked Git worktree work with the
 * worktree's own files and never write its path to the global registry.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { runCli } from '../helpers/cli-runner.js'

const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_CONFIG_NOSYSTEM: '1' }

function git(cwd: string, ...args: string[]): void {
  execFileSync('git', args, { cwd, stdio: 'ignore', env: gitEnv })
}

function ticket(code: string, title: string): string {
  return `---\ncode: ${code}\ntitle: ${title}\nstatus: Proposed\ntype: Bug Fix\npriority: Medium\n---\n\n# ${title}\n`
}

describe('commands in a linked git worktree (MDT-300 AC-11)', () => {
  let root: string
  let configDir: string
  let canonical: string
  let worktree: string

  beforeEach(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'mdt-cli-worktree-')))
    configDir = join(root, 'config')
    canonical = join(root, 'repos', 'demo')
    worktree = join(root, 'worktrees', 'demo')
    mkdirSync(join(canonical, 'docs', 'CRs'), { recursive: true })
    mkdirSync(configDir)
    writeFileSync(join(configDir, 'config.toml'), `[discovery]\nautoDiscover = true\nsearchPaths = ["${join(root, 'elsewhere')}"]\nmaxDepth = 3\n`)
    writeFileSync(join(canonical, '.mdt-config.toml'), '[project]\nname = "Demo"\ncode = "DEMO"\nticketsPath = "docs/CRs"\nstartNumber = 1\ncounterFile = ".mdt-next"\n')
    writeFileSync(join(canonical, 'docs', 'CRs', 'DEMO-001-canonical-one.md'), ticket('DEMO-001', 'Canonical one'))
    git(canonical, 'init', '-q')
    git(canonical, 'add', '.')
    git(canonical, 'commit', '-q', '-m', 'init')
    git(canonical, 'worktree', 'add', '-q', '-b', 'DEMO-002', worktree)
    writeFileSync(join(worktree, 'docs', 'CRs', 'DEMO-002-worktree-two.md'), ticket('DEMO-002', 'Worktree two'))
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  function cli(args: string[], cwd = worktree) {
    return runCli(args, { cwd, env: { CONFIG_DIR: configDir } })
  }

  function registry(): Record<string, string> {
    const dir = join(configDir, 'projects')
    let files: string[] = []
    try {
      files = readdirSync(dir)
    }
    catch {}
    return Object.fromEntries(files.sort().map(file => [file, readFileSync(join(dir, file), 'utf8')]))
  }

  /** Every file under the canonical checkout's tickets folder, with its bytes. */
  function canonicalTickets(): Record<string, string> {
    const dir = join(canonical, 'docs', 'CRs')
    return Object.fromEntries(readdirSync(dir).sort().map(file => [file, readFileSync(join(dir, file), 'utf8')]))
  }

  function worktreeTicketFiles(): string[] {
    return readdirSync(join(worktree, 'docs', 'CRs')).filter(file => file.endsWith('.md')).sort()
  }

  async function expectWorktreeCommandsWork(): Promise<void> {
    const canonicalBefore = canonicalTickets()

    const current = await cli(['project', 'current', '--json'])
    expect(current.exitCode).toBe(0)
    expect(JSON.parse(current.stdout).data.project.paths.root).toBe(worktree)

    const list = await cli(['ticket', 'list', '--json'])
    expect(list.exitCode).toBe(0)
    const listed = JSON.parse(list.stdout).data
    expect(listed.items.map((item: { key: string }) => item.key).sort()).toEqual(['DEMO-001', 'DEMO-002'])
    expect(listed.project.paths.root).toBe(worktree)

    for (const key of ['2', 'DEMO-002']) {
      const get = await cli(['ticket', 'get', key, '--json'])
      expect(get.exitCode).toBe(0)
      expect(JSON.parse(get.stdout).data.ticket.title).toBe('Worktree two')
    }

    const attr = await cli(['ticket', 'attr', '2', 'assignee=Alice'])
    expect(attr.exitCode).toBe(0)
    expect(readFileSync(join(worktree, 'docs', 'CRs', 'DEMO-002-worktree-two.md'), 'utf8')).toContain('assignee: Alice')

    expect((await cli(['ticket', 'deps', '2'])).exitCode).toBe(0)

    // rename: shorthand and full key both act on the worktree's own file
    const rename = await cli(['ticket', 'rename', '2', 'Renamed two'])
    expect(rename.stderr).toBe('')
    expect(rename.exitCode).toBe(0)
    expect(worktreeTicketFiles()).toEqual(['DEMO-001-canonical-one.md', 'DEMO-002-renamed-two.md'])
    expect(readFileSync(join(worktree, 'docs', 'CRs', 'DEMO-002-renamed-two.md'), 'utf8')).toContain('# Renamed two')

    const renameFull = await cli(['ticket', 'rename', 'DEMO-002', 'Renamed again'])
    expect(renameFull.stderr).toBe('')
    expect(renameFull.exitCode).toBe(0)
    expect(worktreeTicketFiles()).toEqual(['DEMO-001-canonical-one.md', 'DEMO-002-renamed-again.md'])

    // delete: removes the worktree's own file
    const remove = await cli(['ticket', 'delete', '2', '--force'])
    expect(remove.stderr).toBe('')
    expect(remove.exitCode).toBe(0)
    expect(worktreeTicketFiles()).toEqual(['DEMO-001-canonical-one.md'])

    expect(canonicalTickets()).toEqual(canonicalBefore)
  }

  test('canonical project unregistered: works and registers nothing', async () => {
    await expectWorktreeCommandsWork()
    expect(registry()).toEqual({})
  })

  test('canonical project registered: works and leaves the canonical entry byte-identical', async () => {
    expect((await cli(['project', 'current'], canonical)).exitCode).toBe(0)
    const before = registry()
    expect(Object.values(before).join('')).toContain(`path = "${canonical}"`)

    await expectWorktreeCommandsWork()
    expect(registry()).toEqual(before)
  })

  test('canonical project missing from the main checkout: works and registers nothing', async () => {
    rmSync(join(canonical, '.mdt-config.toml'))

    await expectWorktreeCommandsWork()
    expect(registry()).toEqual({})
  })

  test('ticket create --project with the worktree code creates in the worktree and registers nothing', async () => {
    const canonicalBefore = canonicalTickets()

    const create = await cli(['ticket', 'create', '--project', 'DEMO', '--json', 'feature', 'Made in worktree'])

    expect(create.stderr).toBe('')
    expect(create.exitCode).toBe(0)
    expect(worktreeTicketFiles().some(file => file.endsWith('-made-in-worktree.md'))).toBe(true)
    expect(canonicalTickets()).toEqual(canonicalBefore)
    expect(registry()).toEqual({})
  })

  test('project init is refused in a linked worktree', async () => {
    rmSync(join(worktree, '.mdt-config.toml'))

    const init = await cli(['project', 'init', 'OTHER', 'Other'])

    expect(init.exitCode).not.toBe(0)
    expect(init.stderr + init.stdout).toContain('linked git worktree')
    expect(registry()).toEqual({})
  })
})
