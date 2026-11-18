import { describe, expect, it, mock } from 'bun:test'
import { ScalarSession } from './scalarSession'

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}
async function settle() {
  for (let i = 0; i < 10; i++) await Promise.resolve()
}

describe('Settings scalar session', () => {
  it('serializes writes and coalesces only unsent values', async () => {
    const session = new ScalarSession()
    const first = deferred<unknown>()
    const requests: unknown[] = []
    session.bind('a', 1, {
      write: (value) => {
        requests.push(value)
        return requests.length === 1 ? first.promise : Promise.resolve(value)
      },
    })
    session.bind('b', false, {
      write: async (value) => {
        requests.push(value)
        return value
      },
    })
    session.commit('a', 2)
    session.commit('b', true)
    session.commit('a', 3)
    session.commit('a', 4)
    expect(requests).toEqual([2])
    first.resolve(2)
    await settle()
    expect(requests).toEqual([2, true, 4])
    expect(session.snapshot().a.confirmed).toBe(4)
    expect(session.snapshot().a.status).toBe('saved')
  })
  it('deduplicates Enter then blur and skips unchanged values', async () => {
    const session = new ScalarSession()
    const write = mock(async value => value)
    session.bind('count', 4, { write })
    session.commit('count', 4)
    expect(write).not.toHaveBeenCalled()
    session.edit('count', '5')
    session.commit('count', 5)
    session.commit('count', 5)
    await settle()
    expect(write).toHaveBeenCalledTimes(1)
  })
  it('keeps a newer incomplete draft when an older write is acknowledged', async () => {
    const session = new ScalarSession()
    const response = deferred<unknown>()
    session.bind('count', 2, { write: () => response.promise })
    session.commit('count', 3)
    session.edit('count', '-')
    response.resolve(3)
    await settle()
    expect(session.snapshot().count).toMatchObject({
      confirmed: 3,
      draft: '-',
      status: 'editing',
    })
  })
  it('preserves confirmed and attempted values and retries the latest intent', async () => {
    const session = new ScalarSession()
    const write = mock()
      .mockRejectedValueOnce(new Error('offline'))
      .mockImplementation(async value => value)
    session.bind('count', 2, { write })
    session.commit('count', 3)
    await settle()
    expect(session.snapshot().count).toMatchObject({
      confirmed: 2,
      candidate: 3,
      status: 'error',
      error: 'offline',
    })
    session.commit('count', 4)
    await settle()
    expect(session.snapshot().count.confirmed).toBe(4)
    expect(write.mock.calls.map(call => call[0])).toEqual([3, 4])
  })
  it('retries a failed display refresh without writing again', async () => {
    const session = new ScalarSession()
    const write = mock(async value => value)
    const refresh = mock()
      .mockRejectedValueOnce(new Error('display'))
      .mockResolvedValue(undefined)
    session.bind('type', false, { write, refresh })
    session.commit('type', true)
    await settle()
    expect(session.snapshot().type.status).toBe('refresh-error')
    expect(session.snapshot().type.confirmed).toBe(true)
    session.retry('type')
    await settle()
    expect(write).toHaveBeenCalledTimes(1)
    expect(refresh).toHaveBeenCalledTimes(2)
    expect(session.snapshot().type.status).toBe('saved')
  })
  it('drops unsent privileged writes and late results after capability downgrade', async () => {
    const session = new ScalarSession()
    const response = deferred<unknown>()
    const write = mock(() => response.promise)
    const refresh = mock()
    session.bind('a', 1, { write, refresh })
    session.bind('b', false, { write: mock(async value => value) })
    session.commit('a', 2)
    session.commit('b', true)
    session.invalidate()
    response.resolve(2)
    await settle()
    expect(session.snapshot()).toEqual({})
    expect(refresh).not.toHaveBeenCalled()
    session.retry('a')
    expect(write).toHaveBeenCalledTimes(1)
  })
  it('keeps writes and failures alive without visible subscribers', async () => {
    const session = new ScalarSession()
    const response = deferred<unknown>()
    session.bind('a', 1, { write: () => response.promise })
    const failure = mock()
    session.onFailure = failure
    const unsubscribe = session.subscribe(mock())
    session.commit('a', 2)
    unsubscribe()
    response.reject(new Error('offline after closing'))
    await settle()
    expect(session.snapshot().a.status).toBe('error')
    expect(failure).toHaveBeenCalledWith('a', 'offline after closing')
  })
  it('keeps project identities independent and null reset values retryable', async () => {
    const session = new ScalarSession()
    session.bind('accent:AAA', '#123456', {
      write: mock()
        .mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValue(null),
    })
    session.bind('accent:BBB', '#654321', { write: async value => value })
    session.commit('accent:AAA', null)
    await settle()
    session.retry('accent:AAA')
    await settle()
    expect(session.snapshot()['accent:AAA'].confirmed).toBeNull()
    expect(session.snapshot()['accent:BBB'].confirmed).toBe('#654321')
  })
})

describe('Settings confirmed read reconciliation', () => {
  it('refreshes only fields that stayed clean throughout the read', () => {
    const session = new ScalarSession()
    session.bind('count', 4, { write: async value => value })
    const clean = session.captureRead()
    session.reconcile('count', 9, clean)
    expect(session.snapshot().count.confirmed).toBe(9)
    const beforeTyping = session.captureRead()
    session.edit('count', '11')
    session.reconcile('count', 6, beforeTyping)
    expect(session.snapshot().count).toMatchObject({
      confirmed: 9,
      draft: '11',
    })
  })
  it('does not replace pending intent even if the read began after admission', async () => {
    const session = new ScalarSession()
    const response = deferred<unknown>()
    session.bind('count', 4, { write: () => response.promise })
    session.commit('count', 7)
    const read = session.captureRead()
    response.resolve(7)
    await settle()
    session.reconcile('count', 4, read)
    expect(session.snapshot().count.confirmed).toBe(7)
  })
})
