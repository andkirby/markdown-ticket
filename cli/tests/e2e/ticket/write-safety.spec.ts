/**
 * MDT-300 through the CLI: running an interrupted rename again finishes it,
 * and `ticket attr --json` reports retry-later (ticket_write_conflict) apart
 * from fix-by-hand (ticket_write_rejected).
 */

import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { ProjectFactory, TestEnvironment } from '@mdt/shared/test-lib'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { runCli } from '../helpers/cli-runner.js'

describe('ticket write safety through the CLI', () => {
  let testEnv: TestEnvironment
  let projectDir: string
  let ticketKey: string
  let ticketFilePath: string

  beforeEach(async () => {
    testEnv = new TestEnvironment()
    await testEnv.setup()
    const factory = new ProjectFactory(testEnv)
    const project = await factory.createProject('empty', { code: 'SAFE', name: 'Safe writes' })
    projectDir = project.path
    const cr = await factory.createTestCR(project.key, { title: 'Start', type: 'Bug Fix', status: 'Proposed', priority: 'Medium', content: 'Body.' })
    ticketKey = cr.crCode!
    ticketFilePath = cr.filePath!
  })

  afterEach(async () => {
    await testEnv.cleanup()
  })

  const ticketsDir = () => dirname(ticketFilePath)
  const errorOf = (result: { stdout: string, stderr: string }) => (JSON.parse(result.stdout || result.stderr) as { error: { code: string, message: string } }).error

  test('running an interrupted rename again finishes it', async () => {
    // The rename published the retitled file under the new name and stopped before removing the old one.
    const source = readFileSync(ticketFilePath, 'utf8')
    const renamed = join(ticketsDir(), `${ticketKey}-killed-rename.md`)
    writeFileSync(renamed, source.replace(/^# Start$/m, '# Killed rename'))

    const result = await runCli(['ticket', 'rename', ticketKey, 'Killed rename'], { cwd: projectDir })

    expect(result.stderr).not.toContain('ambiguous')
    expect(result.exitCode).toBe(0)
    expect(readdirSync(ticketsDir()).filter(name => name.endsWith('.md'))).toEqual([basename(renamed)])
    expect(readFileSync(renamed, 'utf8')).toContain('# Killed rename')
  })

  test('finishing an interrupted rename in a repository with linked worktrees reports the old file of this checkout', async () => {
    const git = (...args: string[]) => execFileSync('git', ['-C', projectDir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { stdio: 'pipe' })
    git('init', '-q')
    git('add', '.mdt-config.toml')
    git('commit', '-q', '-m', 'init')
    git('worktree', 'add', '-q', '--detach', join(dirname(projectDir), 'linked-checkout'))
    const source = readFileSync(ticketFilePath, 'utf8')
    const renamed = join(ticketsDir(), `${ticketKey}-killed-rename.md`)
    writeFileSync(renamed, source.replace(/^# Start$/m, '# Killed rename'))

    const result = await runCli(['ticket', 'rename', ticketKey, 'Killed rename'], { cwd: projectDir })

    expect(result.stderr).toBe('')
    expect(result.exitCode).toBe(0)
    expect(result.stdout).toContain(basename(ticketFilePath))
    expect(result.stdout).not.toMatch(/main\/|worktrees\//)
    expect(readdirSync(ticketsDir()).filter(name => name.endsWith('.md'))).toEqual([basename(renamed)])
  })

  test('attr --json reports ticket_write_conflict while another writer holds the ticket lock', async () => {
    // A writer on another host or container: its lock is never taken over.
    const lock = `${basename(ticketFilePath)}.0123456789ab-1-12345-abcdef01.lock`
    writeFileSync(join(ticketsDir(), lock), '')
    const before = readFileSync(ticketFilePath, 'utf8')

    const result = await runCli(['ticket', 'attr', ticketKey, 'priority=High', '--json'], { cwd: projectDir })

    expect(result.exitCode).toBe(1)
    expect(errorOf(result)).toMatchObject({ code: 'ticket_write_conflict', message: expect.stringContaining(lock) })
    expect(readFileSync(ticketFilePath, 'utf8')).toBe(before)
  })

  test('attr --json reports ticket_write_rejected for frontmatter that must be fixed by hand', async () => {
    const before = readFileSync(ticketFilePath, 'utf8').replace(/^priority: Medium$/m, 'priority: Medium\ncomponent: api\ncomponent: web')
    writeFileSync(ticketFilePath, before)

    const result = await runCli(['ticket', 'attr', ticketKey, 'priority=High', '--json'], { cwd: projectDir })

    expect(result.exitCode).toBe(1)
    expect(errorOf(result)).toMatchObject({ code: 'ticket_write_rejected', message: expect.stringContaining('repeated key \'component\'') })
    expect(readFileSync(ticketFilePath, 'utf8')).toBe(before)
  })
})
