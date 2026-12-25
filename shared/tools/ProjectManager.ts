import type {
  UpdateProjectInput as ContractUpdateProjectInput,
  RegisterProjectInput,
} from '@mdt/domain-contracts'
import type { Project } from '../models/Project.js'
import * as fs from 'node:fs'
import * as path from 'node:path'
import { ProjectConfigLoader } from '../services/project/ProjectConfigLoader.js'
import { normalizeProjectPath } from '../services/project/projectPath.js'
import { linkedWorktreeRegistrationError } from '../services/project/ProjectRegistry.js'
import { discoveryScanDepth } from '../services/project/ProjectScanner.js'
import { ProjectService } from '../services/ProjectService.js'
import { ServiceError } from '../services/ServiceError.js'
import { CONFIG_FILES, DEFAULTS } from '../utils/constants.js'
import { inspectGitWorktree, isRegistrationBlockingWorktree } from '../utils/git-worktree.js'
import { calculatePathDepth, isPathWithinSearchPaths } from '../utils/path-resolver.js'
import { projectIdForDirectory } from '../utils/project-validation-helpers.js'
import { ensureProjectGitignore } from './projectGitignore.js'
import { ProjectValidator } from './ProjectValidator.node.js'

/**
 * Project update input
 */
type ProjectUpdateFields = Pick<ContractUpdateProjectInput, 'name' | 'description' | 'repository' | 'active'>
export type ProjectUpdateInput = Partial<ProjectUpdateFields>

/**
 * Project creation input
 */
export type ProjectCreateInput = RegisterProjectInput

/**
 * Project manager with validation
 * Wraps ProjectService with validation and business logic
 */
export class ProjectManager {
  private projectService: ProjectService
  private configLoader: ProjectConfigLoader

  constructor(quiet: boolean = false) {
    this.projectService = new ProjectService(quiet)
    this.configLoader = new ProjectConfigLoader(quiet)
  }

