import type { Dirent } from 'node:fs'
import type { Project } from '../../models/Project.js'
import type { DiscoveryConfig } from './types.js'
import path from 'node:path'
import { GLOBAL_CONFIG_DEFAULTS } from '@mdt/domain-contracts'
import { CONFIG_FILES } from '../../utils/constants.js'
import { directoryExists, fileExists, readDirectory } from '../../utils/file-utils.js'
import { blocksProjectRegistration } from '../../utils/git-worktree.js'
import { logQuiet } from '../../utils/logger.js'
import {
  buildConfigFilePath,
  getBaseName,
  joinPaths,
} from '../../utils/path-resolver.js'
import { validateNoDuplicateByCodeInDiscovery, validateProjectIdMatchesDirectory } from '../../utils/project-validation-helpers.js'
import { ProjectConfigLoader } from './ProjectConfigLoader.js'
import { ProjectFactory } from './ProjectFactory.js'
import { normalizeProjectPath, relativeSegments } from './projectPath.js'

/**
 * Directory levels a scan visits, counting the search path itself as level 1:
 * `discovery.maxDepth`, default 3 (the search path and two levels below it).
 * The scan used this count before maxDepth was read (MDT-300 AC-13).
 */
export function discoveryScanDepth(discovery?: { maxDepth?: number }): number {
  const maxDepth = discovery?.maxDepth
  return typeof maxDepth === 'number' && Number.isInteger(maxDepth) && maxDepth >= 1
    ? maxDepth
    : GLOBAL_CONFIG_DEFAULTS.discovery.maxDepth
}

const DEFAULT_SCAN_DEPTH = discoveryScanDepth()

/** Entries the scan descends into. Symlinked directories are not followed. */
function isScannedDirectory(entry: Dirent): boolean {
  return entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules'
}

/**
 * Utility class for handling project auto-discovery and scanning operations
 * Extracted from ProjectDiscoveryService to reduce file size
 */
export class ProjectScanner {
  private quiet: boolean
  private configLoader: ProjectConfigLoader
  private factory: ProjectFactory

  constructor(quiet: boolean = false) {
    this.quiet = quiet
    this.configLoader = new ProjectConfigLoader(quiet)
    this.factory = new ProjectFactory()
  }

  /**
   * Auto-discover projects by scanning for .mdt-config.toml files
   */
  autoDiscoverProjects(searchPaths: string[] = [], scanDepth = DEFAULT_SCAN_DEPTH): Project[] {
    const discoveryConfigs: DiscoveryConfig[] = this.scanForDiscoveryConfigs(searchPaths, scanDepth)

    // Convert discovery configs to Projects using factory
    return discoveryConfigs.map(dc =>
      this.factory.createAutoDiscovered(dc.config, dc.projectPath),
    )
  }

  /**
   * Scan for discovery configs without constructing Project objects
   * Returns raw configuration data for deferred Project construction
   */
  scanForDiscoveryConfigs(searchPaths: string[] = [], scanDepth = DEFAULT_SCAN_DEPTH): DiscoveryConfig[] {
    const discovered: DiscoveryConfig[] = []

    const pathsToSearch = Array.from(new Set(searchPaths))
    logQuiet(this.quiet, '🔍 Auto-discovery scanning paths:', pathsToSearch)

    for (const searchPath of pathsToSearch) {
      try {
        logQuiet(this.quiet, `🔍 Checking path: ${searchPath}, exists: ${directoryExists(searchPath)}`)
        if (directoryExists(searchPath)) {
          logQuiet(this.quiet, `🔍 Scanning ${searchPath} for projects...`)
          this.scanDirectoryForConfigs(searchPath, discovered, scanDepth)
        }
      }
      catch {
        logQuiet(this.quiet, `Error scanning ${searchPath}`)
      }
    }
    logQuiet(this.quiet, `🔍 Auto-discovery complete. Found ${discovered.length} projects:`)

    return discovered
  }

  /**
   * Whether `scanForDiscoveryConfigs(searchPaths, scanDepth)` could return the
   * project at `projectPath` (compared by real path), judged without scanning:
   * depth, skipped and symlinked directories, config validity, the id rule on
   * the way down and the linked-worktree rule. `false` is definitive. `true`
   * means only a full scan can decide, because the duplicate-code rule depends
   * on what the scan found earlier.
   */
  mayDiscover(searchPaths: string[], projectPath: string, scanDepth = DEFAULT_SCAN_DEPTH): boolean {
    return this.mayDiscoverRealPath(searchPaths, normalizeProjectPath(projectPath), scanDepth)
  }

