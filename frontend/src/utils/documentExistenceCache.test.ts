/**
 * MDT-237: Document existence cache
 *
 * RED until implementation. Contract per docs/CRs/MDT-237/architecture.md:
 * one deduped GET /api/documents per project, sync lookup, subscription.
 *
 * @tags MDT-237
 */
import { afterEach, describe, expect, it } from 'bun:test'

import { DocumentTreeReader } from '../services/documents/DocumentTreeReader'
import { __testReset, __testSeed, bindDocumentTreeReader, ensureDocumentIndex, getCachedDocumentIndex, subscribeDocumentIndex } from './documentExistenceCache'

describe('MDT-237: documentExistenceCache', () => {
  afterEach(() => {
    __testReset()
  })

  it('returns null while the index is not loaded', () => {
    expect(getCachedDocumentIndex('p1')).toBeNull()
  })

  it('reports membership after seeding (BR-2.1 signal)', () => {
    __testSeed('p1', ['docs/CRs/MDT-237/architecture.md', 'README.md'])
    const idx = getCachedDocumentIndex('p1')
    expect(idx).not.toBeNull()
    expect(idx!.has('docs/CRs/MDT-237/architecture.md')).toBe(true)
    expect(idx!.has('docs/missing.md')).toBe(false)
  })

  it('scopes indexes per project', () => {
    __testSeed('p1', ['a.md'])
    __testSeed('p2', ['b.md'])
    expect(getCachedDocumentIndex('p1')!.has('b.md')).toBe(false)
    expect(getCachedDocumentIndex('p2')!.has('b.md')).toBe(true)
  })

  it('keeps file timestamps keyed by exact path and owning project', () => {
    __testSeed('a', ['docs/guide.md'], { 'docs/guide.md': { lastModified: '2026-10-28T10:00:00Z' } })
    __testSeed('b', ['docs/guide.md'], { 'docs/guide.md': { lastModified: '2026-10-29T10:00:00Z' } })
    expect(getCachedDocumentIndex('a')!.timestampsFor('docs/guide.md')?.lastModified).toBe('2026-10-28T10:00:00Z')
    expect(getCachedDocumentIndex('b')!.timestampsFor('docs/guide.md')?.lastModified).toBe('2026-10-29T10:00:00Z')
    expect(getCachedDocumentIndex('a')!.timestampsFor('docs/unknown.md')).toBeUndefined()
  })

  it('notifies subscribers when the index changes', () => {
    let notified = 0
    const unsub = subscribeDocumentIndex('p1', () => {
      notified++
    })
    __testSeed('p1', ['a.md'])
    expect(notified).toBe(1)
    unsub()
    __testSeed('p1', ['a.md', 'b.md'])
    expect(notified).toBe(1)
  })

  // UAT 2026-09-12 (BR-2.8): coverage is the evidence standard for the
  // broken flag — absence is only knowable inside prefixes the index lists.
  describe('coversPrefix (BR-2.8)', () => {
    it('reports true for a directory with indexed files', () => {
      __testSeed('p1', ['research/brief.md', 'docs/guide.md'])
      expect(getCachedDocumentIndex('p1')!.coversPrefix('research/')).toBe(true)
      expect(getCachedDocumentIndex('p1')!.coversPrefix('docs/')).toBe(true)
    })

    it('reports false for prefixes the index never lists (tickets area, unconfigured dirs)', () => {
      __testSeed('p1', ['research/brief.md'])
      expect(getCachedDocumentIndex('p1')!.coversPrefix('.tickets/')).toBe(false)
      expect(getCachedDocumentIndex('p1')!.coversPrefix('docs/CRs/')).toBe(false)
      expect(getCachedDocumentIndex('p1')!.coversPrefix('unconfigured/')).toBe(false)
    })

    it('reports false for an empty index (nothing is knowable)', () => {
      __testSeed('p1', [])
      expect(getCachedDocumentIndex('p1')!.coversPrefix('')).toBe(false)
    })
  })
})

describe('MDT-179 code-based index identity', () => {
  it('resolves codes explicitly without mixing a colliding stable ID', async () => {
    const references: string[] = []
    const reader = new DocumentTreeReader(async (id) => {
      references.push(id)
      return [{ type: 'file', name: `${id}.md`, path: `docs/${id}.md` }]
    })
    reader.setProjects([{ id: 'MDT', code: 'OTHER' }, { id: 'markdown-ticket', code: 'MDT' }])
    const unbind = bindDocumentTreeReader(reader)
    ensureDocumentIndex('MDT')
    await reader.read('markdown-ticket')
    expect(references).toEqual(['markdown-ticket'])
    expect(getCachedDocumentIndex('MDT')?.has('docs/markdown-ticket.md')).toBe(true)
    expect(getCachedDocumentIndex('OTHER')).toBeNull()
    await reader.read('MDT')
    expect(getCachedDocumentIndex('OTHER')?.has('docs/MDT.md')).toBe(true)
    expect(getCachedDocumentIndex('MDT')?.has('docs/MDT.md')).toBe(false)
    unbind()
    reader.dispose()
    __testReset()
  })

  it('waits for known codes and rebinds subscribers when the visible registry arrives', async () => {
    const references: string[] = []
    const reader = new DocumentTreeReader(async (id) => {
      references.push(id)
      return [{ type: 'file', name: 'guide.md', path: 'docs/guide.md' }]
    })
    const unbind = bindDocumentTreeReader(reader)
    ensureDocumentIndex('MDT')
    const release = subscribeDocumentIndex('MDT', () => {})
    expect(references).toEqual([])
    reader.setProjects([{ id: 'markdown-ticket', code: 'MDT' }])
    await reader.read('markdown-ticket')
    expect(references).toEqual(['markdown-ticket'])
    expect(getCachedDocumentIndex('MDT')?.has('docs/guide.md')).toBe(true)
    release()
    unbind()
    reader.dispose()
    __testReset()
  })
})
