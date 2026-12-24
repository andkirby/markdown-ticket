import type { SelectorState } from '../ProjectSelector/types'
import { afterEach, describe, expect, it, mock } from 'bun:test'
import { SELECTOR_STATE_SYNC_EVENT } from '../ProjectSelector/selectorEvents'
import { ScalarSession } from './scalarSession'
import { bindProjectAccent } from './settingsPersistence'

const originalFetch = globalThis.fetch

async function settle() {
  for (let i = 0; i < 10; i++) await Promise.resolve()
}

afterEach(() => {
  globalThis.fetch = originalFetch
})

describe('project accent persistence', () => {
  it('hands selector consumers the saved selector state', async () => {
    const saved: Record<string, SelectorState> = {
      MDT: { favorite: true, lastUsedAt: null, count: 2, accent: '#2563eb' },
    }
    globalThis.fetch = mock(async () => Response.json({ selectorState: saved })) as unknown as typeof fetch
    const received: unknown[] = []
    const listener = (event: Event) => received.push((event as CustomEvent).detail)
    window.addEventListener(SELECTOR_STATE_SYNC_EVENT, listener)
    try {
      const session = new ScalarSession()
      const key = bindProjectAccent(session, 'MDT', null, () => {})
      session.commit(key, '#2563eb')
      await settle()
      expect(session.snapshot()[key].status).toBe('saved')
      expect(received).toEqual([saved])
    }
    finally {
      window.removeEventListener(SELECTOR_STATE_SYNC_EVENT, listener)
    }
  })
})
