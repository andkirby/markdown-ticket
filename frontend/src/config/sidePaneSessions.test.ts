import type { ProjectReferenceSnapshot } from './sidePaneSessions'
import { afterEach, describe, expect, it } from 'bun:test'
import {
  clearProjectReferenceSession,
  loadProjectReferenceSession,
  MAX_REFERENCE_HISTORY_ENTRIES,
  saveProjectReferenceSession,
} from './sidePaneSessions'

const KEY = 'mdt-settings-side-pane-reference-sessions-v2'
const LEGACY_KEY = 'mdt-settings-ticket-side-pane-sessions'

afterEach(() => {
  localStorage.clear()
})

function snapshot(hist: string[], hi = hist.length - 1, updatedAt = 1): ProjectReferenceSnapshot {
  return {
    hist,
    hi,
    scrolls: Object.fromEntries(hist.map(p => [p, 120])),
    titles: Object.fromEntries(hist.map(p => [p, `Title of ${p}`])),
    updatedAt,
  }
}

describe('sidePaneSessions (project-keyed reference sessions, UAT r12)', () => {
  it('starts empty on first r12 use', () => {
    expect(loadProjectReferenceSession('MDT')).toBeNull()
  })

  it('round-trips a session scoped by project; equal paths in two projects stay isolated', () => {
    saveProjectReferenceSession('MDT', snapshot(['docs/architecture.md', 'docs/review.md']))
    // Same relative filename under another project is a different session
    saveProjectReferenceSession('OTHER', snapshot(['docs/architecture.md']))
    expect(loadProjectReferenceSession('MDT')?.hist).toEqual(['docs/architecture.md', 'docs/review.md'])
    expect(loadProjectReferenceSession('OTHER')?.hist).toEqual(['docs/architecture.md'])
    expect(loadProjectReferenceSession('OTHER')?.titles['docs/architecture.md']).toBe('Title of docs/architecture.md')
  })

  it('ignores legacy project+ticket snapshots entirely (DROP policy, no migration)', () => {
    localStorage.setItem(LEGACY_KEY, JSON.stringify([{
      projectId: 'MDT',
      ticketKey: 'MDT-248',
      hist: ['docs/legacy-leak.md'],
      hi: 0,
      scrolls: {},
      titles: { 'docs/legacy-leak.md': 'Leak' },
      updatedAt: 1,
    }]))
    expect(loadProjectReferenceSession('MDT')).toBeNull()
    // and saving r12 state never adopts legacy paths
    saveProjectReferenceSession('MDT', snapshot(['docs/fresh.md']))
    const legacy = JSON.parse(localStorage.getItem(LEGACY_KEY) ?? '[]') as unknown[]
    expect(legacy).toHaveLength(1) // untouched, never read back
    expect(loadProjectReferenceSession('MDT')?.hist).toEqual(['docs/fresh.md'])
  })

  it('caps each project at 50 entries, evicting the oldest first', () => {
    const hist = Array.from({ length: MAX_REFERENCE_HISTORY_ENTRIES + 1 }, (_, i) => `docs/d-${String(i).padStart(2, '0')}.md`)
    saveProjectReferenceSession('A', snapshot(hist))
    const stored = loadProjectReferenceSession('A')
    expect(stored?.hist).toHaveLength(MAX_REFERENCE_HISTORY_ENTRIES)
    expect(stored?.hist[0]).toBe('docs/d-01.md') // d-00 evicted
    expect(stored?.hist.at(-1)).toBe('docs/d-50.md')
    expect(stored?.hi).toBe(MAX_REFERENCE_HISTORY_ENTRIES - 1)
    // evicted metadata is pruned with the entry
    expect(stored?.scrolls['docs/d-00.md']).toBeUndefined()
    expect(stored?.titles['docs/d-00.md']).toBeUndefined()
    // another project is unaffected
    saveProjectReferenceSession('B', snapshot(['docs/b.md']))
    expect(loadProjectReferenceSession('B')?.hist).toEqual(['docs/b.md'])
  })

  it('clamps the index when eviction swallows a deep-back position', () => {
    const hist = Array.from({ length: 60 }, (_, i) => `docs/x-${i}.md`)
    saveProjectReferenceSession('A', snapshot(hist, 5)) // reading far back in a 60-stack
    const stored = loadProjectReferenceSession('A')
    expect(stored?.hist).toHaveLength(MAX_REFERENCE_HISTORY_ENTRIES) // x-0..x-9 evicted
    expect(stored?.hi).toBe(0) // x-5 was evicted; clamp to the oldest survivor
    expect(stored?.hist[0]).toBe('docs/x-10.md')
  })

  it('prunes scroll and title keys for entries dropped from the history', () => {
    saveProjectReferenceSession('MDT', {
      ...snapshot(['docs/a.md', 'docs/b.md']),
      scrolls: { 'docs/a.md': 10, 'docs/b.md': 20, 'docs/gone.md': 30 },
      titles: { 'docs/a.md': 'A', 'docs/b.md': 'B', 'docs/gone.md': 'Gone' },
    })
    const stored = loadProjectReferenceSession('MDT')
    expect(Object.keys(stored?.scrolls ?? {}).sort()).toEqual(['docs/a.md', 'docs/b.md'])
    expect(Object.keys(stored?.titles ?? {}).sort()).toEqual(['docs/a.md', 'docs/b.md'])
  })

  it('returns null for garbage stores and drops invalid project records around valid ones', () => {
    localStorage.setItem(KEY, 'not-json')
    expect(loadProjectReferenceSession('MDT')).toBeNull()

    saveProjectReferenceSession('MDT', snapshot(['docs/a.md']))
    // wrong version, junk record, and a valid record coexisting
    localStorage.setItem(KEY, JSON.stringify({
      version: 1,
      projects: { JUNK: { hist: 'nope' }, MDT: (JSON.parse(localStorage.getItem(KEY) ?? '{}') as { projects: { MDT: unknown } }).projects?.MDT },
    }))
    // version mismatch drops everything (versioned store contract)
    expect(loadProjectReferenceSession('MDT')).toBeNull()

    saveProjectReferenceSession('MDT', snapshot(['docs/a.md']))
    const raw = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { projects: Record<string, unknown> }
    localStorage.setItem(KEY, JSON.stringify({ version: 2, projects: { ...raw.projects, BROKEN: { junk: true } } }))
    expect(loadProjectReferenceSession('MDT')?.hist).toEqual(['docs/a.md'])
    expect(loadProjectReferenceSession('BROKEN')).toBeNull()
  })

  it('saving an empty history clears the project', () => {
    saveProjectReferenceSession('MDT', snapshot(['docs/a.md']))
    saveProjectReferenceSession('MDT', { hist: [], hi: -1, scrolls: {}, titles: {}, updatedAt: 2 })
    expect(loadProjectReferenceSession('MDT')).toBeNull()
  })

  it('clear forgets exactly one project', () => {
    saveProjectReferenceSession('MDT', snapshot(['docs/a.md']))
    saveProjectReferenceSession('OTHER', snapshot(['docs/b.md']))
    clearProjectReferenceSession('MDT')
    expect(loadProjectReferenceSession('MDT')).toBeNull()
    expect(loadProjectReferenceSession('OTHER')?.hist).toEqual(['docs/b.md'])
  })
})
