/* eslint-disable ts/no-unsafe-type-assertion -- MDT-258 baseline: pre-existing casts, strip as they are rewritten */
import type { DocumentChangeEventPayload, FileChangeEventPayload, ProjectPath, ResyncEventPayload, WorktreeWatcherEntry } from './PathWatcherService.js'
import type { FileChangeEvent, ResponseLike, SSEEvent, TicketData } from './SSEBroadcaster.js'
import type { WatchBackend, WatchBackendStats, WatchHandle } from './watchBackend.js'
import type { ProjectRegistration } from './WatcherLifecycleManager.js'
import { EventEmitter } from 'node:events'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { PersistedTicketFrontmatterSchema } from '@mdt/domain-contracts'
import matter from 'gray-matter'
import { PathWatcherService } from './PathWatcherService.js'
import { SSEBroadcaster } from './SSEBroadcaster.js'
import { WatcherLifecycleManager } from './WatcherLifecycleManager.js'

/** Longer than the 100 ms of single events: a project's watched paths finish their rescans at different times. */
const RESYNC_DEBOUNCE_MS = 300

interface FileInvoker {
  invalidateFile: (filePath: string) => void
}

interface DocumentChangeEvent {
  type: 'document-change'
  data: {
    eventType: 'add' | 'change' | 'unlink'
    filePath: string
    projectId: string
    timestamp: number
  }
}

/**
 * FileWatcherService facade that composes PathWatcherService and SSEBroadcaster.
 * Coordinates path watching, subscriptions and SSE broadcasting for the local runtime.
 *
 * Architecture:
 * - PathWatcherService: Handles file system watching and raw event emission
 * - SSEBroadcaster: Manages SSE client connections and event broadcasting
 * - This facade: Coordinates between the two and provides the public API
 *
 * Events forwarded from PathWatcherService:
 * - 'ready', 'error', 'file-change', 'project-created', 'project-updated', 'project-deleted',
 *   'worktree-ready', 'worktree-error', 'registry-change', 'resync'
 *
 * Events forwarded from SSEBroadcaster:
 * - 'broadcast' (when an event is sent to clients)
 */
class FileWatcherService extends EventEmitter {
  private stopped = false
  private readonly pendingWork = new Set<Promise<unknown>>()
  private stopping?: Promise<void>
  private pathWatcher: PathWatcherService
  private sseBroadcaster: SSEBroadcaster
  private lifecycleManager: WatcherLifecycleManager
  private fileInvoker: FileInvoker | null = null

  /** Watcher inspection for runtime tests */
  get watchers(): Map<string, WatchHandle> {
    return (this.pathWatcher as any).watchers
  }

  /** Worktree watcher inspection for tests */
  get worktreeWatchers(): Map<string, WorktreeWatcherEntry> {
    return (this.pathWatcher as any).worktreeWatchers
  }

  /** Path fixture seam for watcher integration tests */
  get watchPaths(): Map<string, string> {
    return (this.pathWatcher as any).watchPaths
  }

  constructor(backend?: WatchBackend) {
    super()
    this.pathWatcher = new PathWatcherService(backend)
    this.sseBroadcaster = new SSEBroadcaster()
    this.lifecycleManager = new WatcherLifecycleManager(this.pathWatcher)
    this.setupEventForwarding()
  }

  /**
   * Forward events from PathWatcherService to facade listeners.
   * This maintains backward compatibility for code listening to FileWatcherService events.
   */
  private setupEventForwarding(): void {
    const eventsToForward = [
      'ready',
      'file-change',
      'project-created',
      'project-updated',
      'project-deleted',
      'document-change',
      'document-ready',
      'resync',
      'worktree-ready',
      'worktree-error',
      'registry-change',
    ]

    eventsToForward.forEach((event) => {
      this.pathWatcher.on(event, (data) => {
        this.emit(event, data)
      })
    })

    // 'error' is special: Node throws ERR_UNHANDLED_ERROR if an EventEmitter emits
    // 'error' with zero listeners. chokidar emits real errors (ELOOP on symlink loops,
    // EACCES on protected dirs, ENOSPC on inotify exhaustion) that we must never let
    // kill the server. Always log; only re-emit if a consumer actually cares.
    this.pathWatcher.on('error', (data) => {
      const err = data?.error
      const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : ''
      const msg = err instanceof Error ? `${code ? `${code}: ` : ''}${err.message}` : String(err)
      console.error(`[FileWatcher] ${data?.projectId ? `[${data.projectId}] ` : ''}watcher error:`, msg)
      if (this.listenerCount('error') > 0)
        this.emit('error', data)
    })

    // Forward SSE broadcast events
    this.sseBroadcaster.on('broadcast', (event: SSEEvent) => {
      this.emit('broadcast', event)
    })

    // Wire up file changes to SSE broadcasting with cache invalidation
    this.pathWatcher.on('file-change', (data) => {
      this.handleFileChangeForSSE(data)
    })

    this.pathWatcher.on('document-change', (data) => {
      this.handleDocumentChangeForSSE(data)
    })

    this.pathWatcher.on('resync', (data) => {
      this.handleResyncForSSE(data)
    })

    this.pathWatcher.on('registry-change', () => {
      this.sseBroadcaster.disconnectReadOnlyClients()
    })

    // Wire up registry events to SSE broadcasting
    this.pathWatcher.on('project-created', (data) => {
      this.sseBroadcaster.broadcast({ type: 'project-created', data })
    })

    this.pathWatcher.on('project-updated', (data) => {
      this.sseBroadcaster.broadcast({ type: 'project-updated', data })
    })

    this.pathWatcher.on('project-deleted', (data) => {
      this.sseBroadcaster.broadcast({ type: 'project-deleted', data })
    })
  }

