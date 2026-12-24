import type { Project } from '../models/Project.js'
import type { Ticket, TicketMetadata } from '../models/Ticket.js'
import type {
  GetProjectRequest,
  IProjectCacheService,
  IProjectConfigService,
  IProjectDiscoveryService,
  IProjectFileSystemService,
  IProjectService,
  ListProjectsRequest,
  ReadResult,
  ResolveCurrentProjectFoundContext,
  ResolveCurrentProjectRequest,
  ResolveCurrentProjectResult,
} from './project/types.js'
import process from 'node:process'
import { CONFIG_FILES, DEFAULTS, getDefaultPaths } from '../utils/constants.js'
import { deleteFile, directoryExists, fileExists } from '../utils/file-utils.js'
import { inspectGitWorktree, isLinkedGitWorktree, isRegistrationBlockingWorktree } from '../utils/git-worktree.js'
import { logQuiet } from '../utils/logger.js'
import { buildConfigFilePath, buildProjectPath, buildRegistryFilePath, getBaseName, joinPaths, resolvePath } from '../utils/path-resolver.js'
import { detectProjectContext } from '../utils/projectDetector.js'
import { ProjectCacheService } from './project/ProjectCacheService.js'
import { ProjectConfigService } from './project/ProjectConfigService.js'
import { ProjectDiscoveryService } from './project/ProjectDiscoveryService.js'
import { ProjectFactory } from './project/ProjectFactory.js'
import { isPathWithinProject, normalizeProjectPath as normalizePath } from './project/projectPath.js'
import { registryEntryInUseError } from './project/ProjectRegistry.js'
import { discoveryScanDepth } from './project/ProjectScanner.js'
import { ServiceError } from './ServiceError.js'
import { WorktreeService } from './WorktreeService.js'

/** Keeps the first project per id, as the merged project list does. */
function keepFirstById(projects: Project[]): Project[] {
  const seenIds = new Set<string>()
  return projects.filter((project) => {
    if (seenIds.has(project.id))
      return false
    seenIds.add(project.id)
    return true
  })
}

/** Lookup rule of getProjectByCodeOrId: exact id, or case-insensitive code. */
function matchesCodeOrId(project: Project, codeOrId: string): boolean {
  if (project.id === codeOrId)
    return true
  const projectCode = project.project.code
  return typeof projectCode === 'string' && projectCode.toLowerCase() === codeOrId.toLowerCase()
}

export class ProjectService implements IProjectService {
  private discovery: IProjectDiscoveryService
  private config: IProjectConfigService
  private cache: IProjectCacheService
  private fs: IProjectFileSystemService
  private worktree: WorktreeService
  private quiet: boolean

  constructor(quietOrDiscovery?: IProjectDiscoveryService | boolean, c?: IProjectConfigService, ca?: IProjectCacheService, f?: IProjectFileSystemService, w?: WorktreeService, quiet?: boolean) {
    // Handle legacy signature: new ProjectService(quiet: boolean)
    if (typeof quietOrDiscovery === 'boolean') {
      this.quiet = quietOrDiscovery
      this.discovery = new ProjectDiscoveryService(quietOrDiscovery)
      this.config = new ProjectConfigService(quietOrDiscovery)
      this.cache = new ProjectCacheService(quietOrDiscovery, 30000)
      this.fs = new ProjectFileSystemService(quietOrDiscovery)
      this.worktree = w || new WorktreeService()
    }
    else {
      // New signature with dependency injection
      this.quiet = quiet || false
      this.discovery = quietOrDiscovery || new ProjectDiscoveryService(this.quiet)
      this.config = c || new ProjectConfigService(this.quiet)
      this.cache = ca || new ProjectCacheService(this.quiet, 30000)
      this.fs = f || new ProjectFileSystemService(this.quiet)
      this.worktree = w || new WorktreeService()
    }
  }

  // Config
  getGlobalConfig() {
    return this.config.getGlobalConfig()
  }

  getProjectConfig(p: string) {
    return this.config.getProjectConfig(p)
  }

  assertLocalConfigWritable(projectPath: string): void {
    this.config.assertLocalConfigWritable?.(projectPath)
  }