  /**
   * Create new project with three-strategy architecture support.
   *
   * With `reinitialize`, running it again for a project that has a local config
   * refreshes that config, the counter file and the managed .gitignore block
   * instead of failing. Neither mode changes the code or tickets path of an
   * existing project: its tickets are named and located by them.
   */
  async createProject(input: ProjectCreateInput, options: { reinitialize?: boolean } = {}): Promise<Project> {
    // Validate name
    const nameResult = ProjectValidator.validateName(input.name)
    if (!nameResult.valid) {
      throw ServiceError.validationError(nameResult.error!)
    }
    const name = nameResult.normalized!

    // Validate path (require existence unless createProjectPath flag is set)
    const pathResult = ProjectValidator.validatePath(input.path, {
      mustExist: !input.createProjectPath,
    })
    if (!pathResult.valid) {
      throw ServiceError.validationError(pathResult.error!)
    }
    const projectPath = pathResult.normalized!
    const localProject = this.configLoader.peekProjectConfig(projectPath)?.project
    const localConfigFile = path.join(projectPath, CONFIG_FILES.PROJECT_CONFIG)
    if (!input.globalOnly && !localProject && fs.existsSync(localConfigFile)) {
      throw ServiceError.validationError(
        `${localConfigFile} exists but is not a valid project config, so its code and tickets path cannot be kept. Correct or remove the file first.`,
      )
    }

    // Validate, keep or generate code
    let code: string
    if (input.code) {
      const codeResult = ProjectValidator.validateCode(input.code)
      if (!codeResult.valid) {
        throw ServiceError.validationError(codeResult.error!)
      }
      code = codeResult.normalized!
    }
    else {
      code = localProject?.code ?? ProjectValidator.generateCodeFromName(name)
    }

    // Project identity belongs to the main checkout (MDT-300 AC-11); a
    // worktree of a bare repository has none and may host the project.
    const checkout = inspectGitWorktree(projectPath)
    if (isRegistrationBlockingWorktree(checkout)) {
      throw linkedWorktreeRegistrationError(projectPath, checkout?.canonicalProjectPath)
    }

    // Check for existing projects. A cached list can miss one created moments ago.
    const allProjects = await this.projectService.getAllProjects(true)

    // Check if there's an existing project at the same path
    const existingProjectByPath = allProjects.find(p => normalizeProjectPath(p.project.path) === normalizeProjectPath(projectPath))
    const existingCode = localProject?.code ?? existingProjectByPath?.project.code
    if (existingCode && existingCode.toUpperCase() !== code.toUpperCase()) {
      throw ServiceError.validationError(
        `The project at ${projectPath} already uses the code "${existingCode}", and its tickets are named after it. Use "${existingCode}" instead of "${code}".`,
      )
    }
    // Same code: keep its spelling, because the ticket files use it.
    code = existingCode ?? code
    const isRefresh = Boolean(options.reinitialize && !input.globalOnly && localProject && existingProjectByPath)

    // Check if code is already used by another project, whatever its case
    const existingProjectByCode = allProjects.find(p => p.project.code?.toUpperCase() === code.toUpperCase())
    if (existingProjectByCode && !isRefresh) {
      throw ServiceError.validationError(
        `Project with code "${code}" already exists. To modify this project, use the update command: npm run project:update -- ${code}`,
      )
    }

    let projectId: string

    if (existingProjectByPath) {
      // If there's already a project at this path, we'll update it
      // This happens when a minimal registry entry exists and we're converting to global-only
      projectId = existingProjectByPath.id
    }
    else {
      // The id is the directory name, so discovery accepts it (MDT-300).
      const directoryName = path.basename(projectPath)
      const generatedId = projectIdForDirectory(directoryName)
      if (!generatedId) {
        throw ServiceError.validationError(
          `Directory name "${directoryName}" cannot be used as a project id: use letters, digits, ".", "_" or "-", starting with a letter or digit. Rename the directory first.`,
        )
      }
      projectId = generatedId
      // Nothing is written yet: refuse an id another project already holds.
      this.projectService.assertRegistryEntryAvailable(projectId, projectPath)
      const sameId = allProjects.find(p => p.id.toLowerCase() === projectId)
      if (sameId) {
        throw ServiceError.validationError(
          `Project id "${projectId}" is already used by project ${sameId.project.code} at ${sameId.project.path}. Rename this directory first.`,
        )
      }
    }

    // Validate description
    const description = input.description || ''
    if (description) {
      const descResult = ProjectValidator.validateDescription(description)
      if (!descResult.valid) {
        throw ServiceError.validationError(descResult.error!)
      }
    }

    // Validate repository
    const repository = input.repository || ''
    if (repository) {
      const repoResult = ProjectValidator.validateRepository(repository)
      if (!repoResult.valid) {
        throw ServiceError.validationError(repoResult.error!)
      }
    }

    // Validate tickets path if provided
    let ticketsPath: string | undefined
    if (input.ticketsPath) {
      const ticketsPathResult = ProjectValidator.validateTicketsPath(input.ticketsPath)
      if (!ticketsPathResult.valid) {
        throw ServiceError.validationError(ticketsPathResult.error!)
      }
      ticketsPath = ticketsPathResult.normalized!
    }
    const existingTicketsPath = localProject && (localProject.ticketsPath || DEFAULTS.TICKETS_PATH)
    if (existingTicketsPath && ticketsPath && path.resolve(projectPath, ticketsPath) !== path.resolve(projectPath, existingTicketsPath)) {
      throw ServiceError.validationError(
        `The project at ${projectPath} already keeps its tickets in "${existingTicketsPath}". Leave the tickets path out, or move the tickets and change ticketsPath in ${CONFIG_FILES.PROJECT_CONFIG}.`,
      )
    }
    // The same folder spelled differently (e.g. absolute): keep the configured spelling.
    ticketsPath = existingTicketsPath || ticketsPath

    // Validate an existing local file before directory/registry/counter writes.
    if (!input.globalOnly) {
      this.projectService.assertLocalConfigWritable(projectPath)
    }

    // Create project directory if needed (if createProjectPath flag is set)
    if (input.createProjectPath && !input.globalOnly && !fs.existsSync(projectPath)) {
      fs.mkdirSync(projectPath, { recursive: true })
    }
    else if (!input.globalOnly && !fs.existsSync(projectPath) && !input.createProjectPath) {
      throw ServiceError.validationError(`Project path does not exist: ${projectPath}. Use --create-project-path flag to auto-create.`)
    }

    // Determine if this should be an auto-discovery project
    // Auto-discovery projects are NOT registered in the global registry
    let isAutoDiscovery = false
    if (!input.globalOnly) {
      // Check if project path is within configured search paths and depth
      const globalConfig = this.projectService.getGlobalConfig()
      if (globalConfig.discovery?.autoDiscover && globalConfig.discovery.searchPaths) {
        const isWithinSearchPaths = isPathWithinSearchPaths(projectPath, globalConfig.discovery.searchPaths)
        if (isWithinSearchPaths) {
          // Same depth rule as the scan: depth 0 is the search path itself, and
          // the scan visits discoveryScanDepth() levels (MDT-300 AC-13).
          const scanDepth = discoveryScanDepth(globalConfig.discovery)
          for (const searchPath of globalConfig.discovery.searchPaths) {
            const depth = calculatePathDepth(projectPath, searchPath)
            if (depth >= 0 && depth < scanDepth) {
              isAutoDiscovery = true
              break
            }
          }
        }
      }
    }

    // Build Project object with complete configuration matching Web UI template
    const project: Project = {
      id: projectId,
      project: {
        id: projectId,
        name,
        code,
        path: projectPath,
        configFile: input.globalOnly ? '' : path.join(projectPath, CONFIG_FILES.PROJECT_CONFIG),
        active: localProject?.active !== false,
        description: description || localProject?.description || '',
        repository: repository || localProject?.repository || '',
        startNumber: 1,
        counterFile: localProject?.counterFile || CONFIG_FILES.COUNTER_FILE,
        ticketsPath: ticketsPath || DEFAULTS.TICKETS_PATH,
      },
      metadata: {
        dateRegistered: new Date().toISOString().split('T')[0],
        lastAccessed: new Date().toISOString().split('T')[0],
        version: '1.0.0',
      },
      autoDiscovered: isAutoDiscovery,
    }

    // Register project in global registry only if NOT auto-discovery; a refresh keeps the entry as it is
    if (!isAutoDiscovery && !isRefresh) {
      // For global-only projects, pass document discovery settings
      const documentDiscoverySettings = input.globalOnly
        ? {
            paths: input.documentPaths,
            maxDepth: input.maxDepth,
          }
        : undefined

      this.projectService.registerProject(project, documentDiscoverySettings)
    }

    // Create local config based on strategy
    if (!input.globalOnly) {
      // Strategy 2: Project-First Mode (default) - Create local config
      // Strategy 3: Auto-Discovery Mode - Also creates local config
      this.projectService.createOrUpdateLocalConfig(
        projectId,
        projectPath,
        name,
        code,
        description,
        repository,
        false, // not global-only
        ticketsPath, // pass the validated tickets path
      )

      // Create counter file
      const counterFile = path.join(projectPath, localProject?.counterFile || CONFIG_FILES.COUNTER_FILE)
      if (!fs.existsSync(counterFile)) {
        fs.mkdirSync(path.dirname(counterFile), { recursive: true })
        fs.writeFileSync(counterFile, '1', 'utf8')
      }

      // Ensure the managed MDT working-state gitignore block (MDT-143 BR-16/C10).
      // Canonical entry list: docs/MDT_WORKING_STATE_FILES.md
      ensureProjectGitignore(projectPath, project.project.ticketsPath, code)
    }
    else {
      // Strategy 1: Global-Only Mode - Skip local config creation
      // Local config would be handled by auto-discovery if needed
    }

    return project
  }

