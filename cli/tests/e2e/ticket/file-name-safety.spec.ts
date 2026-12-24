/**
 * MDT-300 through the CLI: a slug that would place the ticket file outside
 * the tickets directory is rejected (exit 1, invalid_ticket_file_name) by
 * `ticket create` and `ticket rename`, and nothing is written anywhere.
 */

import { readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { ProjectFactory, TestEnvironment } from '@mdt/shared/test-lib'
import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { runCli } from '../helpers/cli-runner.js'

const TRAVERSAL = 'a/../../../../escaped'

describe('ticket file names stay inside the tickets directory', () => {
  let testEnv: TestEnvironment
  let projectDir: string
  let ticketKey: string
  let ticketFilePath: string

  beforeEach(async () => {
    testEnv = new TestEnvironment()
    await testEnv.setup()
    const factory = new ProjectFactory(testEnv)
    const project = await factory.createProject('empty', { code: 'ESC', name: 'Escape' })
    projectDir = project.path
    const cr = await factory.createTestCR(project.key, { title: 'Start', type: 'Bug Fix', status: 'Proposed', priority: 'Medium', content: 'Body.' })
    ticketKey = cr.crCode!
    ticketFilePath = cr.filePath!
  })

  afterEach(async () => {
    await testEnv.cleanup()
  })

  /** Every file under the test's temp directory, relative to it. */
  function allFiles(directory = testEnv.getTempDirectory()): string[] {
    return readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory()
      ? allFiles(join(directory, entry.name))
      : [relative(testEnv.getTempDirectory(), join(directory, entry.name))])
  }

  test('create --slug with a traversal is rejected and creates no file anywhere', async () => {
    const before = allFiles()

    const result = await runCli(['ticket', 'create', '--type=bug', '--title=Esc', `--slug=${TRAVERSAL}`, '--json'], { cwd: projectDir })

    expect(result.exitCode).toBe(1)
    const error = (JSON.parse(result.stdout || result.stderr) as { error: { code: string, message: string } }).error
    expect(error).toMatchObject({ code: 'invalid_ticket_file_name', message: expect.stringContaining('path separator') })
    expect(allFiles()).toEqual(before)
    expect(allFiles().filter(file => file.includes('escaped'))).toEqual([])
  })

  test('rename with a traversal slug is rejected and leaves the source byte-identical', async () => {
    const source = readFileSync(ticketFilePath)
    const before = allFiles()

    const result = await runCli(['ticket', 'rename', ticketKey, 'T', TRAVERSAL], { cwd: projectDir })

    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('cannot be used in a ticket file name: it contains a path separator')
    expect(allFiles()).toEqual(before)
    expect(readdirSync(dirname(ticketFilePath))).toContain(ticketFilePath.split('/').pop()!)
    expect(readFileSync(ticketFilePath)).toEqual(source)
  })

  test('rename uses a slug without a dash, and refuses extra arguments', async () => {
    const before = allFiles()
    const refused = await runCli(['ticket', 'rename', ticketKey, 'New', 'title', 'words'], { cwd: projectDir })
    expect(refused.exitCode).toBe(1)
    expect(refused.stderr).toContain('Unexpected argument \'words\'')
    expect(allFiles()).toEqual(before)

    const renamed = await runCli(['ticket', 'rename', ticketKey, 'New title', 'login'], { cwd: projectDir })
    expect(renamed.exitCode).toBe(0)
    expect(readdirSync(dirname(ticketFilePath))).toContain(`${ticketKey}-login.md`)
  })

  test('create and rename keep accepting a non-ASCII slug', async () => {
    const created = await runCli(['ticket', 'create', '--type=bug', '--title=Größe', '--slug=größe-日本', '--json'], { cwd: projectDir })
    expect(created.exitCode).toBe(0)
    const key = (JSON.parse(created.stdout) as { data: { ticket: { key: string } } }).data.ticket.key
    expect(readdirSync(dirname(ticketFilePath))).toContain(`${key}-größe-日本.md`)

    const renamed = await runCli(['ticket', 'rename', ticketKey, 'Neu', 'neu-ü'], { cwd: projectDir })
    expect(renamed.exitCode).toBe(0)
    expect(readdirSync(dirname(ticketFilePath))).toContain(`${ticketKey}-neu-ü.md`)
  })
})