  createOrUpdateLocalConfig(projectId: string, projectPath: string, name: string, code: string, description?: string, repository?: string, globalOnly?: boolean, ticketsPath?: string) {
    return this.config.createOrUpdateLocalConfig(projectId, projectPath, name, code, description, repository, globalOnly, ticketsPath)
  }

  /**
   * Update the project registered as `projects/{id}.toml`. The write goes to
   * the path loading uses for that entry (docs/architecture/project-identity-and-worktrees.md),
   * which is not always the path the entry records.
   */
  updateProject(id: string, u: Parameters<IProjectConfigService['updateProject']>[1]) {
    const registryFile = buildRegistryFilePath(getDefaultPaths().PROJECTS_REGISTRY, id)
    const loaded = this.getRegisteredProjects().find(project => project.registryFile === registryFile)
    this.config.updateProject(id, u, loaded?.project.path)
    this.clearCache()
  }

  updateProjectByPath(id: string, projectPath: string, u: Parameters<IProjectConfigService['updateProject']>[1]) {
    this.config.updateProjectByPath(id, projectPath, u)
    this.clearCache()
  }

  /** Update a project as listed: its own path is written, whatever its registry entry records. */
  updateVisibleProject(project: Project, u: Parameters<IProjectConfigService['updateProject']>[1]) {
    try {
      this.config.updateProject(project.id, u, project.project.path || undefined)
    }
    catch (error) {
      if (!project.project.path || !(error instanceof Error) || !error.message.includes('not found in registry')) {
        throw error
      }

      this.config.updateProjectByPath(project.id, project.project.path, u)
    }
    finally {
      this.clearCache()
    }
  }

  async configureDocuments(id: string, p: string[]): Promise<void> {
    // Find project from registered or auto-discovered projects
    const allProjects = await this.getAllProjects()
    const project = allProjects.find(proj => proj.id === id)

    if (!project) {
      throw new Error('Project not found')
    }

    // Use project path directly instead of relying on registry
    return this.configureDocumentsByPath(id, project.project.path, p)
  }

  async configureDocumentsByPath(id: string, projectPath: string, p: string[]): Promise<void> {
    return this.config.configureDocumentsByPath(id, projectPath, p)
  }

  // Discovery
  getRegisteredProjects() {
    return this.discovery.getRegisteredProjects()
  }

  autoDiscoverProjects(p: string[], scanDepth?: number) {
    return this.discovery.autoDiscoverProjects(p, scanDepth)
  }

  registerProject(p: Project, documentDiscoverySettings?: {
    paths?: string[]
    maxDepth?: number
  }) {
    return this.discovery.registerProject(p, documentDiscoverySettings)
  }

  // Cache
  async getAllProjects(bypassCache = false): Promise<Project[]> {
    if (!bypassCache) {
      const cached = await this.cache.getAllProjectsFromCache()
      if (cached)
        return cached
    }

    const registered = this.getRegisteredProjects()
    const globalConfig = this.getGlobalConfig()
    let allProjects = registered

    if (globalConfig.discovery?.autoDiscover) {
      const discovered = this.autoDiscoverProjects(globalConfig.discovery.searchPaths || [], discoveryScanDepth(globalConfig.discovery))
      const registeredPaths = new Set(registered.map(p => p.project.path))
      const registeredIds = new Set(registered.map(p => p.id))
      const uniqueDiscovered = discovered.filter(p => !registeredPaths.has(p.project.path) && !registeredIds.has(p.id))
      allProjects = keepFirstById([...registered, ...uniqueDiscovered])
    }

    this.cache.setCachedProjects(allProjects)
    return allProjects
  }

  clearCache() {
    this.cache.clearCache()
  }

  isCacheValid() {
    return this.cache.isCacheValid()
  }

  getCacheAge() {
    return this.cache.getCacheAge()
  }

  setCacheTTL(t: number) {
    this.cache.setCacheTTL(t)
  }

  getAllProjectsFromCache() {
    return this.cache.getAllProjectsFromCache()
  }

  setCachedProjects(p: Project[]) {
    this.cache.setCachedProjects(p)
  }