  /**
   * Handle file change events and broadcast to SSE clients with ticket data.
   * Includes cache invalidation and ticket metadata parsing.
   * MDT-142: Now includes subdocument metadata and source attribution.
   */
  private handleFileChangeForSSE(data: FileChangeEventPayload): void {
    const { eventType, filename, projectId, timestamp, subdocument, source } = data
    let ticketData: TicketData | null = null

    // Invalidate cache for changed files
    if (this.fileInvoker && (eventType === 'change' || eventType === 'add' || eventType === 'unlink')) {
      const projectPath = this.pathWatcher.getProjectPath(projectId)
      const filePath = data.physicalFilePath ?? path.join(projectPath, filename)

      console.warn(`Invalidating cache for: ${filePath}`)
      this.fileInvoker.invalidateFile(filePath)
    }

    // For change events, try to parse the ticket data
    if (eventType === 'change' || eventType === 'add') {
      try {
        const projectPath = this.pathWatcher.getProjectPath(projectId)
        const filePath = data.physicalFilePath ?? path.join(projectPath, filename)

        if (fs.existsSync(filePath)) {
          const fileContent = fs.readFileSync(filePath, 'utf8')
          const frontmatter = PersistedTicketFrontmatterSchema.parse(matter(fileContent).data)

          // Extract key ticket fields
          ticketData = {
            code: frontmatter.code,
            title: frontmatter.title,
            status: frontmatter.status,
            type: frontmatter.type,
            priority: frontmatter.priority,
            lastModified: frontmatter.lastModified instanceof Date ? frontmatter.lastModified.toISOString() : frontmatter.lastModified || new Date().toISOString(),
          }
        }
      }
      catch (error: unknown) {
        const message = error instanceof Error ? error.message : String(error)
        console.warn('Failed to parse ticket data for SSE:', message)
      }
    }

    // Debounce rapid file changes
    const debounceKey = `${eventType}:${filename}:${projectId}`
    this.sseBroadcaster.debouncedBroadcast(debounceKey, () => {
      const event: FileChangeEvent = {
        type: 'file-change',
        data: {
          eventType,
          filename,
          projectId,
          timestamp,
          ticketData: ticketData || undefined,
          // MDT-142: Include subdocument metadata for targeted UI updates
          subdocument,
          source,
        },
      }

      console.warn(`Broadcasting file-change: ${eventType} - ${filename} in project ${projectId}${subdocument ? ` (subdocument: ${subdocument.code})` : ''}`)
      this.sseBroadcaster.broadcast(event)
    }, 100)
  }

  /**
   * MDT-226: Broadcast a projection-change event so connected browsers refetch
   * the unified ticket list. Triggered by the projection stream manager when a
   * cloud projection delta is applied to the local read model. Reuses the
   * `file-change` SSE channel so the existing browser refresh path applies
   * without a new event type.
   */
  broadcastProjectionChange(projectId: string): void {
    this.sseBroadcaster.debouncedBroadcast(
      `cloud-projection:${projectId}`,
      () => {
        const event: FileChangeEvent = {
          type: 'file-change',
          data: {
            eventType: 'change',
            filename: 'cloud-projection',
            projectId,
            timestamp: Date.now(),
          },
        }
        this.sseBroadcaster.broadcast(event)
      },
      100,
    )
  }

  /** Identity diagnostics themselves stay owner-only; ordinary clients only refetch. */
  broadcastTicketIdentityChange(projectId: string): void {
    this.sseBroadcaster.debouncedBroadcast(`ticket-identities:${projectId}`, () => {
      this.sseBroadcaster.broadcast({
        type: 'file-change',
        data: { eventType: 'change', filename: 'ticket-identities', projectId, timestamp: Date.now() },
      })
    }, 100)
  }

