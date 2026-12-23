/**
 * Ticket file diagnostics (MDT-299 F-W4/F-W5): a command for one ticket prints
 * that ticket's frontmatter problems only, a list prints one summary line, a
 * ticket-named file without frontmatter is reported, and JSON stdout stays clean.
 */

import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ProjectFactory, TestEnvironment } from '@mdt/shared/test-lib'
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { runCli } from '../helpers/cli-runner.js'

const LEGACY_NOTE = 'implementationNotes: Delivered: API 1 / PR2' // unquoted colon-space: invalid YAML, read by the legacy reader
const ticket = (key: string, extra = '') => `---\ncode: ${key}\nstatus: Proposed\ntype: Bug Fix\npriority: Medium\n${extra}---\n\n# Ticket ${key}\n\nBody.\n`
const frontmatterLines = (stderr: string) => stderr.split('\n').filter(line => line.startsWith('[frontmatter]'))

describe('ticket file diagnostics', () => {
  let testEnv: TestEnvironment
  let projectDir: string

  beforeAll(async () => {
    testEnv = new TestEnvironment()
    await testEnv.setup()
    const project = await new ProjectFactory(testEnv).createProject('empty', { code: 'DIAG', name: 'Diagnostics', description: 'F-W4/F-W5' })
    projectDir = project.path
    const tickets = join(projectDir, 'docs/CRs')
    mkdirSync(tickets, { recursive: true })
    for (const key of ['DIAG-001', 'DIAG-002', 'DIAG-003'])
      writeFileSync(join(tickets, `${key}-legacy.md`), ticket(key, `${LEGACY_NOTE}\n`))
    writeFileSync(join(tickets, 'DIAG-004-clean.md'), ticket('DIAG-004'))
    writeFileSync(join(tickets, 'DIAG-005-no-frontmatter.md'), '# Notes without a header\n')
    writeFileSync(join(tickets, 'README.md'), '# Not a ticket\n')
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  test('getting a clean ticket prints no frontmatter warnings for the other tickets', async () => {
    const result = await runCli(['ticket', 'get', 'DIAG-004'], { cwd: projectDir })

    expect(result.exitCode).toBe(0)
    expect(frontmatterLines(result.stderr)).toEqual([])
  })

  test('getting a legacy ticket prints that ticket\'s warning only, and JSON stdout stays parseable', async () => {
    const result = await runCli(['ticket', 'get', 'DIAG-002', '--json'], { cwd: projectDir })

    expect(result.exitCode).toBe(0)
    expect(JSON.parse(result.stdout)).toMatchObject({ ok: true, data: { ticket: { key: 'DIAG-002' } } })
    const lines = frontmatterLines(result.stderr)
    expect(lines).toHaveLength(1)
    expect(lines[0]).toContain('DIAG-002-legacy.md: Frontmatter is not valid YAML')
  })

  test('list prints one summary line naming legacy and header-less ticket files, and still lists the rest', async () => {
    const result = await runCli(['ticket', 'list', '--json'], { cwd: projectDir })

    expect(result.exitCode).toBe(0)
    const keys = (JSON.parse(result.stdout) as { data: { items: Array<{ key: string }> } }).data.items.map(item => item.key).sort()
    expect(keys).toEqual(['DIAG-001', 'DIAG-002', 'DIAG-003', 'DIAG-004'])
    expect(frontmatterLines(result.stderr)).toEqual([
      '[frontmatter] 4 ticket files need attention (3 with legacy frontmatter, 1 without frontmatter (not listed)): DIAG-001, DIAG-002, DIAG-003, DIAG-005. Run "mdt-cli ticket get <key>" for details.',
    ])
  })

  test('getting a ticket whose file has no frontmatter names the file and the problem', async () => {
    const result = await runCli(['ticket', 'get', 'DIAG-005'], { cwd: projectDir })

    expect(result.exitCode).toBe(1)
    expect(result.stderr).toContain('Ticket DIAG-005 cannot be read: docs/CRs/DIAG-005-no-frontmatter.md has no readable frontmatter block')
    expect(result.stderr).not.toContain('ambiguous')
  })
})