  /**
   * Fresh project list for current-project resolution. It is either
   * getAllProjects(true) or that list's registry prefix; the prefix is used
   * only when `prefixDecides` shows no scanned project can change the
   * caller's selection, so the search paths are not crawled. Either way the
   * project cache holds nothing older than this read afterwards.
   */
  private async getProjectsForResolution(prefixDecides: (registeredPrefix: Project[], searchPaths: string[], scanDepth: number) => boolean): Promise<Project[]> {
    const globalConfig = this.getGlobalConfig()
    if (globalConfig.discovery?.autoDiscover) {
      const registeredPrefix = keepFirstById(this.getRegisteredProjects())
      if (prefixDecides(registeredPrefix, globalConfig.discovery.searchPaths || [], discoveryScanDepth(globalConfig.discovery))) {
        // getAllProjects(true) would have refreshed the cache; drop it so the
        // next cached read sees what this resolution read.
        this.clearCache()
        return registeredPrefix
      }
    }
    return this.getAllProjects(true)
  }

  async resolveCurrentProject(request: ResolveCurrentProjectRequest = {}): Promise<ResolveCurrentProjectResult> {
    const cwd = request.cwd || process.cwd()
    const detection = detectProjectContext(cwd)

    if (detection.found && detection.projectRoot) {
      const detectedProjectRoot = detection.projectRoot
      const normalizedDetectedProjectRoot = normalizePath(detectedProjectRoot)
      const isDetectedProject = (project: Project) => normalizePath(project.project.path) === normalizedDetectedProjectRoot
      // Registry entries precede scanned ones, so a registered match is final.
      const allProjects = await this.getProjectsForResolution((registeredPrefix, searchPaths, scanDepth) =>
        registeredPrefix.some(isDetectedProject)
        || !(this.discovery.mayDiscoverProjectAt?.(searchPaths, detectedProjectRoot, scanDepth) ?? true),
      )
      const config = this.getProjectConfig(detection.projectRoot)

      if (!config) {
        throw ServiceError.validationError('Detected project configuration could not be loaded', {
          configPath: detection.configPath,
          projectRoot: detection.projectRoot,
        })
      }

      const existingProject = allProjects.find(isDetectedProject)

      if (existingProject) {
        return {
          data: existingProject,
          context: { detectedFrom: detection.projectRoot },
        }
      }

      // Detection found a local .mdt-config.toml but the project is not in
      // the global registry nor within auto-discovery range. Build a Project
      // from the local config, register it as a reference in the global
      // registry so it persists across sessions, and return it.
      const factory = new ProjectFactory()
      const project = factory.createFromConfig(config, detection.projectRoot)
      project.autoDiscovered = true

      // A linked Git worktree works from its own files but is not
      // registered while its repository has a main checkout (or is gone):
      // its id is the canonical project's registry file name. A worktree of
      // a bare repository has no main checkout and registers like any project.
      const checkout = inspectGitWorktree(detectedProjectRoot)
      if (isRegistrationBlockingWorktree(checkout)) {
        return {
          data: project,
          context: {
            detectedFrom: detection.projectRoot,
            linkedWorktree: true,
            ...(checkout?.canonicalProjectPath && { canonicalProjectPath: checkout.canonicalProjectPath }),
          },
        }
      }

      // Automatic registration never takes another existing project's entry.
      if (this.discovery.findRegistryEntryInUse?.(project.id, project.project.path)) {
        return {
          data: project,
          context: {
            detectedFrom: detection.projectRoot,
            outOfDiscoveryRange: true,
            registryEntryInUse: true,
          },
        }
      }

      this.discovery.registerProject(project)
      this.clearCache()

      return {
        data: project,
        context: {
          detectedFrom: detection.projectRoot,
          outOfDiscoveryRange: true,
        },
      }
    }

    // Every containing project counts here, so the prefix suffices only when no scanned project can contain the cwd.
    const allProjects = await this.getProjectsForResolution((_registeredPrefix, searchPaths, scanDepth) =>
      !(this.discovery.mayDiscoverProjectContaining?.(searchPaths, cwd, scanDepth) ?? true),
    )
    const projectFromPath = allProjects
      .filter(project => isPathWithinProject(cwd, project.project.path))
      .sort((left, right) => right.project.path.length - left.project.path.length)[0]

    if (!projectFromPath) {
      return {
        data: null,
        context: {
          none: true,
          searchedFrom: cwd,
        },
      }
    }

    return {
      data: projectFromPath,
      context: { detectedFrom: projectFromPath.project.path },
    }
  }