  private handleDocumentChangeForSSE(data: DocumentChangeEventPayload): void {
    const { eventType, filePath, absoluteFilePath, projectId, timestamp } = data

    if (this.fileInvoker && (eventType === 'change' || eventType === 'add' || eventType === 'unlink')) {
      console.warn(`Invalidating document cache for: ${absoluteFilePath}`)
      this.fileInvoker.invalidateFile(absoluteFilePath)
    }

    const debounceKey = `document:${eventType}:${filePath}:${projectId}`
    this.sseBroadcaster.debouncedBroadcast(debounceKey, () => {
      const event: DocumentChangeEvent = {
        type: 'document-change',
        data: {
          eventType,
          filePath,
          projectId,
          timestamp,
        },
      }

      console.warn(`Broadcasting document-change: ${eventType} - ${filePath} in project ${projectId}`)
      this.sseBroadcaster.broadcast(event)
    }, 100)
  }

  /**
   * MDT-301: the watcher found these differences by comparing a project's
   * files again after the system dropped events. Server caches are cleared per
   * file; browsers get one message per project and refetch, as they do after
   * a reconnect. Rescans of several watched paths of one project that finish
   * close together become one message.
   */
  private handleResyncForSSE(data: ResyncEventPayload): void {
    const { projectId, files, timestamp } = data
    if (this.fileInvoker)
      files.forEach(file => this.fileInvoker?.invalidateFile(file))

    this.sseBroadcaster.debouncedBroadcast(`resync:${projectId}`, () => {
      console.warn(`Broadcasting resync for project ${projectId}`)
      this.sseBroadcaster.broadcast({ type: 'resync', data: { projectId, timestamp } })
    }, RESYNC_DEBOUNCE_MS)
  }

  /**
   * Set file operation invoker for cache invalidation.
   */
  setFileInvoker(fileInvoker: FileInvoker): void {
    this.fileInvoker = fileInvoker
  }

  /**
   * Initialize file watchers for multiple projects.
   */
  initMultiProjectWatcher(projectPaths: ProjectPath[]): this {
    if (this.stopped)
      return this
    this.pathWatcher.initMultiProjectWatcher(projectPaths)
    return this
  }

  initDocumentWatchers(projectId: string, projectRoot: string, documentPaths: string[], ticketsPath?: string): number {
    if (this.stopped)
      return 0
    return this.pathWatcher.initDocumentWatchers(projectId, projectRoot, documentPaths, ticketsPath)
  }

  async reconfigureDocumentWatchers(projectId: string, projectRoot: string, documentPaths: string[], ticketsPath?: string): Promise<number> {
    if (this.stopped)
      return 0
    return this.trackWork(this.pathWatcher.reconfigureDocumentWatchers(projectId, projectRoot, documentPaths, ticketsPath))
  }

  /**
   * Initialize file watcher for global project registry.
   */
  initGlobalRegistryWatcher(): void {
    if (this.stopped)
      return
    this.pathWatcher.initGlobalRegistryWatcher()
  }

  /**
   * MDT-142: Auto-discover and create worktree watchers for a project.
   */
  async initWorktreeWatchers(projectId: string, projectPath: string, projectCode?: string): Promise<number> {
    if (this.stopped)
      return 0
    return this.trackWork(this.pathWatcher.initWorktreeWatchers(projectId, projectPath, projectCode))
  }

  /**
   * Add a watcher for a worktree path.
   * @returns Unique watcher ID if successful, null if watching failed
   */
  addWatcher(projectId: string, ticketCode: string, worktreePath: string): string | null {
    return this.pathWatcher.addWatcher(projectId, ticketCode, worktreePath)
  }

  /**
   * Remove a worktree watcher by ticket code.
   */
  async removeWorktreeWatcher(projectId: string, ticketCode: string): Promise<void> {
    await this.pathWatcher.removeWorktreeWatcher(projectId, ticketCode)
  }

  /**
   * Register project metadata for lazy watcher creation.
   * Called during startup project discovery — no watchers created yet.
   */
  registerProject(project: ProjectRegistration): void {
    this.lifecycleManager.registerProject(project)
  }

