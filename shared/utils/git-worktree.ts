import * as fs from 'node:fs'
import * as path from 'node:path'

/**
 * Git checkout facts for a project path, read from Git's own metadata files.
 * See docs/architecture/project-identity-and-worktrees.md (Worktree Detection).
 */
export interface GitWorktreeInfo {
  /** The inspected path, resolved to an absolute path. */
  path: string
  /** Top directory of the checkout that contains `path` (the directory holding `.git`). */
  checkoutRoot: string
  /** Equivalent of `git rev-parse --git-dir`. */
  gitDir: string
  /** Equivalent of `git rev-parse --git-common-dir`. */
  gitCommonDir: string
  /** The checkout was created by `git worktree add`; a clone or a submodule is not. */
  isLinkedWorktree: boolean
  /** For a linked worktree of a non-bare repository: the same relative path inside the main checkout. */
  canonicalProjectPath?: string
  /** A linked worktree of a bare repository that still exists: there is no main checkout. */
  bareRepository?: boolean
}

/** Real path of `target`, or of its nearest existing ancestor joined with the missing rest. */
function realpathOrResolved(target: string): string {
  const resolved = path.resolve(target)
  const parent = path.dirname(resolved)
  try {
    return fs.realpathSync(resolved)
  }
  catch {
    return parent === resolved ? resolved : path.join(realpathOrResolved(parent), path.basename(resolved))
  }
}

function isWithin(parent: string, child: string): boolean {
  const relative = path.relative(parent, child)
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
}

/** `gitdir: <path>` from a `.git` file, resolved against the checkout root. */
function readGitFilePointer(gitFile: string, checkoutRoot: string): string | null {
  const line = fs.readFileSync(gitFile, 'utf8').split(/\r?\n/).find(entry => entry.startsWith('gitdir:'))
  const target = line?.slice('gitdir:'.length).trim()
  return target ? path.resolve(checkoutRoot, target) : null
}

/**
 * Inspects the Git checkout containing `targetPath` without running Git.
 *
 * Git marks a linked worktree with a `.git` file whose `gitdir` holds a
 * `commondir` file; the common dir's `worktrees/` area contains that gitdir.
 * Clones (`.git` directory), submodules and `--separate-git-dir` checkouts have
 * no `commondir`. A pointer to a missing `<common dir>/worktrees/<name>` (the
 * main repository was removed) still counts as a linked worktree. Returns null
 * outside a checkout or when the metadata cannot be read, so callers fall back
 * to their ordinary path rules.
 */
export function inspectGitWorktree(targetPath: string): GitWorktreeInfo | null {
  const resolvedPath = path.resolve(targetPath)
  let dir = resolvedPath

  try {
    while (true) {
      const dotGit = path.join(dir, '.git')
      const stat = fs.lstatSync(dotGit, { throwIfNoEntry: false })

      if (stat?.isDirectory())
        return { path: resolvedPath, checkoutRoot: dir, gitDir: dotGit, gitCommonDir: dotGit, isLinkedWorktree: false }

      if (stat?.isFile())
        return inspectGitFile(resolvedPath, dir, dotGit)

      const parent = path.dirname(dir)
      if (parent === dir)
        return null
      dir = parent
    }
  }
  catch {
    return null
  }
}

function inspectGitFile(resolvedPath: string, checkoutRoot: string, gitFile: string): GitWorktreeInfo | null {
  const gitDir = readGitFilePointer(gitFile, checkoutRoot)
  if (!gitDir)
    return null

  const commonDirFile = path.join(gitDir, 'commondir')
  let gitCommonDir: string
  if (fs.existsSync(commonDirFile)) {
    gitCommonDir = path.resolve(gitDir, fs.readFileSync(commonDirFile, 'utf8').trim())
  }
  else if (!fs.existsSync(gitDir) && path.basename(path.dirname(gitDir)) === 'worktrees') {
    // The main repository was moved or deleted. The pointer still has Git's
    // linked-worktree shape `<common dir>/worktrees/<name>`; trust it, so an
    // orphaned worktree is not registered as a project of its own.
    gitCommonDir = path.dirname(path.dirname(gitDir))
  }
  else {
    return { path: resolvedPath, checkoutRoot, gitDir, gitCommonDir: gitDir, isLinkedWorktree: false }
  }

  const isLinkedWorktree = isWithin(
    realpathOrResolved(path.join(gitCommonDir, 'worktrees')),
    realpathOrResolved(gitDir),
  )
  if (!isLinkedWorktree)
    return { path: resolvedPath, checkoutRoot, gitDir, gitCommonDir, isLinkedWorktree: false }

  if (isBareRepository(gitCommonDir))
    return { path: resolvedPath, checkoutRoot, gitDir, gitCommonDir, isLinkedWorktree: true, bareRepository: true }

  // A non-bare repository keeps its common dir at `<main checkout>/.git`.
  const canonicalProjectPath = path.basename(gitCommonDir) === '.git'
    ? path.join(path.dirname(gitCommonDir), path.relative(checkoutRoot, resolvedPath))
    : undefined

  return { path: resolvedPath, checkoutRoot, gitDir, gitCommonDir, isLinkedWorktree: true, canonicalProjectPath }
}

/** `core.bare = true` in the repository's own config file; a missing or unreadable repository is not bare. */
function isBareRepository(gitCommonDir: string): boolean {
  let content: string
  try {
    content = fs.readFileSync(path.join(gitCommonDir, 'config'), 'utf8')
  }
  catch {
    return false
  }
  let inCore = false
  for (const raw of content.split(/\r?\n/)) {
    const line = raw.trim()
    const section = /^\[([^\]]*)\]/.exec(line)
    if (section) {
      inCore = section[1].trim().split(/[\s"]/)[0].toLowerCase() === 'core'
      continue
    }
    const entry = inCore ? /^bare\s*=\s*(\S+)/i.exec(line) : null
    if (entry)
      return ['true', 'yes', 'on', '1'].includes(entry[1].toLowerCase())
  }
  return false
}

/**
 * Whether the checkout may not hold a project's registry entry or be
 * discovered as a project: a linked worktree whose repository has a main
 * checkout (that checkout owns the identity), or whose repository is gone.
 * A linked worktree of an existing bare repository has no main checkout, so
 * it may host the project. See docs/architecture/project-identity-and-worktrees.md.
 */
export function isRegistrationBlockingWorktree(info: GitWorktreeInfo | null): boolean {
  return info?.isLinkedWorktree === true && info.bareRepository !== true
}

/** isRegistrationBlockingWorktree for the checkout containing `targetPath`. */
export function blocksProjectRegistration(targetPath: string): boolean {
  return isRegistrationBlockingWorktree(inspectGitWorktree(targetPath))
}

/** Whether `targetPath` lies inside a linked Git worktree. Unreadable metadata counts as not linked. */
export function isLinkedGitWorktree(targetPath: string): boolean {
  return inspectGitWorktree(targetPath)?.isLinkedWorktree === true
}
