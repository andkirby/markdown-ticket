/**
 * Test Project Builder - Creates project structure for testing
 *
 * Extracted from ProjectFactory to provide focused project structure creation
 * with directory creation and configuration file management.
 */

import type { Project } from '../../models/Project.js'
import type { ProjectConfig, ProjectData } from '../project-factory-types.js'
import { randomInt } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ProjectConfigService } from '../../services/project/ProjectConfigService.js'
import { ProjectRegistry } from '../../services/project/ProjectRegistry.js'
import { withRetry } from '../utils/retry-helper.js'

const CODE_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const CODE_CLAIM_ATTEMPTS = 1000

/** Error class for TestProjectBuilder operations */
export class TestProjectBuilderError extends Error {
  constructor(
    message: string,
    public readonly cause?: Error,
  ) {
    super(message)
    this.name = 'TestProjectBuilderError'
  }
}

/**
 * Claim a fresh `T` + four-letter project code in `projectsDir`. The code's
 * project directory is created here without `recursive`, so mkdir fails with
 * EEXIST when it already exists, including one that another worker sharing
 * this projects dir just created. A code is therefore never handed out
 * twice, within a process or across processes.
 */
export function claimProjectCode(projectsDir: string): string {
  mkdirSync(projectsDir, { recursive: true })
  for (let attempt = 0; attempt < CODE_CLAIM_ATTEMPTS; attempt++) {
    const code = `T${Array.from({ length: 4 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')}`
    try {
      mkdirSync(join(projectsDir, code))
      return code
    }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST')
        throw error
    }
  }
  throw new TestProjectBuilderError(`No free project code in ${projectsDir} after ${CODE_CLAIM_ATTEMPTS} attempts`)
}

/** Builder for creating test project structures */
export class TestProjectBuilder {
  private projectsDir: string
  private registry: ProjectRegistry
  private configService: ProjectConfigService

  constructor(projectsDir: string) {
    this.projectsDir = projectsDir
    this.registry = new ProjectRegistry(true)
    this.configService = new ProjectConfigService(true)
  }

  /** Create a test project with default configuration */
  async createProject(projectCode: string, config: ProjectConfig = {}): Promise<ProjectData> {
    const projectName = config.name || `Test Project ${projectCode}`
    const finalConfig: ProjectConfig = {
      description: 'Test project for E2E testing',
      ticketsPath: 'docs/CRs',
      repository: 'test-repo',
      documentPaths: ['docs'],
      excludeFolders: ['node_modules', '.git', 'dist'],
      ...config,
      code: projectCode,
    }
    const projectPath = await this.createProjectStructure(projectCode, projectName, finalConfig)
    return { key: projectCode, path: projectPath, config: finalConfig }
  }

  /** Claim a fresh project code in this builder's projects dir (see claimProjectCode). */
  generateUniqueProjectCode(): string {
    return claimProjectCode(this.projectsDir)
  }

  /** Create the project directory structure and configuration files */
  private async createProjectStructure(projectCode: string, projectName: string, config: ProjectConfig = {}): Promise<string> {
    const projectPath = join(this.projectsDir, projectCode)
    try {
      if (!existsSync(projectPath)) {
        await withRetry(async () => mkdirSync(projectPath, { recursive: true }), { logContext: `TestProjectBuilder.createProjectDir(${projectCode})` })
      }
      const docsPath = join(projectPath, 'docs')
      if (!existsSync(docsPath)) {
        await withRetry(async () => mkdirSync(docsPath, { recursive: true }), { logContext: `TestProjectBuilder.createDocsDir(${projectCode})` })
      }
      const crsPath = join(projectPath, config.ticketsPath || 'docs/CRs')
      if (!existsSync(crsPath)) {
        await withRetry(async () => mkdirSync(crsPath, { recursive: true }), { logContext: `TestProjectBuilder.createCRsDir(${projectCode})` })
      }
      await this.createProjectFiles(projectPath, projectCode, projectName, config, crsPath)
      return projectPath
    }
    catch (error) {
      throw new TestProjectBuilderError(
        `Failed to create project structure for ${projectCode}: ${error instanceof Error ? error.message : String(error)}`,
        error instanceof Error ? error : undefined,
      )
    }
  }

  /** Create project configuration files using shared services */
  private async createProjectFiles(projectPath: string, projectCode: string, projectName: string, config: ProjectConfig, crsPath: string): Promise<void> {
    const retryableErrors = ['EACCES', 'ENOENT', 'EEXIST', 'EBUSY', 'EMFILE', 'ENFILE', 'EIO']
    await withRetry(async () => writeFileSync(join(projectPath, '.mdt-next'), '1', 'utf8'), { logContext: `TestProjectBuilder.createNextFile(${projectCode})`, retryableErrors })
    await withRetry(async () => writeFileSync(join(crsPath, '.gitkeep'), '', 'utf8'), { logContext: `TestProjectBuilder.createGitkeep(${projectCode})`, retryableErrors })

    this.configService.createOrUpdateLocalConfig(projectCode, projectPath, projectName, projectCode, config.description, config.repository, false, config.ticketsPath)

    const project: Project = {
      id: projectCode,
      project: { id: projectCode, name: projectName, code: projectCode, path: projectPath, configFile: join(projectPath, '.mdt-config.toml'), active: true, description: config.description || 'Test project', repository: config.repository || 'test-repo', ticketsPath: config.ticketsPath || 'docs/CRs' },
      metadata: { dateRegistered: new Date().toISOString().split('T')[0], lastAccessed: new Date().toISOString().split('T')[0], version: '1.0.0' },
      document: { paths: config.documentPaths || ['docs'], excludeFolders: config.excludeFolders || ['node_modules', '.git', 'dist'] },
    }

    this.registry.registerProject(project, { paths: config.documentPaths || ['docs'], maxDepth: 3 })
    if (config.documentPaths && config.documentPaths.length > 0) {
      await this.configService.configureDocuments(projectCode, config.documentPaths)
    }
  }
}