  async getProject(request: GetProjectRequest | string): Promise<ReadResult<Project>> {
    const projectRef = typeof request === 'string' ? request : request.projectRef
    const project = await this.getProjectByCodeOrId(projectRef)

    if (!project) {
      throw ServiceError.projectNotFound(projectRef)
    }

    return { data: project }
  }

  async listProjects(request: ListProjectsRequest = {}): Promise<ReadResult<Project[]>> {
    const projects = await this.getAllProjects()
    const filteredProjects = request.includeInactive
      ? projects
      : projects.filter(project => project.project.active !== false)

    return { data: filteredProjects }
  }

  private resolveTicketScanSettings(project: Project) {
    const projectPath = project.project.path
    const config = this.getProjectConfig(projectPath)

    return {
      projectPath,
      ticketsPath: config?.project?.ticketsPath || project.project.ticketsPath || DEFAULTS.TICKETS_PATH,
      projectCode: config?.project?.code ?? project.project.code,
      worktreeEnabled: config?.worktree?.enabled !== false,
    }
  }

  // Operations
  async getProjectCRs(project: Project): Promise<Ticket[]> {
    try {
      const { projectPath, ticketsPath, projectCode, worktreeEnabled } = this.resolveTicketScanSettings(project)
      const fullCRPath = resolvePath(projectPath, ticketsPath)
      const { MarkdownService } = await import('./MarkdownService.js')
      const tickets = directoryExists(fullCRPath)
        ? await MarkdownService.scanMarkdownFiles(fullCRPath, projectPath)
        : []

      // MDT-095: Resolve worktree paths for each ticket
      if (worktreeEnabled && projectCode) {
        const worktrees = await this.worktree.detect(projectPath, projectCode)
        const ticketsByCode = new Map<string, Ticket>()

        for (const ticket of tickets) {
          const worktreePath = worktrees.get(ticket.code)
          const worktreeTicket = worktreePath
            ? await this.findWorktreeTicket(MarkdownService, worktreePath, ticketsPath, ticket.code)
            : null

          ticketsByCode.set(ticket.code, worktreeTicket ?? {
            ...ticket,
            inWorktree: false,
          })
        }

        for (const [ticketCode, worktreePath] of worktrees) {
          if (ticketsByCode.has(ticketCode))
            continue

          const worktreeTicket = await this.findWorktreeTicket(MarkdownService, worktreePath, ticketsPath, ticketCode)
          if (worktreeTicket) {
            ticketsByCode.set(ticketCode, worktreeTicket)
          }
        }

        return Array.from(ticketsByCode.values())
      }

      // Worktree disabled - return tickets without worktree fields
      return tickets
    }
    catch (e) {
      logQuiet(this.quiet, `Error getting CRs for project ${project.project.path}:`, e)
      return []
    }
  }

  /**
   * MDT-094: Get CR metadata only (without content) for list operations.
   * Optimized for list endpoints - reduces payload by excluding markdown body.
   */
  async getProjectCRsMetadata(project: Project): Promise<TicketMetadata[]> {
    try {
      const { projectPath, ticketsPath, projectCode, worktreeEnabled } = this.resolveTicketScanSettings(project)
      const fullCRPath = resolvePath(projectPath, ticketsPath)

      const { MarkdownService } = await import('./MarkdownService.js')
      const metadataList = directoryExists(fullCRPath)
        ? await MarkdownService.scanTicketMetadata(fullCRPath, projectPath)
        : []

      // MDT-095: Resolve worktree paths for each metadata entry
      if (worktreeEnabled && projectCode) {
        const worktrees = await this.worktree.detect(projectPath, projectCode)
        const metadataByCode = new Map<string, TicketMetadata>()

        for (const metadata of metadataList) {
          const worktreePath = worktrees.get(metadata.code)
          const worktreeMetadata = worktreePath
            ? await this.findWorktreeTicketMetadata(MarkdownService, worktreePath, ticketsPath, metadata.code)
            : null

          metadataByCode.set(metadata.code, worktreeMetadata ?? {
            ...metadata,
            inWorktree: false,
          })
        }

        for (const [ticketCode, worktreePath] of worktrees) {
          if (metadataByCode.has(ticketCode))
            continue

          const worktreeMetadata = await this.findWorktreeTicketMetadata(MarkdownService, worktreePath, ticketsPath, ticketCode)
          if (worktreeMetadata) {
            metadataByCode.set(ticketCode, worktreeMetadata)
          }
        }

        return Array.from(metadataByCode.values())
      }

      return metadataList
    }
    catch (e) {
      logQuiet(this.quiet, `[MDT-094] Error getting CR metadata for project ${project.project.path}:`, e)
      return []
    }
  }

