import type { ReaderPinnedDocument } from '@mdt/domain-contracts'
import { READER_PINNED_DOCUMENTS_DEFAULTS, ReaderPinnedDocumentsSchema } from '@mdt/domain-contracts'
import { useSyncExternalStore } from 'react'
import { authFetch } from '../auth/authFetch'

const listeners = new Set<() => void>()
let entries: ReaderPinnedDocument[] = READER_PINNED_DOCUMENTS_DEFAULTS.map(entry => ({ ...entry }))
let generation = 0
let accessGeneration = 0
let pending: Promise<void> | null = null
let loadStarted = false

export const READER_PINS_SELECTOR = 'ui.reader.pinnedDocuments'

export function getReaderPinnedDocuments(): readonly ReaderPinnedDocument[] {
  return entries
}

export function subscribeReaderPinnedDocuments(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getReaderPinsAccessGeneration(): number {
  return accessGeneration
}

export function setReaderPinnedDocuments(value: unknown, expectedAccessGeneration?: number): boolean {
  if (expectedAccessGeneration !== undefined && expectedAccessGeneration !== accessGeneration)
    return false
  const parsed = ReaderPinnedDocumentsSchema.safeParse(value)
  if (!parsed.success)
    return false
  generation++
  entries = parsed.data
  listeners.forEach(listener => listener())
  return true
}

/** Downgrade must invalidate an in-flight privileged read as well as its value. */
export function resetReaderPinnedDocuments(): void {
  accessGeneration++
  loadStarted = false
  pending = null
  setReaderPinnedDocuments(READER_PINNED_DOCUMENTS_DEFAULTS)
}

/** Called only from owner-capable entry points; failures retain the last good value. */
export function loadReaderPinnedDocuments(): Promise<void> {
  if (loadStarted)
    return pending ?? Promise.resolve()
  loadStarted = true
  const requestGeneration = generation
  pending = (async () => {
    try {
      const response = await authFetch('/api/config/selector')
      if (!response.ok)
        return
      const data = await response.json() as { readerOptions?: { pinnedDocuments?: unknown } }
      if (requestGeneration === generation && data.readerOptions) {
        setReaderPinnedDocuments(data.readerOptions.pinnedDocuments)
      }
    }
    catch {
      // A normal reload or successful Settings save can replace this value.
    }
  })()
  return pending
}

export function useReaderPinnedDocuments(): readonly ReaderPinnedDocument[] {
  return useSyncExternalStore(subscribeReaderPinnedDocuments, getReaderPinnedDocuments)
}