  /**
   * Add an SSE client connection and ensure watchers for client's project scope.
   * The facade owns the client lifecycle — it registers close/error handlers
   * and delegates removal to the lifecycle manager + broadcaster.
   */
  async addClient(response: ResponseLike, scope?: ResponseLike['mdtSseScope']): Promise<void> {
    if (this.stopped) {
      response.end?.()
      return
    }
    if (scope) {
      response.mdtSseScope = scope
    }
    this.sseBroadcaster.addClient(response)

    // Register lifecycle handlers — facade is the sole owner of client removal
    response.on('close', () => this.removeClient(response))
    response.on('error', () => this.removeClient(response))

    // Lazy watcher provisioning: start watchers for this client's project scope
    // projectRefs contains both project IDs (e.g. 'markdown-ticket') and codes (e.g. 'MDT')
    // Filter out pure numeric strings (ticket numbers like '001')
    const projectIds = scope?.projectRefs?.filter(ref => !/^\d+$/.test(ref)) ?? []
    if (projectIds.length > 0) {
      // Generate a unique client ID for lifecycle tracking
      const clientId = `sse-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
      ;(response as any).__lifecycleClientId = clientId
      await this.lifecycleManager.ensureWatchers(clientId, projectIds)
    }
  }

  /**
   * Remove an SSE client connection and release watcher subscriptions.
   */
  removeClient(response: ResponseLike): void {
    // Release watcher subscriptions before removing from broadcaster.
    // The lifecycle manager owns the authoritative subscription set —
    // connect-time projectRefs miss projects added via D5 resubscribe.
    const clientId = (response as any).__lifecycleClientId as string | undefined
    if (clientId && !this.stopped) {
      this.lifecycleManager.releaseClient(clientId)
    }
    this.sseBroadcaster.removeClient(response)
  }

  /**
   * D5 (UAT 2026-09-02): a project registered at runtime must reach clients
   * whose connect-time projectRefs predate the registration. Re-subscribes
   * every connected write-access client to the project; read-only clients
   * reconnect naturally and their delivery is scope-filtered anyway.
   * Call after registerProject() so ensureWatchers finds the metadata.
   */
  resubscribeWriteClientsToProject(projectId: string): void {
    if (this.stopped)
      return
    for (const client of this.sseBroadcaster.getClients()) {
      // Skip clients already gone — subscribing a dead response would leak a
      // refcount nobody ever releases (breaks the zero-idle-watchers invariant)
      if (client.destroyed || client.closed)
        continue

      const scope = client.mdtSseScope
      if (scope && !scope.canWrite)
        continue

      let clientId = (client as any).__lifecycleClientId as string | undefined
      if (!clientId) {
        clientId = `sse-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
        ;(client as any).__lifecycleClientId = clientId
      }
      this.lifecycleManager.ensureWatchers(clientId, [projectId]).catch((e) => {
        console.error(`Error resubscribing client to project ${projectId}:`, e)
      })
    }
  }

  disconnectReadOnlyClients(): void {
    this.sseBroadcaster.disconnectReadOnlyClients()
  }

  /**
   * Get the count of connected SSE clients.
   */
  getClientCount(): number {
    return this.sseBroadcaster.getClientCount()
  }

  /** MDT-301: watcher counts for `GET /api/status`. */
  getWatchStats(): WatchBackendStats {
    return this.pathWatcher.getWatchStats()
  }

  /**
   * Start heartbeat to detect dead connections.
   */
  startHeartbeat(intervalMs = 30000): void {
    this.sseBroadcaster.startHeartbeat(intervalMs)
  }

  /**
   * Get all worktree watchers for a specific project.
   */
  getProjectWorktreeWatchers(projectId: string): WorktreeWatcherEntry[] {
    return this.pathWatcher.getProjectWorktreeWatchers(projectId)
  }

  /**
   * Get total count of worktree watchers.
   */
  getWorktreeWatcherCount(): number {
    return this.pathWatcher.getWorktreeWatcherCount()
  }

  /** Event fixture seam for watcher integration tests */
  handleFileEvent(eventType: string, filePath: string, projectId: string): void {
    (this.pathWatcher as any).handleFileEvent?.(eventType, filePath, projectId)
  }

  getProjectRoot(projectId: string): string | null {
    return this.pathWatcher.getProjectRoot(projectId)
  }

  /**
   * Stop all watchers and clean up resources.
   */
  stop(): Promise<void> {
    if (this.stopping)
      return this.stopping
    this.stopped = true
    const subscriptions = this.lifecycleManager.stop()
    this.sseBroadcaster.stop()
    const watchers = this.pathWatcher.stop()
    this.stopping = Promise.all([subscriptions, watchers, ...this.pendingWork]).then(() => {})
    return this.stopping
  }

  /**
   * Forward EventEmitter methods to support event registration.
   */
  on(event: string, listener: (...args: any[]) => void): this {
    return super.on(event, listener)
  }

  emit(event: string, ...args: any[]): boolean {
    return this.stopped ? false : super.emit(event, ...args)
  }

  private trackWork<T>(work: Promise<T>): Promise<T> {
    this.pendingWork.add(work)
    void work.finally(() => this.pendingWork.delete(work)).catch(() => {})
    return work
  }
}

export default FileWatcherService