  private async findWorktreeTicket(
    markdownService: typeof import('./MarkdownService.js').MarkdownService,
    worktreePath: string,
    ticketsPath: string,
    ticketCode: string,
  ): Promise<Ticket | null> {
    const worktreeTicketsPath = joinPaths(worktreePath, ticketsPath)
    if (!directoryExists(worktreeTicketsPath))
      return null

    const worktreeTickets = await markdownService.scanMarkdownFiles(worktreeTicketsPath, worktreePath)
    const ticket = worktreeTickets.find(candidate => candidate.code === ticketCode)
    if (!ticket)
      return null

    return {
      ...ticket,
      inWorktree: true,
      worktreePath,
    }
  }

  private async findWorktreeTicketMetadata(
    markdownService: typeof import('./MarkdownService.js').MarkdownService,
    worktreePath: string,
    ticketsPath: string,
    ticketCode: string,
  ): Promise<TicketMetadata | null> {
    const worktreeTicketsPath = joinPaths(worktreePath, ticketsPath)
    if (!directoryExists(worktreeTicketsPath))
      return null

    const worktreeMetadataList = await markdownService.scanTicketMetadata(worktreeTicketsPath, worktreePath)
    const metadata = worktreeMetadataList.find(candidate => candidate.code === ticketCode)
    if (!metadata)
      return null

    return {
      ...metadata,
      inWorktree: true,
      worktreePath,
    }
  }

  /**
   * Remove a project from the global registry and, with `deleteLocal`, its
   * config and counter files. Tickets stay. The registry entry goes first: the
   * project could no longer be found to retry once its config is gone.
   */
  async deleteProject(id: string, deleteLocal = true): Promise<void> {
    try {
      const allProjects = await this.getAllProjects()
      const project = allProjects.find(p => p.id === id || p.project.code === id)
      if (project?.registryFile)
        this.discovery.unregisterProject?.(project.registryFile)
      if (project?.project.path && deleteLocal) {
        const configPath = buildConfigFilePath(project.project.path, CONFIG_FILES.PROJECT_CONFIG)
        if (fileExists(configPath))
          deleteFile(configPath)
        const counterFile = buildProjectPath(project.project.path, CONFIG_FILES.COUNTER_FILE)
        if (fileExists(counterFile))
          deleteFile(counterFile)
      }
      this.clearCache()
    }
    catch (e) {
      logQuiet(this.quiet, 'Error deleting project:', e)
      throw e
    }
  }

  /**
   * The project that ticket operations addressed by the current project's code
   * use. A linked worktree has no registry entry, nor has a project whose id's
   * entry belongs to another project, so either is used itself; any other
   * project is looked up by code, keeping duplicate-code precedence.
   */
  async getTicketProject(current: ReadResult<Project, ResolveCurrentProjectFoundContext>): Promise<Project | null> {
    if (current.context?.linkedWorktree || current.context?.registryEntryInUse)
      return current.data
    return this.getProjectByCodeOrId(current.data.project.code)
  }

