/**
 * MDT-300 AC-11: linked-worktree detection agrees with Git on real checkouts.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { inspectGitWorktree, isLinkedGitWorktree } from '../git-worktree.js'

const gitEnv = { ...process.env, GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@t', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@t', GIT_CONFIG_NOSYSTEM: '1' }

function git(cwd: string, ...args: string[]): string {
  return execFileSync('git', args, { cwd, env: gitEnv, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim()
}

function makeRepo(repoPath: string): string {
  mkdirSync(join(repoPath, 'sub'), { recursive: true })
  writeFileSync(join(repoPath, 'sub', 'file.txt'), 'x')
  git(repoPath, 'init', '-q')
  git(repoPath, 'add', '.')
  git(repoPath, 'commit', '-q', '-m', 'init')
  return repoPath
}

function gitFacts(cwd: string) {
  return {
    gitDir: realpathSync(git(cwd, 'rev-parse', '--path-format=absolute', '--git-dir')),
    gitCommonDir: realpathSync(git(cwd, 'rev-parse', '--path-format=absolute', '--git-common-dir')),
  }
}

function detectedFacts(cwd: string) {
  const info = inspectGitWorktree(cwd)
  return info && { gitDir: realpathSync(info.gitDir), gitCommonDir: realpathSync(info.gitCommonDir) }
}

describe('inspectGitWorktree (MDT-300 AC-11)', () => {
  let root: string

  beforeEach(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'mdt-git-worktree-')))
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it('reports a clone as not linked, with Git\'s own dirs', () => {
    const repo = makeRepo(join(root, 'repo'))

    expect(inspectGitWorktree(repo)).toMatchObject({ isLinkedWorktree: false, checkoutRoot: repo })
    expect(detectedFacts(repo)).toEqual(gitFacts(repo))
    expect(isLinkedGitWorktree(join(repo, 'sub'))).toBe(false)
  })

  it('reports a git clone of another checkout as not linked', () => {
    const origin = makeRepo(join(root, 'origin'))
    git(root, 'clone', '-q', origin, 'copy')

    expect(isLinkedGitWorktree(join(root, 'copy'))).toBe(false)
  })

  it('reports a same-basename linked worktree as linked and maps it to the main checkout', () => {
    const repo = makeRepo(join(root, 'repo', 'markdown-ticket'))
    const worktree = join(root, '.codex', 'worktrees', '591e', 'markdown-ticket')
    git(repo, 'worktree', 'add', '-q', '-b', 'MDT-001', worktree)

    expect(inspectGitWorktree(worktree)).toMatchObject({ isLinkedWorktree: true, checkoutRoot: worktree, canonicalProjectPath: repo })
    expect(detectedFacts(worktree)).toEqual(gitFacts(worktree))
    expect(inspectGitWorktree(join(worktree, 'sub'))).toMatchObject({ isLinkedWorktree: true, canonicalProjectPath: join(repo, 'sub') })
    expect(isLinkedGitWorktree(repo)).toBe(false)
  })

  it('detects a worktree created with a relative path from inside the repository', () => {
    const repo = makeRepo(join(root, 'repo'))
    git(repo, 'worktree', 'add', '-q', '-b', 'rel', '../rel-wt')

    expect(inspectGitWorktree(join(root, 'rel-wt'))).toMatchObject({ isLinkedWorktree: true, canonicalProjectPath: repo })
  })

  it('still reports a linked worktree after its main repository was deleted', () => {
    const repo = makeRepo(join(root, 'repo'))
    const worktree = join(root, 'wt', 'repo')
    git(repo, 'worktree', 'add', '-q', '-b', 'orphan', worktree)
    rmSync(repo, { recursive: true, force: true })

    expect(inspectGitWorktree(worktree)).toMatchObject({ isLinkedWorktree: true, canonicalProjectPath: repo })
  })

  it('reports a worktree of a bare repository as linked without a canonical checkout', () => {
    const origin = makeRepo(join(root, 'origin'))
    git(root, 'clone', '-q', '--bare', origin, 'bare.git')
    git(join(root, 'bare.git'), 'worktree', 'add', '-q', join(root, 'bare-wt'))

    const info = inspectGitWorktree(join(root, 'bare-wt'))
    expect(info).toMatchObject({ isLinkedWorktree: true })
    expect(info?.canonicalProjectPath).toBeUndefined()
  })

  it('reports a --separate-git-dir checkout as not linked', () => {
    mkdirSync(join(root, 'sep'))
    git(join(root, 'sep'), 'init', '-q', '--separate-git-dir', join(root, 'sep.git'))

    expect(inspectGitWorktree(join(root, 'sep'))).toMatchObject({ isLinkedWorktree: false })
    expect(detectedFacts(join(root, 'sep'))).toEqual(gitFacts(join(root, 'sep')))
  })

  it('reports a submodule as not linked', () => {
    const library = makeRepo(join(root, 'library'))
    const app = makeRepo(join(root, 'app'))
    git(app, '-c', 'protocol.file.allow=always', 'submodule', 'add', '-q', library, 'lib')

    expect(inspectGitWorktree(join(app, 'lib'))).toMatchObject({ isLinkedWorktree: false, checkoutRoot: join(app, 'lib') })
    expect(detectedFacts(join(app, 'lib'))).toEqual(gitFacts(join(app, 'lib')))
  })

  it('returns null outside any checkout and for an unreadable .git file', () => {
    mkdirSync(join(root, 'plain'))
    expect(inspectGitWorktree(join(root, 'plain'))).toBeNull()

    mkdirSync(join(root, 'broken'))
    writeFileSync(join(root, 'broken', '.git'), 'not a pointer')
    expect(inspectGitWorktree(join(root, 'broken'))).toBeNull()
    expect(isLinkedGitWorktree(join(root, 'broken'))).toBe(false)
  })
})
