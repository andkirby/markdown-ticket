import type { ReleaseCache, ReleaseControl } from '@mdt/domain-contracts'
import { Buffer } from 'node:buffer'
import { randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { mkdir, open, rename, unlink } from 'node:fs/promises'
import { hostname } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { ReleaseCacheSchema as CacheSchema, ReleaseControlSchema as ControlSchema, ReleaseLeaseSchema as LeaseSchema } from '@mdt/domain-contracts'
import { DiscoveryFailure } from './policy.js'

export type { ReleaseCache, ReleaseControl } from '@mdt/domain-contracts'

function code(error: unknown) {
  return typeof error === 'object' && error !== null && 'code' in error ? error.code : undefined
}

export class ReleaseStore {
  readonly directory: string
  constructor(directory: string) {
    this.directory = join(directory, 'updates')
  }

  private file(name: string) {
    return join(this.directory, name)
  }

  async read(name: string, limit: number): Promise<unknown | null> {
    let handle
    try {
      handle = await open(this.file(name), constants.O_RDONLY | constants.O_NONBLOCK | constants.O_NOFOLLOW)
      const stat = await handle.stat()
      if (!stat.isFile() || stat.size > limit)
        throw new DiscoveryFailure('storage')
      const buffer = Buffer.alloc(limit + 1)
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0)
      if (bytesRead > limit)
        throw new DiscoveryFailure('storage')
      const raw: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buffer.subarray(0, bytesRead)))
      if (raw === null)
        throw new DiscoveryFailure('storage')
      return raw
    }
    catch (error) {
      if (code(error) === 'ENOENT')
        return null
      throw new DiscoveryFailure('storage')
    }
    finally {
      await handle?.close()
    }
  }

  async control(): Promise<ReleaseControl | null> {
    const raw = await this.read('control.json', 4096)
    if (raw === null)
      return null
    const parsed = ControlSchema.safeParse(raw)
    if (!parsed.success)
      throw new DiscoveryFailure('storage')
    return parsed.data
  }

  async cache(): Promise<{ value: ReleaseCache | null, corrupt: boolean }> {
    try {
      const raw = await this.read('cache.json', 16384)
      if (raw === null)
        return { value: null, corrupt: false }
      const parsed = CacheSchema.safeParse(raw)
      return parsed.success ? { value: parsed.data, corrupt: false } : { value: null, corrupt: true }
    }
    catch {
      return { value: null, corrupt: true }
    }
  }

  async write(name: 'control.json' | 'cache.json', data: ReleaseControl | ReleaseCache) {
    const parsed = name === 'control.json' ? ControlSchema.parse(data) : CacheSchema.parse(data)
    const temp = this.file(`.${name}.${randomUUID()}.tmp`)
    let handle
    try {
      handle = await open(temp, 'wx', 0o600)
      await handle.writeFile(JSON.stringify(parsed))
      await handle.sync()
      await handle.close()
      handle = undefined
      await rename(temp, this.file(name))
      const dir = await open(this.directory, 'r')
      try {
        await dir.sync()
      }
      finally {
        await dir.close()
      }
    }
    catch {
      throw new DiscoveryFailure('storage')
    }
    finally {
      await handle?.close()
      await unlink(temp).catch(() => {})
    }
  }

  async lease(): Promise<(() => Promise<void>) | null> {
    await mkdir(this.directory, { recursive: true, mode: 0o700 })
    const token = randomUUID()
    const record = { host: hostname(), pid: process.pid, token }
    const create = async () => {
      const handle = await open(this.file('lease.json'), 'wx', 0o600)
      try {
        await handle.writeFile(JSON.stringify(record))
        await handle.sync()
      }
      finally {
        await handle.close()
      }
    }
    try {
      await create()
    }
    catch (error) {
      if (code(error) !== 'EEXIST')
        throw new DiscoveryFailure('coordination')
      const old = LeaseSchema.safeParse(await this.read('lease.json', 4096))
      if (!old.success || old.data.host !== hostname())
        throw new DiscoveryFailure('coordination')
      if (!dead(old.data.pid))
        return null
      let guard
      try {
        guard = await open(this.file('lease.reclaim'), 'wx', 0o600)
      }
      catch (error) {
        if (code(error) === 'EEXIST')
          return null
        throw new DiscoveryFailure('coordination')
      }
      try {
        const latest = LeaseSchema.safeParse(await this.read('lease.json', 4096))
        if (!latest.success || latest.data.token !== old.data.token || !dead(latest.data.pid))
          return null
        await unlink(this.file('lease.json'))
        await create()
      }
      finally {
        await guard.close()
        await unlink(this.file('lease.reclaim'))
      }
    }
    return async () => {
      const latest = LeaseSchema.safeParse(await this.read('lease.json', 4096))
      if (latest.success && latest.data.token === token)
        await unlink(this.file('lease.json'))
    }
  }
}
function dead(pid: number) {
  try {
    process.kill(pid, 0)
    return false
  }
  catch (error) {
    return code(error) === 'ESRCH'
  }
}
export function initialControl(): ReleaseControl {
  return { schemaVersion: 1, installationId: randomUUID(), lastAttempt: null, lastSuccess: null, nextAllowed: 0, nextScheduled: 0, failures: 0, error: null }
}
