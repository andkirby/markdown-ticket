/** Bounded Git/GitHub CLI I/O for explicit maintainer publication. */
import type { PublicationInput, PublicationPorts } from './publication'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { z } from 'zod'
import { PublicationError } from './publication'

export type CommandRunner = (binary: 'git' | 'gh', args: string[], input?: string) => Promise<string>
class CommandFailure extends Error {
  constructor(readonly httpStatus: number | null) {
    super('command-failed')
  }
}
const execute = promisify(execFile)
const runCommand: CommandRunner = async (binary, args, input) => {
  try {
    const pending = execute(binary, args, { encoding: 'utf8', timeout: binary === 'gh' ? 15000 : 5000, maxBuffer: 512 * 1024 })
    pending.child.stdin?.end(input)
    return (await pending).stdout
  }
  catch (error) {
    const status = typeof error === 'object' && error !== null && 'stderr' in error && typeof error.stderr === 'string'
      ? /HTTP (\d{3})/.exec(error.stderr)?.[1]
      : undefined
    throw new CommandFailure(status ? Number(status) : null)
  }
}
function originRepository(origin: string) {
  const scp = /^git@github\.com:([^/]+\/[^/]+)$/.exec(origin)
  if (scp)
    return scp[1].replace(/\.git$/, '').toLowerCase()
  try {
    const url = new URL(origin)
    if (url.hostname !== 'github.com' || url.port || url.search || url.hash || url.password || !['https:', 'ssh:'].includes(url.protocol) || (url.protocol === 'https:' ? url.username !== '' : url.username !== 'git'))
      return null
    return url.pathname.replace(/^\//, '').replace(/\.git$/, '').toLowerCase()
  }
  catch {
    return null
  }
}
export function createGitSource(cwd: string): PublicationPorts['source'] {
  return {
    async verify(input: PublicationInput) {
      try {
        const origin = (await runCommand('git', ['-C', cwd, 'remote', 'get-url', 'origin'])).trim()
        const commit = (await runCommand('git', ['-C', cwd, 'rev-parse', '--verify', '--end-of-options', `refs/tags/${input.tag}^{commit}`])).trim()
        if (originRepository(origin) !== input.repository || commit !== input.commit)
          throw new PublicationError('source-mismatch')
      }
      catch {
        throw new PublicationError('source-mismatch')
      }
    },
  }
}
const ObjectSchema = z.object({ object: z.object({ type: z.enum(['tag', 'commit']), sha: z.string().regex(/^[a-f\d]{40}$/) }) })
export function createGitHubProvider(repository: string, run: CommandRunner = runCommand): PublicationPorts['provider'] {
  const base = `repos/${repository}`
  async function request(endpoint: string, payload?: unknown): Promise<unknown> {
    try {
      const text = await run('gh', ['api', '--hostname', 'github.com', `${base}/${endpoint}`, '--method', payload === undefined ? 'GET' : 'POST', ...(payload === undefined ? [] : ['--input', '-'])], payload === undefined ? undefined : JSON.stringify(payload))
      return JSON.parse(text)
    }
    catch (error) {
      if (error instanceof CommandFailure)
        throw error
      throw new PublicationError('provider-failed')
    }
  }
  return {
    async resolveTag(tag) {
      let wire = await request(`git/ref/tags/${encodeURIComponent(tag)}`)
      const seen = new Set<string>()
      for (let depth = 0; depth < 8; depth++) {
        const decoded = ObjectSchema.safeParse(wire)
        if (!decoded.success)
          throw new PublicationError('provider-failed')
        const object = decoded.data.object
        if (object.type === 'commit')
          return object.sha
        if (seen.has(object.sha))
          throw new PublicationError('provider-failed')
        seen.add(object.sha)
        wire = await request(`git/tags/${object.sha}`)
      }
      throw new PublicationError('provider-failed')
    },
    async findRelease(tag) {
      try {
        return await request(`releases/tags/${encodeURIComponent(tag)}`)
      }
      catch (error) {
        if (error instanceof CommandFailure && error.httpStatus === 404)
          return null
        throw new PublicationError('provider-failed')
      }
    },
    readRelease: id => request(`releases/${id}`),
    createRelease: payload => request('releases', payload),
  }
}
