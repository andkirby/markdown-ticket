import type { Project } from '../../models/Project.js'
import type { GitWorktreeInfo } from '../../utils/git-worktree.js'
import type { RegistryEntryInUse } from './ProjectRegistry.js'
import type { IProjectDiscoveryService, RegistryData } from './types.js'
import { getDefaultPaths } from '../../utils/constants.js'
import { directoryExists } from '../../utils/file-utils.js'
import { inspectGitWorktree, isRegistrationBlockingWorktree } from '../../utils/git-worktree.js'
import { logQuiet } from '../../utils/logger.js'
import {
  getBaseName,
  joinPaths,
} from '../../utils/path-resolver.js'
import { validateProjectIdMatchesDirectory } from '../../utils/project-validation-helpers.js'
import { ProjectConfigLoader } from './ProjectConfigLoader.js'
import { ProjectFactory } from './ProjectFactory.js'
import { ProjectRegistry } from './ProjectRegistry.js'
import { ProjectScanner } from './ProjectScanner.js'

interface LoadedRegistryEntry {
  project: Project
  /** Set when the entry's path is inside a linked Git worktree that may not hold the entry (see isRegistrationBlockingWorktree). */
  linkedWorktree: GitWorktreeInfo | null
  file: string
  registryData: RegistryData
}

/**
 * Project Discovery Service
 * Handles project scanning, registration, and discovery operations
 * Extracted from ProjectService to separate concerns
 * Refactored to use utilities for better separation of concerns
 */
export class ProjectDiscoveryService implements IProjectDiscoveryService {
  private quiet: boolean
  private configLoader: ProjectConfigLoader
  private scanner: ProjectScanner
  private registry: ProjectRegistry
  private factory: ProjectFactory

  constructor(quiet: boolean = false) {
    this.quiet = quiet
    this.configLoader = new ProjectConfigLoader(quiet)
    this.scanner = new ProjectScanner(quiet)
    this.registry = new ProjectRegistry(quiet)
    this.factory = new ProjectFactory()
  }

  /**
   * Get all registered projects
   * Strategy 1 (Global-Only): Reads full project details from global registry when no local config exists
   * Strategy 2 (Project-First): Reads minimal references from global registry and merges with local project configs
   * Global provides: path location + metadata (or full details for global-only)
   * Local provides: complete project definition (name, code, settings) for Project-First
   */
  getRegisteredProjects(): Project[] {
    const loaded: LoadedRegistryEntry[] = []

    for (const { file, data: registryData } of this.registry.getRegisteredProjects()) {
      try {
        const project = this.loadRegistryEntry(file, registryData, registryData.project.path)
        if (project) {
          const checkout = inspectGitWorktree(project.project.path)
          loaded.push({ project, linkedWorktree: isRegistrationBlockingWorktree(checkout) ? checkout : null, file, registryData })
        }
      }
      catch (error) {
        logQuiet(this.quiet, `Error processing registry entry for ${file}:`, error)
      }
    }

    return this.resolveLinkedWorktreeEntries(loaded)
  }

  /**
   * Registry entries that point at a linked Git worktree (written before the
   * MDT-300 guard). The file is never modified or deleted here:
   * - a canonical entry with the same id or code exists: the worktree entry is skipped;
   * - the canonical checkout holds the same project: it is loaded from there;
   * - otherwise the entry is kept as it is.
   */
  private resolveLinkedWorktreeEntries(loaded: LoadedRegistryEntry[]): Project[] {
    const canonical = loaded.filter(entry => !entry.linkedWorktree).map(entry => entry.project)
    const sameIdentity = (left: Project, right: Project) => left.id === right.id
      || (Boolean(left.project.code) && left.project.code.toLowerCase() === right.project.code?.toLowerCase())

    return loaded.flatMap(({ project, linkedWorktree, file, registryData }) => {
      if (!linkedWorktree)
        return [project]

      if (canonical.some(other => sameIdentity(other, project))) {
        logQuiet(this.quiet, `Skipping registry entry ${file}: ${project.project.path} is a linked git worktree of a registered project`)
        return []
      }

      const canonicalPath = linkedWorktree.canonicalProjectPath
      const repaired = canonicalPath ? this.tryLoadRegistryEntry(file, registryData, canonicalPath) : null
      if (repaired && repaired.id === project.id && repaired.project.code === project.project.code) {
        logQuiet(this.quiet, `Registry entry ${file} points at linked git worktree ${project.project.path}; using canonical checkout ${canonicalPath}`)
        return [repaired]
      }

      logQuiet(this.quiet, `Registry entry ${file} points at linked git worktree ${project.project.path}; no matching canonical checkout found, keeping it`)
      return [project]
    })
  }

