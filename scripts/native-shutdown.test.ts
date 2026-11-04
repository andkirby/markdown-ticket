import { existsSync } from 'node:fs'
import { describe, expect, test } from 'bun:test'

async function load() {
  expect(
    existsSync(new URL('../shared/utils/workGroup.ts', import.meta.url)),
  ).toBe(true)
  return import('../shared/utils/workGroup.ts')
}
function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((accept) => {
    resolve = accept
  })
  return { promise, resolve }
}
describe('native work admission and settlement', () => {
  test('stop rejects new leases but settles an admitted operation exactly once', async () => {
    const { WorkGroup } = await load()
    const group = new WorkGroup()
    const gate = deferred()
    let writes = 0
    const operation = group.admit().run(async () => {
      await gate.promise
      writes++
    })
    const stop = group.stop()
    expect(group.stop()).toBe(stop)
    expect(() => group.admit()).toThrow()
    let done = false
    void stop.then(() => {
      done = true
    })
    await new Promise(resolve => setTimeout(resolve, 5))
    expect(done).toBe(false)
    gate.resolve()
    await operation
    await stop
    expect(writes).toBe(1)
  })
  test('existing request lease retains chained asynchronous ownership after stopping', async () => {
    const { WorkGroup } = await load()
    const group = new WorkGroup()
    const lease = group.admit()
    const first = deferred()
    const second = deferred()
    let settled = false
    const action = lease.run(async () => {
      await first.promise
      void lease.run(async () => {
        await second.promise
        settled = true
      })
    })
    const stop = group.stop()
    first.resolve()
    await action
    await new Promise(resolve => setTimeout(resolve, 5))
    expect(settled).toBe(false)
    second.resolve()
    await stop
    expect(settled).toBe(true)
  })
  test('settled rejection does not lose remaining owned work', async () => {
    const { WorkGroup } = await load()
    const group = new WorkGroup()
    const gate = deferred()
    const failed = group.admit().run(async () => {
      throw new Error('controlled outcome')
    })
    const waited = group.admit().run(() => gate.promise)
    await expect(failed).rejects.toThrow('controlled outcome')
    const stop = group.stop()
    gate.resolve()
    await waited
    await stop
  })
})
