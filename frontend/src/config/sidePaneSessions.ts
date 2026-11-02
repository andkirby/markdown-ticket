import { readStorageString, writeStorageString } from './settingsPreferences'

/**
 * MDT-248 UAT r12 — project-keyed reference reading sessions.
 *
 * Each project owns ONE reference session (browser-tab history + index +
 * per-entry scrolls + last-known titles), restored hidden (pill shows) when
 * the viewer reopens that project. Keys are the owning project id; entry
 * paths are that project's canonical relative paths, so identity is always
 * project + path (C8) and equal paths in two projects never collide.
 *
 * Obsolescence control: at most MAX_REFERENCE_HISTORY_ENTRIES entries per
 * project, oldest evicted first; the current index is adjusted and evicted
 * scroll/title keys are pruned on every save.
 *
 * DROP policy (BR-1.19/Edge-5): the r7 per-ticket store
 * (`mdt-settings-ticket-side-pane-sessions`) is legacy — it is never read,
 * migrated, or reinterpreted. First r12 use starts every project empty.
 * This store is versioned; anything not matching the version/shape is
 * ignored.
 */
const SESSIONS_KEY_V2 = 'mdt-settings-side-pane-reference-sessions-v2'

export const MAX_REFERENCE_HISTORY_ENTRIES = 50
const STORE_VERSION = 2

export interface ProjectReferenceSnapshot {
  hist: string[]
  hi: number
  scrolls: Record<string, number>
  titles: Record<string, string>
  updatedAt: number
}

function isValidSnapshot(value: unknown): value is ProjectReferenceSnapshot {
  if (typeof value !== 'object' || value === null)
    return false
  const r = value as Partial<ProjectReferenceSnapshot>
  return Array.isArray(r.hist)
    && r.hist.length > 0
    && r.hist.every(p => typeof p === 'string')
    && typeof r.hi === 'number'
    && Number.isInteger(r.hi)
    && r.hi >= 0
    && r.hi < r.hist.length
    && typeof r.scrolls === 'object'
    && r.scrolls !== null
    && typeof r.titles === 'object'
    && r.titles !== null
    && typeof r.updatedAt === 'number'
}

function readStore(): Record<string, ProjectReferenceSnapshot> {
  let parsed: unknown
  try {
    parsed = JSON.parse(readStorageString(SESSIONS_KEY_V2, ''))
  }
  catch {
    return {}
  }
  if (typeof parsed !== 'object' || parsed === null)
    return {}
  const store = parsed as { version?: unknown, projects?: unknown }
  if (store.version !== STORE_VERSION || typeof store.projects !== 'object' || store.projects === null)
    return {}
  const projects: Record<string, ProjectReferenceSnapshot> = {}
  for (const [projectId, snapshot] of Object.entries(store.projects)) {
    if (projectId && isValidSnapshot(snapshot))
      projects[projectId] = snapshot
  }
  return projects
}

function writeStore(projects: Record<string, ProjectReferenceSnapshot>): void {
  writeStorageString(SESSIONS_KEY_V2, JSON.stringify({ version: STORE_VERSION, projects }))
}

/** This project's persisted reference session, or null when none is valid. */
export function loadProjectReferenceSession(projectId: string): ProjectReferenceSnapshot | null {
  if (!projectId)
    return null
  return readStore()[projectId] ?? null
}

/** Upsert this project's session, capped at MAX_REFERENCE_HISTORY_ENTRIES (oldest evicted). */
export function saveProjectReferenceSession(projectId: string, snapshot: ProjectReferenceSnapshot): void {
  if (!projectId)
    return
  const projects = readStore()
  if (snapshot.hist.length === 0) {
    delete projects[projectId]
    writeStore(projects)
    return
  }
  const overflow = Math.max(0, snapshot.hist.length - MAX_REFERENCE_HISTORY_ENTRIES)
  const hist = overflow > 0 ? snapshot.hist.slice(overflow) : snapshot.hist
  // Deep-back positions can land inside the evicted range; clamp to the
  // oldest survivor so the index always stays valid.
  const hi = overflow > 0 ? Math.max(0, snapshot.hi - overflow) : snapshot.hi
  const live = new Set(hist)
  projects[projectId] = {
    hist,
    hi,
    // Forward-stack truncation/eviction drops entries; their scroll/title
    // keys go too.
    scrolls: Object.fromEntries(Object.entries(snapshot.scrolls).filter(([p]) => live.has(p))),
    titles: Object.fromEntries(Object.entries(snapshot.titles).filter(([p]) => live.has(p))),
    updatedAt: Date.now(),
  }
  writeStore(projects)
}

/** Forget this project's reference session (pane × discard). */
export function clearProjectReferenceSession(projectId: string): void {
  if (!projectId)
    return
  const projects = readStore()
  if (!(projectId in projects))
    return
  delete projects[projectId]
  writeStore(projects)
}