  private tryLoadRegistryEntry(file: string, registryData: RegistryData, projectPath: string): Project | null {
    try {
      return this.loadRegistryEntry(file, registryData, projectPath)
    }
    catch (error) {
      logQuiet(this.quiet, `Error processing registry entry for ${file} at ${projectPath}:`, error)
      return null
    }
  }

  /** One registry entry read as if it pointed at `projectPath`; null when that path cannot host it. */
  private loadRegistryEntry(file: string, registryData: RegistryData, projectPath: string): Project | null {
    const registryPath = joinPaths(getDefaultPaths().PROJECTS_REGISTRY, file)

    // Validate that the project path still exists
    // This filters out stale registry entries for deleted/moved projects
    if (!directoryExists(projectPath)) {
      logQuiet(this.quiet, `Skipping non-existent project from registry: ${projectPath}`)
      return null
    }

    // Check if this is a global-only project (full data in registry) or project-first (minimal data)
    const isGlobalOnly = registryData.metadata?.globalOnly === true
      || registryData.project.name !== undefined

    // Validate that project.id matches directory name (if ID is explicitly set in registry)
    // This prevents worktrees and misconfigured projects from being loaded from registry
    const directoryName = getBaseName(projectPath)
    if (!validateProjectIdMatchesDirectory(registryData.project.id, directoryName)) {
      logQuiet(this.quiet, `Skipping registered project at ${directoryName}: project.id "${registryData.project.id}" does not match directory name`)
      return null // Skip this registry entry - ID must match directory
    }

    if (isGlobalOnly) {
      // Strategy 1: Global-Only - Full project details stored in global registry
      return this.factory.createFromRegistry(registryData, projectPath, registryPath)
    }

    // Strategy 2: Project-First - Read complete project definition from local config
    const localConfig = this.configLoader.getProjectConfig(projectPath)

    // Validate local config exists and is valid
    if (!localConfig) {
      logQuiet(this.quiet, `Skipping project ${getBaseName(projectPath)}: global registry exists but no valid local config at ${projectPath}`)
      return null // Graceful handling - skip projects without local config
    }

    // Additional validation: if local config has explicit ID, it must match directory name
    if (!validateProjectIdMatchesDirectory(localConfig.project.id, directoryName)) {
      logQuiet(this.quiet, `Skipping registered project at ${directoryName}: local config project.id "${localConfig.project.id}" does not match directory name`)
      return null // Skip this registry entry - ID must match directory
    }

    // Use factory to construct project from local config
    const project = this.factory.createFromConfig(localConfig, projectPath, registryPath)

    // Merge registry metadata (registry takes precedence over defaults)
    project.metadata = {
      dateRegistered: registryData.metadata?.dateRegistered || project.metadata.dateRegistered,
      lastAccessed: registryData.metadata?.lastAccessed || project.metadata.lastAccessed,
      version: registryData.metadata?.version || project.metadata.version,
      globalOnly: registryData.metadata?.globalOnly,
      sharing: registryData.metadata?.sharing,
    }

    return project
  }

  /**
   * Auto-discover projects by scanning for .mdt-config.toml files
   */
  autoDiscoverProjects(searchPaths: string[] = [], scanDepth?: number): Project[] {
    return this.scanner.autoDiscoverProjects(searchPaths, scanDepth)
  }

  mayDiscoverProjectAt(searchPaths: string[], projectPath: string, scanDepth?: number): boolean {
    return this.scanner.mayDiscover(searchPaths, projectPath, scanDepth)
  }

  mayDiscoverProjectContaining(searchPaths: string[], cwd: string, scanDepth?: number): boolean {
    return this.scanner.mayDiscoverContaining(searchPaths, cwd, scanDepth)
  }

  /** Another project's registry entry that registering `projectPath` under `projectId` would replace. */
  findRegistryEntryInUse(projectId: string, projectPath: string): RegistryEntryInUse | null {
    return this.registry.findEntryInUse(projectId, projectPath)
  }

  /**
   * Register a project in the global registry (Project-First Strategy)
   * Stores minimal reference: path for discovery, metadata for tracking
   * Complete project definition remains in local config
   */
  registerProject(project: Project, documentDiscoverySettings?: {
    paths?: string[]
    maxDepth?: number
  }): void {
    this.registry.registerProject(project, documentDiscoverySettings)
  }

  /** Remove the registry entry a project was loaded from. */
  unregisterProject(registryFile: string): void {
    this.registry.unregisterProject(registryFile)
  }
}
