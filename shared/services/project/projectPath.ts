import { realpathSync } from 'node:fs'
import path from 'node:path'

/** Real path used to compare project locations; falls back to the resolved path when it does not exist. */
export function normalizeProjectPath(inputPath: string): string {
  try {
    return realpathSync(path.resolve(inputPath))
  }
  catch {
    return path.resolve(inputPath)
  }
}

/** Segments from `basePath` to `candidatePath`, or null when the candidate is not inside it. Both paths must already be normalized. */
export function relativeSegments(basePath: string, candidatePath: string): string[] | null {
  const relativePath = path.relative(basePath, candidatePath)
  if (relativePath === '')
    return []
  if (relativePath.startsWith('..') || path.isAbsolute(relativePath))
    return null
  return relativePath.split(path.sep)
}

export function isPathWithinProject(candidatePath: string, projectPath: string): boolean {
  return relativeSegments(normalizeProjectPath(projectPath), normalizeProjectPath(candidatePath)) !== null
}
