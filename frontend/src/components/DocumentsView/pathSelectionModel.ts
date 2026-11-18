/** Existing config response compatibility, projected into the picker draft only. */
interface ConfigResponse {
  config?: { project?: { ticketsPath?: string, path?: string, document?: DocumentConfiguration }, document?: DocumentConfiguration }
  project?: { project?: { ticketsPath?: string, path?: string } }
}
interface DocumentConfiguration { paths?: string[], maxDepth?: number, excludeFolders?: string[] }

export interface DocumentSelectionPatch {
  paths: string[]
  excludeFolders?: string[]
  maxDepth?: number
}

export function collectAncestorPaths(paths: Iterable<string>): string[] {
  const ancestors = new Set<string>()
  for (const path of paths) {
    const normalized = path.replace(/\/+$/, '')
    if (!normalized || normalized === './')
      continue
    const parts = normalized.split('/')
    for (let index = 1; index < parts.length; index += 1)
      ancestors.add(parts.slice(0, index).join('/'))
  }
  return Array.from(ancestors)
}

export function readPathSelection(data: ConfigResponse) {
  const document = data.config?.project?.document
  const legacy = data.config?.document
  const paths = document?.paths || legacy?.paths || []
  const maxDepth = document?.maxDepth ?? legacy?.maxDepth
  const configuredTicketsPath = data.config?.project?.ticketsPath ?? data.project?.project?.ticketsPath ?? data.project?.project?.path ?? data.config?.project?.path
  return {
    selectedPaths: new Set(paths),
    expandedPaths: new Set(collectAncestorPaths(paths)),
    maxDepth: typeof maxDepth === 'number' ? maxDepth : 5,
    ticketsPath: typeof configuredTicketsPath === 'string' && configuredTicketsPath.trim() ? configuredTicketsPath : 'docs/CRs',
    excludeFoldersText: (document?.excludeFolders ?? legacy?.excludeFolders ?? []).filter(folder => folder !== configuredTicketsPath && folder !== 'docs/CRs').join(', '),
  }
}

export function createDocumentSelectionPatch(paths: Set<string>, maxDepth: number, excludes: string): DocumentSelectionPatch {
  return { paths: Array.from(paths), maxDepth, excludeFolders: excludes.split(/[,\s]+/u).map(folder => folder.trim()).filter(Boolean) }
}
