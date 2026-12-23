import type { Project } from '../../models/Project.js'
import type { RegistryData } from './types.js'
import { ProjectRegistryReadFileSchema } from '@mdt/domain-contracts'
import { DEFAULTS, getDefaultPaths } from '../../utils/constants.js'
import {
  createDirectory,
  directoryExists,
  listFiles,
  readFile,
  writeFileAtomic,
} from '../../utils/file-utils.js'
import { inspectGitWorktree } from '../../utils/git-worktree.js'
import { logQuiet } from '../../utils/logger.js'
import {
  buildRegistryFilePath,
  joinPaths,
} from '../../utils/path-resolver.js'
import { parseToml, stringify } from '../../utils/toml.js'
import { ServiceError } from '../ServiceError.js'

/** The error every registry write path reports for a linked Git worktree path. */
export function linkedWorktreeRegistrationError(projectPath: string, canonicalProjectPath?: string): ServiceError {
  const hint = canonicalProjectPath ? ` Register the canonical checkout instead: ${canonicalProjectPath}` : ''
  return ServiceError.validationError(
    `Path is a linked git worktree and cannot be a registered project: ${projectPath}.${hint}`,
    { projectPath, canonicalProjectPath, reason: 'LINKED_GIT_WORKTREE' },
  )
}

/**
 * Utility class for handling project registry operations
 * Extracted from ProjectDiscoveryService to reduce file size
 */
export class ProjectRegistry {
  private quiet: boolean

  constructor(quiet: boolean = false) {
    this.quiet = quiet
  }

  /** Get the projects directory dynamically (respects process.env.CONFIG_DIR) */
  private get projectsDir(): string {
    return getDefaultPaths().PROJECTS_REGISTRY
  }

  /**
   * Get all registered projects from the global registry
   * Returns minimal metadata for each registered project
   */
  getRegisteredProjects(): Array<{ file: string, data: RegistryData }> {
    const registered: Array<{ file: string, data: RegistryData }> = []

    try {
      if (!directoryExists(this.projectsDir)) {
        return []
      }

      const files = this.listRegistryFiles()

      for (const file of files) {
        try {
          const registryPath = joinPaths(this.projectsDir, file)
          const content = this.readRegistryFile(registryPath)
          const registryData = this.parseRegistryContent(content)

          registered.push({ file, data: registryData })
        }
        catch (error) {
          logQuiet(this.quiet, `Error parsing registry file ${file}:`, error)
        }
      }
    }
    catch (error) {
      logQuiet(this.quiet, 'Error reading registry directory:', error)
    }

    return registered
  }

  /**
   * Register a project in the global registry
   * Strategy 1 (Global-Only): Store full project details in global registry when no local config exists
   * Strategy 2 (Project-First): Store minimal reference: path for discovery, metadata for tracking
   * Complete definition remains in local config for Project-First strategy
   */
  registerProject(project: Project, documentDiscoverySettings?: {
    paths?: string[]
    maxDepth?: number
  }): void {
    // Project identity belongs to the canonical checkout: a linked worktree
    // must never replace the canonical path under the same project id.
    const checkout = inspectGitWorktree(project.project.path)
    if (checkout?.isLinkedWorktree)
      throw linkedWorktreeRegistrationError(project.project.path, checkout.canonicalProjectPath)

    try {
      // Ensure projects directory exists
      if (!directoryExists(this.projectsDir)) {
        createDirectory(this.projectsDir)
      }

      const projectFile = buildRegistryFilePath(this.projectsDir, project.id)

      // Determine if this is a global-only project by checking if there's no local config
      // Global-only projects have no configFile (empty string)
      const isGlobalOnly = project.project.configFile === ''

      let projectData: RegistryData

      if (isGlobalOnly) {
        // Strategy 1: Global-Only - Store complete project definition in global registry
        projectData = {
          project: {
            name: project.project.name,
            code: project.project.code,
            id: project.project.id,
            path: project.project.path,
            ticketsPath: project.project.ticketsPath || DEFAULTS.TICKETS_PATH,
            description: project.project.description || '',
            active: project.project.active,
            dateRegistered: project.metadata.dateRegistered,
            document: {
              paths: documentDiscoverySettings?.paths || [],
              excludeFolders: [],
              maxDepth: documentDiscoverySettings?.maxDepth || 3,
            },
          },
          metadata: {
            dateRegistered: project.metadata.dateRegistered,
            lastAccessed: new Date().toISOString().split('T')[0],
            version: project.metadata.version,
            globalOnly: true,
          },
        }
        logQuiet(this.quiet, `Registered project ${project.id} in global registry (global-only mode)`)
      }
      else {
        // Strategy 2: Project-First - Store minimal reference in global registry
        // Complete definition stays in local config for portability and team collaboration
        projectData = {
          project: {
            path: project.project.path, // Only store path for discovery
            active: project.project.active,
          },
          metadata: {
            dateRegistered: project.metadata.dateRegistered,
            lastAccessed: new Date().toISOString().split('T')[0],
            version: project.metadata.version,
          },
        }
        logQuiet(this.quiet, `Registered project ${project.id} in global registry (minimal reference)`)
      }

      const tomlContent = stringify(projectData)
      writeFileAtomic(projectFile, tomlContent)
    }
    catch (error) {
      logQuiet(this.quiet, 'Error registering project:', error)
      throw error
    }
  }

  /**
   * List all TOML files in the registry directory
   */
  private listRegistryFiles(): string[] {
    return listFiles(this.projectsDir, (file: string) => file.endsWith('.toml'))
  }

  /**
   * Read a registry file safely
   */
  private readRegistryFile(filePath: string): string {
    return readFile(filePath)
  }

  /**
   * Parse TOML content from registry file
   */
  private parseRegistryContent(content: string): RegistryData {
    return ProjectRegistryReadFileSchema.parse(parseToml(content))
  }
}
