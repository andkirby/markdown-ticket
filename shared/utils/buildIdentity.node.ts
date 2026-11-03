import type { BuildIdentity } from '@mdt/domain-contracts'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync, realpathSync, statSync } from 'node:fs'
import { StableReleaseVersionSchema } from '@mdt/domain-contracts'
import { parseBuildIdentity, unknownBuildIdentity } from './buildIdentity.js'

/** Build-only capture. Runtime consumers call readBuildIdentity, never this function. */
export function captureBuildIdentity(component: BuildIdentity['component'], repoRoot: string): BuildIdentity {
  const buildId = randomUUID()
  try {
    const root = realpathSync(repoRoot)
    const git = (...args: string[]) => execFileSync('git', ['-C', root, ...args], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
      timeout: 3000,
      maxBuffer: 1024 * 1024,
    }).trim()
    if (realpathSync(git('rev-parse', '--show-toplevel')) !== root)
      return Object.freeze({ ...unknownBuildIdentity(component), buildId })
    const commit = git('rev-parse', '--verify', 'HEAD')
    const dirty = git('status', '--porcelain=v1', '--untracked-files=normal') !== ''
    const versions = new Set(git('tag', '--points-at', 'HEAD').split('\n').map(tag => tag.replace(/^v/, '')).filter(tag => StableReleaseVersionSchema.safeParse(tag).success))
    const version = !dirty && versions.size === 1 ? [...versions][0] : null
    return parseBuildIdentity({ schemaVersion: 1, component, version, commit, source: version ? 'release' : 'development', dirty, buildId }, component)
  }
  catch {
    return Object.freeze({ ...unknownBuildIdentity(component), buildId })
  }
}

/** Read exactly once at consumer startup; paths/cwd are not part of the response. */
export function readBuildIdentity(location: URL, component: BuildIdentity['component']): BuildIdentity {
  try {
    if (statSync(location).size > 16 * 1024)
      return unknownBuildIdentity(component)
    return parseBuildIdentity(JSON.parse(readFileSync(location, 'utf8')), component)
  }
  catch {
    return unknownBuildIdentity(component)
  }
}