  /**
   * List all projects
   */
  async listProjects(): Promise<Project[]> {
    return this.projectService.getAllProjects()
  }

  /**
   * Get single project
   */
  async getProject(codeOrId: string): Promise<Project> {
    const project = await this.projectService.getProjectByCodeOrId(codeOrId)

    if (!project) {
      throw ServiceError.projectNotFound(codeOrId)
    }

    return project
  }

  /**
   * Update existing project
   */
  async updateProject(codeOrId: string, updates: ProjectUpdateInput): Promise<Project> {
    // Load project first
    const project = await this.getProject(codeOrId)

    // Validate each update field if provided
    const validatedUpdates: ProjectUpdateInput = {}

    if (updates.name !== undefined) {
      const nameResult = ProjectValidator.validateName(updates.name)
      if (!nameResult.valid) {
        throw ServiceError.validationError(nameResult.error!)
      }
      validatedUpdates.name = nameResult.normalized!
    }

    if (updates.description !== undefined) {
      const descResult = ProjectValidator.validateDescription(updates.description)
      if (!descResult.valid) {
        throw ServiceError.validationError(descResult.error!)
      }
      validatedUpdates.description = descResult.normalized!
    }

    if (updates.repository !== undefined) {
      const repoResult = ProjectValidator.validateRepository(updates.repository)
      if (!repoResult.valid) {
        throw ServiceError.validationError(repoResult.error!)
      }
      validatedUpdates.repository = repoResult.normalized!
    }

    if (updates.active !== undefined) {
      validatedUpdates.active = updates.active
    }

    // Update the project at the path it was loaded from (its registry entry may record another one)
    this.projectService.updateVisibleProject(project, validatedUpdates)

    // Return updated project
    return this.getProject(codeOrId)
  }

  /**
   * Delete project
   */
  async deleteProject(codeOrId: string, deleteLocalConfig: boolean = true): Promise<void> {
    // Load project first to verify it exists
    const project = await this.getProject(codeOrId)

    // Delete project (registry entry and/or local config)
    await this.projectService.deleteProject(project, deleteLocalConfig)
  }

  /**
   * Disable project (set active: false)
   */
  async disableProject(codeOrId: string): Promise<Project> {
    // Load project first
    const project = await this.getProject(codeOrId)

    // Check if already inactive
    if (!project.project.active) {
      return project // Already disabled
    }

    // Update to set active: false
    await this.updateProject(codeOrId, { active: false })

    // Return updated project
    return this.getProject(codeOrId)
  }

  /**
   * Enable project (set active: true)
   */
  async enableProject(codeOrId: string): Promise<Project> {
    // Load project first
    const project = await this.getProject(codeOrId)

    // Check if already active
    if (project.project.active) {
      return project // Already enabled
    }

    // Update to set active: true
    await this.updateProject(codeOrId, { active: true })

    // Return updated project
    return this.getProject(codeOrId)
  }
}
