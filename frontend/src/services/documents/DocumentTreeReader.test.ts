import { describe, expect, test } from 'bun:test'
import { DocumentTreeReader } from './DocumentTreeReader'

const tree = (name = 'guide.md') => [{ type: 'file' as const, name, path: `docs/${name}`, title: 'Guide' }]
function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: Error) => void
  const promise = new Promise<T>((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, resolve, reject }
}

describe('retained_document_tree / TEST-retained-document-tree', () => {
  test('shares acquisition, reuses warm trees, and revalidates expired access', async () => {
    let calls = 0
    let now = 100
    const pending = deferred<ReturnType<typeof tree>>()
    const reader = new DocumentTreeReader(async () => {
      calls++
      return pending.promise
    }, { now: () => now })
    const first = reader.read('A')
    const second = reader.read('A')
    expect(calls).toBe(1)
    pending.resolve(tree())
    expect(await first).toEqual(await second)
    await reader.read('A')
    expect(calls).toBe(1)
    now += 60_001
    await reader.read('A')
    expect(calls).toBe(2)
  })

  test('invalidation in flight discards old tree and coalesces a trailing acquisition', async () => {
    const pending = deferred<ReturnType<typeof tree>>()
    let calls = 0
    const reader = new DocumentTreeReader(async () => ++calls === 1 ? pending.promise : tree('new.md'))
    const load = reader.read('A')
    reader.invalidate('A', false)
    reader.invalidate('A', false)
    pending.resolve(tree('old.md'))
    expect(await load).toEqual(tree('new.md'))
    expect(calls).toBe(2)
    expect(reader.snapshot('A').files).toEqual(tree('new.md'))
  })

  test('failure hides retained rows and retry recovers; project entries remain isolated', async () => {
    let fails = false
    const reader = new DocumentTreeReader(async (id) => {
      if (fails)
        throw new Error('offline')
      return tree(`${id}.md`)
    })
    await reader.read('A')
    await reader.read('B')
    fails = true
    await reader.read('A', true)
    expect(reader.snapshot('A').status).toBe('error')
    expect(reader.snapshot('A').files).toEqual([])
    expect(reader.snapshot('B').files).toEqual(tree('B.md'))
    fails = false
    await reader.read('A', true)
    expect(reader.snapshot('A').status).toBe('ready')
  })

  test('bounds inactive entries, preserves active consumers and releases oversized trees', async () => {
    let calls = 0
    const reader = new DocumentTreeReader(async (id) => {
      calls++
      return tree(`${id}.md`)
    }, { maxEntries: 2, maxBytes: 10_000 })
    const release = reader.subscribe('A', () => {})
    await reader.read('A')
    for (const id of ['B', 'C', 'D']) await reader.read(id)
    await reader.read('A')
    expect(calls).toBe(4)
    await reader.read('B')
    expect(calls).toBe(5)
    release()
    const large = new DocumentTreeReader(async () => {
      calls++
      return tree('x'.repeat(100))
    }, { maxBytes: 10 })
    const off = large.subscribe('X', () => {})
    await large.read('X')
    expect(large.snapshot('X').files).toHaveLength(1)
    off()
    const before = calls
    await large.read('X')
    expect(calls).toBe(before + 1)
  })

  test('disposal aborts shared work and ignores a late response', async () => {
    const pending = deferred<ReturnType<typeof tree>>()
    let signal: AbortSignal | undefined
    const reader = new DocumentTreeReader(async (_id, nextSignal) => {
      signal = nextSignal
      return pending.promise
    })
    const load = reader.read('A')
    reader.dispose()
    expect(signal?.aborted).toBe(true)
    pending.resolve(tree('private.md'))
    expect(await load).toEqual([])
    expect(reader.snapshot('A').files).toEqual([])
  })
  test('bounds abandoned in-flight entries and never republishes an evicted response', async () => {
    const a = deferred<ReturnType<typeof tree>>()
    const b = deferred<ReturnType<typeof tree>>()
    const signals = new Map<string, AbortSignal>()
    const reader = new DocumentTreeReader(async (id, signal) => {
      signals.set(id, signal)
      return id === 'A' ? a.promise : b.promise
    }, { maxEntries: 1 })
    const first = reader.read('A')
    const second = reader.read('B')
    expect(signals.get('A')?.aborted).toBe(true)
    a.resolve(tree('old.md'))
    b.resolve(tree('new.md'))
    expect(await first).toEqual([])
    expect(await second).toEqual(tree('new.md'))
    expect(reader.snapshot('A').files).toEqual([])
  })

  test('keeps stable IDs distinct from colliding codes during cold and warm acquisition', async () => {
    const references: string[] = []
    const reader = new DocumentTreeReader(async (id) => {
      references.push(id)
      return tree(id === 'markdown-ticket' ? 'current.md' : 'other.md')
    })
    reader.setProjects([{ id: 'MDT', code: 'OTHER' }, { id: 'markdown-ticket', code: 'MDT' }])
    expect(reader.projectIdForCode('MDT')).toBe('markdown-ticket')
    expect(reader.projectIdForCode('OTHER')).toBe('MDT')
    expect(await reader.read('markdown-ticket')).toEqual(tree('current.md'))
    expect(await reader.read('MDT')).toEqual(tree('other.md'))
    await reader.read('markdown-ticket')
    expect(references).toEqual(['markdown-ticket', 'MDT'])
    reader.invalidate('MDT', false)
    expect(reader.snapshot('markdown-ticket').status).toBe('ready')
    expect(reader.snapshot('MDT').status).toBe('idle')
  })

  test('does not relabel a previously loaded code-like project ID when the registry arrives', async () => {
    const references: string[] = []
    const reader = new DocumentTreeReader(async (id) => {
      references.push(id)
      return tree(`${id}.md`)
    })
    await reader.read('MDT')
    reader.setProjects([{ id: 'MDT', code: 'OTHER' }, { id: 'markdown-ticket', code: 'MDT' }])
    await reader.read('markdown-ticket')
    expect(reader.snapshot('MDT').files).toEqual(tree('MDT.md'))
    expect(reader.snapshot('markdown-ticket').files).toEqual(tree('markdown-ticket.md'))
    expect(references).toEqual(['MDT', 'markdown-ticket'])
  })

  test('registry changes cannot redirect an in-flight tree to another project', async () => {
    const pending = deferred<ReturnType<typeof tree>>()
    const reader = new DocumentTreeReader(async id => id === 'MDT' ? pending.promise : tree('current.md'))
    const other = reader.read('MDT')
    reader.setProjects([{ id: 'MDT', code: 'OTHER' }, { id: 'markdown-ticket', code: 'MDT' }])
    expect(await reader.read('markdown-ticket')).toEqual(tree('current.md'))
    pending.resolve(tree('other.md'))
    expect(await other).toEqual(tree('other.md'))
    expect(reader.snapshot('markdown-ticket').files).toEqual(tree('current.md'))
  })

  test('removed projects retire cached rows and reject a late response', async () => {
    const pending = deferred<ReturnType<typeof tree>>()
    const reader = new DocumentTreeReader(async () => pending.promise)
    reader.setProjects([{ id: 'private-project', code: 'PVT' }])
    const response = reader.read('private-project')
    reader.setProjects([])
    pending.resolve(tree('private.md'))
    expect(await response).toEqual([])
    expect(reader.snapshot('private-project').files).toEqual([])
    expect(reader.projectIdForCode('PVT')).toBeUndefined()
  })
})
