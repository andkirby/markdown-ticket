import type { DocumentFile } from '../../types/document'

export interface DocumentTreeSnapshot {
  status: 'idle' | 'loading' | 'ready' | 'unavailable' | 'error'
  files: DocumentFile[]
  error: string | null
}

type Loader = (projectId: string, signal: AbortSignal) => Promise<DocumentFile[] | null>
interface Entry {
  snapshot: DocumentTreeSnapshot
  listeners: Set<() => void>
  revision: number
  verifiedAt: number | null
  bytes: number
  request?: Promise<DocumentFile[]>
  controller?: AbortController
}
interface Options {
  now?: () => number
  maxEntries?: number
  maxBytes?: number
}
const EMPTY: DocumentTreeSnapshot = { status: 'idle', files: [], error: null }

/** One lifecycle owner; consumers never cancel another consumer's shared request. */
export class DocumentTreeReader {
  private readonly entries = new Map<string, Entry>()
  private projectIdsByCode = new Map<string, string>()
  private readonly projectListeners = new Set<() => void>()
  private readonly now: () => number
  private readonly maxEntries: number
  private readonly maxBytes: number
  private disposed = false

  constructor(private readonly load: Loader, options: Options = {}) {
    this.now = options.now ?? (() => performance.now())
    this.maxEntries = Math.max(0, options.maxEntries ?? 5)
    this.maxBytes = Math.max(0, options.maxBytes ?? 2 * 1024 * 1024)
  }

  /** Codes are resolved only for the legacy code-based index. Cache/acquisition keys stay IDs. */
  setProjects(projects: ReadonlyArray<{ id: string, code: string }>): void {
    if (this.disposed)
      return
    const next = new Map(projects.map(project => [project.code, project.id]))
    if (next.size === this.projectIdsByCode.size && [...next].every(([code, id]) => this.projectIdsByCode.get(code) === id))
      return
    this.projectIdsByCode = next
    const visibleIds = new Set(next.values())
    for (const [id, entry] of this.entries) {
      if (visibleIds.has(id))
        continue
      this.entries.delete(id)
      entry.controller?.abort()
      entry.listeners.forEach(listener => listener())
    }
    this.projectListeners.forEach(listener => listener())
  }

  projectIdForCode(code: string): string | undefined {
    return this.projectIdsByCode.get(code)
  }

  subscribeProjects(listener: () => void): () => void {
    this.projectListeners.add(listener)
    return () => {
      this.projectListeners.delete(listener)
    }
  }

  private entry(id: string): Entry {
    let entry = this.entries.get(id)
    if (!entry) {
      entry = { snapshot: EMPTY, listeners: new Set(), revision: 0, verifiedAt: null, bytes: 0 }
      this.entries.set(id, entry)
    }
    return entry
  }

  snapshot = (id: string): DocumentTreeSnapshot => this.entries.get(id)?.snapshot ?? EMPTY

  subscribe(id: string, listener: () => void): () => void {
    const entry = this.entry(id)
    entry.listeners.add(listener)
    return () => {
      entry.listeners.delete(listener)
      this.prune()
    }
  }

  private publish(entry: Entry, snapshot: DocumentTreeSnapshot): void {
    entry.snapshot = snapshot
    entry.listeners.forEach(listener => listener())
  }

  isFresh(id: string): boolean {
    const verifiedAt = this.entries.get(id)?.verifiedAt
    return typeof verifiedAt === 'number' && this.now() - verifiedAt < 60_000
  }

  read(id: string, force = false): Promise<DocumentFile[]> {
    if (this.disposed)
      return Promise.resolve([])
    const entry = this.entry(id)
    this.entries.delete(id)
    this.entries.set(id, entry)
    if (entry.request)
      return entry.request
    if (!force && this.isFresh(id))
      return Promise.resolve(entry.snapshot.files)
    this.publish(entry, { status: 'loading', files: entry.snapshot.files, error: null })
    entry.controller = new AbortController()
    entry.request = this.acquire(id, entry).finally(() => {
      entry.request = undefined
      entry.controller = undefined
      this.prune()
    })
    this.prune()
    return entry.request
  }

  private async acquire(id: string, entry: Entry): Promise<DocumentFile[]> {
    while (!this.disposed) {
      const revision = entry.revision
      try {
        const files = await this.load(id, entry.controller!.signal)
        if (!this.isCurrent(id, entry))
          return []
        if (revision !== entry.revision)
          continue
        entry.verifiedAt = this.now()
        entry.bytes = new TextEncoder().encode(JSON.stringify(files)).byteLength
        this.publish(entry, { status: files === null ? 'unavailable' : 'ready', files: files ?? [], error: null })
        return files ?? []
      }
      catch (error) {
        if (!this.isCurrent(id, entry))
          return []
        if (revision !== entry.revision)
          continue
        entry.verifiedAt = null
        entry.bytes = 0
        this.publish(entry, { status: 'error', files: [], error: error instanceof Error ? error.message : 'Failed to load documents' })
        return []
      }
    }
    return []
  }

  invalidate(id?: string, refresh = true, retainFiles = false): void {
    for (const [key, entry] of [...this.entries]) {
      if (id && id !== key)
        continue
      entry.revision++
      entry.verifiedAt = null
      this.publish(entry, retainFiles ? { status: 'idle', files: entry.snapshot.files, error: null } : EMPTY)
      if (refresh && entry.listeners.size)
        void this.read(key)
    }
  }

  update(id: string, update: DocumentFile[] | ((files: DocumentFile[]) => DocumentFile[])): void {
    const entry = this.entries.get(id)
    if (!entry)
      return
    const files = typeof update === 'function' ? update(entry.snapshot.files) : update
    entry.revision++
    entry.bytes = new TextEncoder().encode(JSON.stringify(files)).byteLength
    this.publish(entry, { ...entry.snapshot, files })
    this.prune()
  }

  private isCurrent(id: string, entry: Entry): boolean {
    return !this.disposed && this.entries.get(id) === entry
  }

  private prune(): void {
    const inactive = [...this.entries].filter(([, entry]) => !entry.listeners.size)
    let bytes = inactive.reduce((sum, [, entry]) => sum + entry.bytes, 0)
    while (inactive.length > this.maxEntries || bytes > this.maxBytes) {
      const [id, entry] = inactive.shift()!
      bytes -= entry.bytes
      entry.controller?.abort()
      this.entries.delete(id)
    }
  }

  dispose(): void {
    this.disposed = true
    for (const entry of this.entries.values()) entry.controller?.abort()
    this.entries.clear()
    this.projectIdsByCode.clear()
    this.projectListeners.clear()
  }
}
