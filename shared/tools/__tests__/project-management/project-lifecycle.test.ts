/** Running init again and deleting a project (v0.35.1). */

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { ProjectManager } from '../../ProjectManager.js'

describe('project init again and project delete', () => {
  const previousConfigDir = process.env.CONFIG_DIR
  let root: string
  let dir: string

  const registry = () => join(root, 'config', 'projects')
  const read = (file: string) => readFileSync(join(dir, file), 'utf8')
  const init = (code: string | undefined, extra: { ticketsPath?: string, name?: string } = {}, reinitialize = true) =>
    new ProjectManager(true).createProject({ name: 'Demo project', code, path: dir, ...extra }, { reinitialize })

  beforeEach(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'mdt-lifecycle-')))
    dir = join(root, 'demo')
    mkdirSync(dir)
    mkdirSync(registry(), { recursive: true })
    process.env.CONFIG_DIR = join(root, 'config')
  })

  afterEach(() => {
    if (previousConfigDir === undefined)
      delete process.env.CONFIG_DIR
    else
      process.env.CONFIG_DIR = previousConfigDir
    rmSync(root, { recursive: true, force: true })
  })

  it.each([true, false])('never changes the code of an existing project (reinitialize: %s)', async (reinitialize) => {
    await init('OLD')
    const before = read('.mdt-config.toml')

    await expect(init('NEW', {}, reinitialize)).rejects.toThrow('already uses the code "OLD"')

    expect(read('.mdt-config.toml')).toBe(before)
    expect(read('.gitignore')).not.toContain('NEW-')
  })

  it('never changes the code of a project that has a config but is not registered', async () => {
    await init('OLD')
    rmSync(join(registry(), 'demo.toml'))

    await expect(init('NEW')).rejects.toThrow('already uses the code "OLD"')
    await expect(init(undefined)).resolves.toMatchObject({ project: { code: 'OLD' } })
    expect(readdirSync(registry())).toEqual(['demo.toml'])
  })

  it('refreshes an existing project and keeps its tickets path, counter and registry entry', async () => {
    await init('OLD', { ticketsPath: 'issues' })
    const entry = readFileSync(join(registry(), 'demo.toml'), 'utf8').replace('active = true', 'active = false')
    writeFileSync(join(registry(), 'demo.toml'), entry)
    writeFileSync(join(dir, '.mdt-next'), '7')

    const project = await init('OLD', { name: 'Renamed' })

    expect(project.project).toMatchObject({ code: 'OLD', name: 'Renamed', ticketsPath: 'issues' })
    expect(read('.mdt-config.toml')).toContain('ticketsPath = "issues"')
    expect(read('.gitignore')).toContain('!issues/OLD-*.md')
    expect(read('.mdt-next')).toBe('7')
    expect(readFileSync(join(registry(), 'demo.toml'), 'utf8')).toBe(entry)
    await expect(init('OLD', { ticketsPath: 'elsewhere' })).rejects.toThrow('already keeps its tickets in "issues"')
  })

  it('still reports an existing project when creating, not reinitializing', async () => {
    await init('OLD')
    await expect(init('OLD', {}, false)).rejects.toThrow('already exists')
  })

  it('refuses a code that another project uses', async () => {
    await init('OLD')
    dir = join(root, 'second')
    mkdirSync(dir)
    await expect(init('OLD')).rejects.toThrow('already exists')
    expect(readdirSync(dir)).toEqual([])
  })

  it('delete removes the registry entry, config and counter, and keeps tickets', async () => {
    await init('OLD')
    const ticket = join(dir, 'docs', 'CRs', 'OLD-001-a.md')
    writeFileSync(ticket, 'ticket')

    await new ProjectManager(true).deleteProject('OLD')

    expect(readdirSync(registry())).toEqual([])
    expect(existsSync(join(dir, '.mdt-config.toml'))).toBe(false)
    expect(existsSync(join(dir, '.mdt-next'))).toBe(false)
    expect(existsSync(ticket)).toBe(true)
    await expect(new ProjectManager(true).getProject('OLD')).rejects.toThrow()
  })
})