  /** Whether the scan could return a project whose path contains `cwd` (compared by real path). */
  mayDiscoverContaining(searchPaths: string[], cwd: string, scanDepth = DEFAULT_SCAN_DEPTH): boolean {
    let dirPath = normalizeProjectPath(cwd)
    while (true) {
      if (fileExists(buildConfigFilePath(dirPath, CONFIG_FILES.PROJECT_CONFIG)) && this.mayDiscoverRealPath(searchPaths, dirPath, scanDepth))
        return true
      const parentPath = path.dirname(dirPath)
      if (parentPath === dirPath)
        return false
      dirPath = parentPath
    }
  }

  private mayDiscoverRealPath(searchPaths: string[], realProjectPath: string, scanDepth: number): boolean {
    return Array.from(new Set(searchPaths)).some(searchPath => this.mayDiscoverUnder(searchPath, realProjectPath, scanDepth))
  }

  /** Walks only the directories between the search path and the project, applying the scan's rules to each. */
  private mayDiscoverUnder(searchPath: string, realProjectPath: string, scanDepth: number): boolean {
    if (!directoryExists(searchPath))
      return false
    const segments = relativeSegments(normalizeProjectPath(searchPath), realProjectPath)
    if (!segments || segments.length >= scanDepth)
      return false

    let dirPath = searchPath
    for (const segment of segments) {
      const config = this.readScannedConfig(dirPath)
      if (config && !config.idMatches)
        return false
      let entries: Dirent[]
      try {
        entries = readDirectory(dirPath)
      }
      catch {
        return false
      }
      if (!entries.some(entry => entry.name === segment && isScannedDirectory(entry)))
        return false
      dirPath = joinPaths(dirPath, segment)
    }

    return this.readScannedConfig(dirPath)?.idMatches === true && !blocksProjectRegistration(dirPath)
  }

  /** The directory's config as the scan reads it, or null when the scan would not see one. */
  private readScannedConfig(dirPath: string): { idMatches: boolean } | null {
    if (!fileExists(buildConfigFilePath(dirPath, CONFIG_FILES.PROJECT_CONFIG)))
      return null
    // A probe never writes: a legacy config is migrated in memory only.
    const config = this.configLoader.peekProjectConfig(dirPath)
    if (!config)
      return null
    return { idMatches: validateProjectIdMatchesDirectory(config.project.id, getBaseName(dirPath)) }
  }

  /**
   * Recursively scan directory for project configurations
   * Returns discovery configs without constructing Project objects
   */
  private scanDirectoryForConfigs(dirPath: string, discovered: DiscoveryConfig[], maxDepth: number): void {
    if (maxDepth <= 0)
      return

    try {
      const configPath = buildConfigFilePath(dirPath, CONFIG_FILES.PROJECT_CONFIG)

      if (fileExists(configPath)) {
        const config = this.configLoader.getProjectConfig(dirPath)
        if (config) {
          const directoryName = getBaseName(dirPath)

          // Validate that project ID matches directory name (if ID is explicitly set)
          // This prevents worktrees and misconfigured projects from being added
          // Case-insensitive comparison for case-insensitive filesystems like macOS
          if (!validateProjectIdMatchesDirectory(config.project.id, directoryName)) {
            logQuiet(this.quiet, `Skipping project at ${directoryName}: project.id "${config.project.id}" does not match directory name`)
            return // Skip this project - ID must match directory
          }

          // A linked Git worktree of a repository with a main checkout (or
          // whose repository is gone) is never a project of its own
          // (same-basename worktrees pass the id check); a worktree of a bare
          // repository is. Nested directories are still scanned: each is
          // judged by its own checkout.
          if (blocksProjectRegistration(dirPath)) {
            logQuiet(this.quiet, `Skipping linked git worktree at ${dirPath}`)
            this.scanSubdirectories(dirPath, discovered, maxDepth)
            return
          }

          // Check for duplicate project codes across ALL discovered projects
          // This catches worktrees and clones that have the same code but different paths
          // IMPORTANT: Must check ALL configs, not just those without IDs
          if (config.project.code) {
            if (!validateNoDuplicateByCodeInDiscovery(config.project.code, discovered)) {
              const idInfo = config.project.id ? ` (has ID: ${config.project.id})` : ' (no ID in config)'
              logQuiet(this.quiet, `Ignoring duplicate project ${directoryName} with code "${config.project.code}"${idInfo}`)
              return // Skip duplicate
            }
          }

          // Store discovery config for deferred Project construction
          discovered.push({
            config,
            projectPath: dirPath,
            configPath,
          })
        }
      }

      this.scanSubdirectories(dirPath, discovered, maxDepth)
    }
    catch {
      // Silently skip directories we can't read
    }
  }

  private scanSubdirectories(dirPath: string, discovered: DiscoveryConfig[], maxDepth: number): void {
    const entries = readDirectory(dirPath)
    for (const entry of entries) {
      if (isScannedDirectory(entry)) {
        this.scanDirectoryForConfigs(joinPaths(dirPath, entry.name), discovered, maxDepth - 1)
      }
    }
  }
}
