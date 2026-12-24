import type { GlobalConfig as DomainGlobalConfig, ProjectRegistryReadFile as DomainRegistryData } from '@mdt/domain-contracts'
import type { Project, ProjectConfig } from '../../models/Project.js'
import type { Ticket } from '../../models/Ticket.js'
import type { ProjectDocumentEffectiveConfig, ProjectDocumentPatchInput } from './ProjectDocumentPatch.js'

export type GlobalConfig = DomainGlobalConfig

export const ProjectConfigurationMode = {
  GLOBAL_ONLY: 'global-only',
  PROJECT_FIRST: 'project-first',
  AUTO_DISCOVERY: 'auto-discovery',
} as const

export type ProjectConfigurationModeValue = typeof ProjectConfigurationMode[keyof typeof ProjectConfigurationMode]

export type ProjectUpdateFields = Partial<Pick<ProjectConfig['project'], 'name' | 'description' | 'repository' | 'active' | 'ticketsPath'>>

export interface ProjectWriteReference {
  projectId: string
  projectPath: string
  mode: ProjectConfigurationModeValue
  registryPath?: string
  localConfigPath?: string
  writeTargets: string[]
}

export interface ReadResult<TData, TContext = undefined> {
  data: TData
  context?: TContext
}

export interface WriteResult<TNormalizedInput> {
  target: {
    projectId: string
    projectCode: string
    ticketKey?: string
  }
  normalizedInputs: TNormalizedInput
  changedFields: string[]
  path: string
}

export interface ResolveCurrentProjectRequest {
  cwd?: string
}

export interface ResolveCurrentProjectFoundContext {
  detectedFrom: string
  outOfDiscoveryRange?: boolean
  /** The detected project is a linked Git worktree; it was not registered (MDT-300 AC-11). */
  linkedWorktree?: boolean
  /** The worktree's counterpart in the main checkout, when Git metadata names one. */
  canonicalProjectPath?: string
  /** The project was not registered: its id's registry entry belongs to another project that still exists. */
  registryEntryInUse?: boolean
}

export interface ResolveCurrentProjectNoneContext {
  none: true
  searchedFrom: string
}

export type ResolveCurrentProjectResult
  = | ReadResult<Project, ResolveCurrentProjectFoundContext>
    | ReadResult<null, ResolveCurrentProjectNoneContext>

export interface GetProjectRequest {
  projectRef: string
}

export interface ListProjectsRequest {
  includeInactive?: boolean
}

/** Project cache structure */
export interface ProjectCache {
  projects: Project[] | null
  timestamp: number
  ttl: number
}

/** Project discovery service - handles scanning and registry */
export interface IProjectDiscoveryService {
  getRegisteredProjects: () => Project[]
  /** `scanDepth`: directory levels scanned, the search path counting as 1; see discoveryScanDepth. */
  autoDiscoverProjects: (searchPaths: string[], scanDepth?: number) => Project[]
  /** False when autoDiscoverProjects(searchPaths, scanDepth) cannot return the project at this path; true when only a scan can tell. */
  mayDiscoverProjectAt?: (searchPaths: string[], projectPath: string, scanDepth?: number) => boolean
  /** False when autoDiscoverProjects(searchPaths, scanDepth) cannot return a project containing this path; true when only a scan can tell. */
  mayDiscoverProjectContaining?: (searchPaths: string[], cwd: string, scanDepth?: number) => boolean
  registerProject: (project: Project, documentDiscoverySettings?: {
    paths?: string[]
    maxDepth?: number
  }) => void
  /** Remove the registry entry a project was loaded from. */
  unregisterProject?: (registryFile: string) => void
  /** Another project's registry entry that registering `projectPath` under `projectId` would replace; null when there is none. */
  findRegistryEntryInUse?: (projectId: string, projectPath: string) => { registryFile: string, recordedPath: string | null } | null
  // Additional methods from original ProjectService that weren't extracted:
  deleteProject?: (projectId: string, deleteLocalConfig?: boolean) => Promise<void>
  getProjectByCodeOrId?: (codeOrId: string) => Promise<Project | null>
  getProjectCRs?: (project: Project) => Promise<Ticket[]>
}

/** Project configuration service - handles local and global configs */
export interface IProjectConfigService {
  assertLocalConfigWritable?: (projectPath: string) => void
  getGlobalConfig: () => GlobalConfig
  getProjectConfig: (projectPath: string) => ProjectConfig | null
  createOrUpdateLocalConfig: (
    projectId: string,
    projectPath: string,
    name: string,
    code: string,
    description?: string,
    repository?: string,
    globalOnly?: boolean,
    ticketsPath?: string,
  ) => void
  updateProject: (
    projectId: string,
    updates: ProjectUpdateFields,
    loadedProjectPath?: string,
  ) => void
  updateProjectByPath: (
    projectId: string,
    projectPath: string,
    updates: ProjectUpdateFields,
  ) => void
  resolveProjectWriteReference?: (projectId: string, loadedProjectPath?: string) => ProjectWriteReference
  resolveProjectWriteReferenceByPath?: (projectId: string, projectPath: string) => ProjectWriteReference
  configureDocuments: (projectId: string, documentPaths: string[]) => Promise<void>
  configureDocumentsByPath: (projectId: string, projectPath: string, documentPaths: string[]) => Promise<void>
  /** MDT-168: typed project-document patch (validates full candidate, atomic write). */
  applyDocumentPatchByPath?: (
    projectId: string,
    projectPath: string,
    patch: ProjectDocumentPatchInput,
  ) => Promise<ProjectDocumentEffectiveConfig>
}

/** Project cache service - handles caching for performance */
export interface IProjectCacheService {
  getAllProjects: (bypassCache?: boolean) => Promise<Project[]>
  getAllProjectsFromCache: () => Promise<Project[] | null>
  clearCache: () => void
  isCacheValid: () => boolean
  getCacheAge: () => number
  setCacheTTL: (ttl: number) => void
  setCachedProjects: (projects: Project[]) => void
}

/** Project file system service - handles file operations */
export interface IProjectFileSystemService {
  getSystemDirectories: (path?: string) => Promise<{
    currentPath: string
    parentPath: string
    directories: Array<{ name: string, path: string, isDirectory: boolean }>
  }>
  checkDirectoryExists: (dirPath: string) => Promise<{ exists: boolean }>
}

/** Combined project service interface */
export interface IProjectService extends
  IProjectDiscoveryService,
  IProjectConfigService,
  IProjectCacheService,
  IProjectFileSystemService {}

/** Registry data structure */
export type RegistryData = DomainRegistryData

/**
 * Discovery configuration result from project scanning
 * Contains the raw data needed to construct a Project without building it
 */
export interface DiscoveryConfig {
  config: ProjectConfig
  projectPath: string
  configPath: string
}
