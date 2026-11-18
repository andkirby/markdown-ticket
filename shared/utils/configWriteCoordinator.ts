import { realpathSync } from 'node:fs'
import * as path from 'node:path'

const pendingWrites = new Map<string, Promise<void>>()

/** Resolve existing parent aliases even before the config directory is created. */
function resourceKey(filePath: string): string {
  const absolute = path.resolve(filePath)
  const parent = path.dirname(absolute)
  try {
    return path.join(realpathSync(parent), path.basename(absolute))
  }
  catch (error) {
    if (!(typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT'))
      throw error
    return path.join(resourceKey(parent), path.basename(absolute))
  }
}

/**
 * One process-local queue for participating config file writers. Call before
 * reading and await through atomic replacement. This is not an editor/process
 * lock or a transaction across files; do not acquire recursively for one file.
 */
export async function coordinateConfigWrite<T>(filePath: string, mutate: () => Promise<T>): Promise<T> {
  const key = resourceKey(filePath)
  const previous = pendingWrites.get(key) ?? Promise.resolve()
  let release!: () => void
  const completed = new Promise<void>((resolve) => {
    release = resolve
  })
  pendingWrites.set(key, completed)
  await previous
  try {
    return await mutate()
  }
  finally {
    release()
    if (pendingWrites.get(key) === completed)
      pendingWrites.delete(key)
  }
}