  /**
   * getProjectByCodeOrId for a command run in `cwd`. When no project has that
   * code or id and `cwd` is in a linked worktree of a project with it (or in a
   * project whose id's registry entry belongs to another project), that
   * checkout's own project is returned: it is never registered, so the lookup
   * cannot reach it otherwise.
   */
  async getProjectByCodeOrIdFrom(codeOrId: string, cwd = process.cwd()): Promise<Project | null> {
    const found = await this.getProjectByCodeOrId(codeOrId)
    if (found)
      return found

    // Resolve only where resolution never registers the cwd project: inside a
    // linked worktree, or when its id's registry entry belongs to another project.
    const detection = detectProjectContext(cwd)
    if (!detection.projectRoot || !(isLinkedGitWorktree(detection.projectRoot) || this.registryEntryInUseAt(detection.projectRoot)))
      return null
    const current = await this.resolveCurrentProject({ cwd })
    return current.data && matchesCodeOrId(current.data, codeOrId) ? current.data : null
  }

  /**
   * First project of getAllProjects() whose id or code matches. A valid cache
   * answers as before. Otherwise a match in the registry prefix is final,
   * because registry entries precede scanned projects in that list, so the
   * search paths are crawled only when no registered project matches.
   */
  async getProjectByCodeOrId(codeOrId: string): Promise<Project | null> {
    const matches = (project: Project) => matchesCodeOrId(project, codeOrId)
    const cached = await this.cache.getAllProjectsFromCache()
    if (cached)
      return cached.find(matches) || null

    if (this.getGlobalConfig().discovery?.autoDiscover) {
      const registered = keepFirstById(this.getRegisteredProjects()).find(matches)
      if (registered)
        return registered
    }

    return (await this.getAllProjects(true)).find(matches) || null
  }

  /** Whether the project configured at `projectRoot` cannot be registered because its id's entry belongs to another project. */
  private registryEntryInUseAt(projectRoot: string): boolean {
    const config = this.getProjectConfig(projectRoot)
    const projectId = config?.project.id || getBaseName(projectRoot)
    return Boolean(config && this.discovery.findRegistryEntryInUse?.(projectId, projectRoot))
  }

  /** Refuses when registering `projectPath` under `projectId` would replace another existing project's registry entry. */
  assertRegistryEntryAvailable(projectId: string, projectPath: string): void {
    const inUse = this.discovery.findRegistryEntryInUse?.(projectId, projectPath)
    if (inUse)
      throw registryEntryInUseError(projectId, inUse)
  }

  // FS
  async getSystemDirectories(p?: string) {
    return this.fs.getSystemDirectories(p)
  }

  async checkDirectoryExists(p: string) {
    return this.fs.checkDirectoryExists(p)
  }
}

class ProjectFileSystemService implements IProjectFileSystemService {
  constructor(private quiet = false) {
  }

  async getSystemDirectories(p?: string) {
    const fs = await import('node:fs/promises')
    const path = await import('node:path')
    const os = await import('node:os')
    const targetPath = path.resolve(p || os.homedir())
    try {
      if (!(await fs.stat(targetPath)).isDirectory())
        throw new Error('Not a directory')
    }
    catch {
      throw new Error('Directory not found')
    }
    const entries = await fs.readdir(targetPath)
    const dirs: Array<{ name: string, path: string, isDirectory: boolean }> = []
    for (const e of entries) {
      if (e.startsWith('.'))
        continue
      try {
        const ep = path.join(targetPath, e)
        if ((await fs.stat(ep)).isDirectory())
          dirs.push({ name: e, path: ep, isDirectory: true })
      }
      catch {
      }
    }
    dirs.sort((a, b) => a.name.localeCompare(b.name))
    return {
      currentPath: targetPath,
      parentPath: path.dirname(targetPath) === targetPath ? '' : path.dirname(targetPath),
      directories: dirs,
    }
  }

  async checkDirectoryExists(p: string): Promise<{ exists: boolean }> {
    if (!p || typeof p !== 'string')
      return { exists: false }
    try {
      const fs = await import('node:fs/promises')
      const path = await import('node:path')
      const os = await import('node:os')
      const rp = path.resolve(p)
      const allowed = [os.homedir(), '/tmp', '/var/tmp', process.cwd(), '/Users']
      if (!allowed.some(ap => rp.startsWith(ap) || rp === ap)) {
        logQuiet(this.quiet, `⚠️ Path denied: ${rp}`)
        return { exists: false }
      }
      return { exists: (await fs.stat(rp)).isDirectory() }
    }
    catch {
      return { exists: false }
    }
  }
}
