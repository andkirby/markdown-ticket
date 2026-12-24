/**
 * macOS delivers events to at most 512 FSEvents streams per process. Watchers
 * created in one burst past that limit must still report changes.
 */
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PathWatcherService } from '../services/fileWatcher/PathWatcherService.js'

const PROJECTS = 600

async function until(condition: () => boolean, timeoutMs: number): Promise<void> {
  const end = Date.now() + timeoutMs
  while (!condition() && Date.now() < end)
    await new Promise(resolve => setTimeout(resolve, 50))
}

describe('many watchers created at once', () => {
  let root: string
  let service: PathWatcherService

  beforeEach(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'mdt-watch-burst-')))
    service = new PathWatcherService()
  })

  afterEach(async () => {
    await service.stop()
    rmSync(root, { recursive: true, force: true })
  }, 60_000)

  it('every project reports a new ticket', async () => {
    const projects = Array.from({ length: PROJECTS }, (_, index) => {
      const projectRoot = join(root, `p${index}`)
      const tickets = join(projectRoot, 'docs', 'CRs')
      mkdirSync(tickets, { recursive: true })
      return { id: `p${index}`, path: tickets, projectRoot }
    })
    const ready = new Set<string>()
    const changed = new Set<string>()
    service.on('ready', ({ projectId }: { projectId: string }) => ready.add(projectId))
    service.on('file-change', ({ projectId }: { projectId: string }) => changed.add(projectId))

    service.initMultiProjectWatcher(projects)
    await until(() => ready.size === PROJECTS, 30_000)
    expect(ready.size).toBe(PROJECTS)
    for (const project of projects)
      writeFileSync(join(project.path, 'ABC-001-new.md'), '# New\n')
    await until(() => changed.size === PROJECTS, 20_000)

    expect(projects.filter(project => !changed.has(project.id)).map(project => project.id)).toEqual([])
  }, 90_000)
})
