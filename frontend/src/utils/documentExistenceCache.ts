/**
 * MDT-237: Document existence cache.
 *
 * Per-project existence/timestamp projection of the shared discovery reader.
 * Enables SmartLink to visibly flag converted inline-code .md references
 * that target non-existent documents (BR-2.1) with at most one fetch per
 * project acquisition (C5) — never one request per rendered span.
 *
 * Contract: docs/CRs/MDT-237/architecture.md (D5).
 */

import type { DocumentTreeReader } from '../services/documents/DocumentTreeReader'

export interface DocumentFileTimestamps {
  dateCreated?: Date | string | null
  lastModified?: Date | string | null
}

interface DocumentTreeNode extends DocumentFileTimestamps {
  name?: string
  path?: string
  type?: 'file' | 'folder'
  children?: DocumentTreeNode[]
}

export interface DocumentIndex {
  timestampsFor: (filePath: string) => DocumentFileTimestamps | undefined
  has: (filePath: string) => boolean
  /** True when the index contains any path under the given directory prefix. */
  coversPrefix: (dirPrefix: string) => boolean
  /**
   * MDT-237 follow-up: all indexed file paths sharing a basename.
   * Powers unique-name disambiguation (e.g. bare `THEME.md` -> src/THEME.md)
   * with zero extra network cost — the map is built once per index load.
   */
  findByBasename: (basename: string) => string[]
}

function makeIndex(filePaths: Set<string>, allPaths: Set<string>, timestamps = new Map<string, DocumentFileTimestamps>()): DocumentIndex {
  const byBasename = new Map<string, string[]>()
  for (const p of filePaths) {
    const name = p.slice(p.lastIndexOf('/') + 1)
    const entries = byBasename.get(name)
    if (entries) {
      entries.push(p)
    }
    else {
      byBasename.set(name, [p])
    }
  }
  return {
    has: path => filePaths.has(path),
    timestampsFor: path => timestamps.get(path),
    coversPrefix: (prefix) => {
      for (const p of allPaths) {
        if (p.startsWith(prefix)) {
          return true
        }
      }
      return false
    },
    findByBasename: name => byBasename.get(name) ?? [],
  }
}

interface ProjectEntry {
  index: DocumentIndex | null
  subscribers: Set<() => void>
  unsubscribe?: () => void
}
const projects = new Map<string, ProjectEntry>()
let reader: DocumentTreeReader | null = null
const indexes = new WeakMap<object, DocumentIndex>()
function makeEntry(): ProjectEntry {
  return { index: null, subscribers: new Set() }
}

function rebindIndex(code: string, entry: ProjectEntry): void {
  entry.unsubscribe?.()
  entry.index = null
  const id = reader?.projectIdForCode(code)
  entry.unsubscribe = id ? reader?.subscribe(id, () => notify(entry)) : undefined
  notify(entry)
  if (id && entry.subscribers.size)
    void reader?.read(id)
}

/** Legacy callers supply project codes; only the reader's visible-project registry resolves IDs. */
export function bindDocumentTreeReader(next: DocumentTreeReader | null): () => void {
  reader = next
  const refresh = () => projects.forEach((entry, code) => rebindIndex(code, entry))
  refresh()
  const unsubscribeProjects = next?.subscribeProjects(refresh)
  return () => {
    unsubscribeProjects?.()
    if (reader !== next)
      return
    reader = null
    refresh()
  }
}

function flattenPaths(nodes: DocumentTreeNode[], files: Set<string>, all: Set<string>, timestamps: Map<string, DocumentFileTimestamps>): void {
  for (const node of nodes) {
    if (node.path) {
      all.add(node.path)
      if (node.type === 'file') {
        files.add(node.path)
        timestamps.set(node.path, { dateCreated: node.dateCreated, lastModified: node.lastModified })
      }
    }
    if (node.children) {
      flattenPaths(node.children, files, all, timestamps)
    }
  }
}

function notify(entry: ProjectEntry): void {
  for (const cb of entry.subscribers) {
    cb()
  }
}

/**
 * Loads the document index for a project (deduplicated: concurrent callers
 * share one in-flight request). Safe to call from render-affecting code —
 * it only starts the fetch; results arrive via subscription.
 */
export function ensureDocumentIndex(projectCode: string): void {
  const id = reader?.projectIdForCode(projectCode)
  if (id)
    void reader?.read(id)
}

/** Null means unknown, unavailable or failed, never proof that a path is missing. */
export function getCachedDocumentIndex(projectId: string): DocumentIndex | null {
  const seeded = projects.get(projectId)?.index
  if (seeded)
    return seeded
  const id = reader?.projectIdForCode(projectId)
  const snapshot = id ? reader?.snapshot(id) : undefined
  if (!snapshot || snapshot.status !== 'ready')
    return null
  const cached = indexes.get(snapshot)
  if (cached)
    return cached
  const files = new Set<string>()
  const all = new Set<string>()
  const timestamps = new Map<string, DocumentFileTimestamps>()
  flattenPaths(snapshot.files, files, all, timestamps)
  const index = makeIndex(files, all, timestamps)
  indexes.set(snapshot, index)
  return index
}

export function subscribeDocumentIndex(projectId: string, cb: () => void): () => void {
  const entry = projects.get(projectId) ?? makeEntry()
  projects.set(projectId, entry)
  entry.subscribers.add(cb)
  const id = reader?.projectIdForCode(projectId)
  entry.unsubscribe ??= id ? reader?.subscribe(id, () => notify(entry)) : undefined
  return () => {
    entry.subscribers.delete(cb)
    if (!entry.subscribers.size) {
      entry.unsubscribe?.()
      projects.delete(projectId)
    }
  }
}

// ── Test-only helpers ────────────────────────────────────────────────────

/** Test hook: seed an index without network. */
export function __testSeed(projectId: string, paths: string[], timestamps: Record<string, DocumentFileTimestamps> = {}): void {
  const files = new Set(paths)
  const all = new Set(paths)
  const entry = projects.get(projectId) ?? makeEntry()
  projects.set(projectId, entry)
  entry.index = makeIndex(files, all, new Map(Object.entries(timestamps)))
  notify(entry)
}

/** Test hook: clear all cached state. */
export function __testReset(): void {
  projects.forEach(entry => entry.unsubscribe?.())
  projects.clear()
}
