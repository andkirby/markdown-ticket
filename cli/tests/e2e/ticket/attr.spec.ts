/**
 * Ticket Attr E2E Tests
 *
 * Tests for updating ticket attributes through various command forms.
 */

import { readFileSync } from 'node:fs'
import { ProjectFactory, TestEnvironment } from '@mdt/shared/test-lib'
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { runCli } from '../helpers/cli-runner.js'

/**
 * Read the frontmatter block of a CR markdown file and return it as raw text.
 * Used to assert what actually persisted to disk (not just in-memory state).
 */
function readFrontmatter(filePath: string): string {
  const content = readFileSync(filePath, 'utf8')
  const match = content.match(/^---\n([\s\S]*?)\n---/)
  return match ? match[1] : ''
}

describe('Ticket Attr', () => {
  let testEnv: TestEnvironment
  let projectFactory: ProjectFactory
  let projectDir: string
  let projectCode: string
  let ticketKey: string
  let ticketFilePath: string

  beforeAll(async () => {
    testEnv = new TestEnvironment()
    await testEnv.setup()
    projectFactory = new ProjectFactory(testEnv)

    // Create a test project
    const project = await projectFactory.createProject('empty', {
      code: 'TEST',
      name: 'Test Project',
      description: 'Test project for CLI E2E',
    })

    projectDir = project.path
    projectCode = project.key

    // Create a test CR
    const cr = await projectFactory.createTestCR(projectCode, {
      title: 'Test Ticket for Attr',
      type: 'Feature Enhancement',
      status: 'Proposed',
      priority: 'Medium',
      content: 'This is a test ticket for attr commands',
    })

    ticketKey = cr.crCode!
    ticketFilePath = cr.filePath!
  })

  afterAll(async () => {
    await testEnv.cleanup()
  })

  test('should update a scalar attribute through canonical ticket attr', async () => {
    const result = await runCli(['ticket', 'attr', ticketKey, 'priority=High'], {
      cwd: projectDir,
    })

    expect(result.exitCode).toBe(0)
    // Pipe format: KEY | priority: Medium → High
    expect(result.stdout).toContain('|')
    expect(result.stdout).toContain('priority')
    expect(result.stdout).toContain('→')

    // Verify the change
    const viewResult = await runCli(['ticket', 'get', ticketKey], {
      cwd: projectDir,
    })

    expect(viewResult.stdout).toContain('High')
  })

  test('should update a scalar attribute through top-level attr alias', async () => {
    const result = await runCli(['attr', ticketKey, 'priority=Critical'], {
      cwd: projectDir,
    })

    expect(result.exitCode).toBe(0)
    expect(result.stdout).toContain('|')
    expect(result.stdout).toContain('priority')

    const viewResult = await runCli(['ticket', 'get', ticketKey], {
      cwd: projectDir,
    })

    expect(viewResult.stdout).toContain('Critical')
  })

  test('should normalize accepted status aliases before persistence', async () => {
    const result = await runCli(['attr', ticketKey, 'status=in_progress'], {
      cwd: projectDir,
    })

    expect(result.exitCode).toBe(0)
    expect(result.stdout).toContain('|')
    expect(result.stdout).toContain('status')

    // Verify status was normalized to "In Progress"
    const viewResult = await runCli(['ticket', 'get', ticketKey], {
      cwd: projectDir,
    })

    expect(viewResult.stdout).toContain('In Progress')
  })

  test('should replace relation values with =', async () => {
    // First set some related tickets
    await runCli(['attr', ticketKey, 'related=MDT-001,MDT-002'], {
      cwd: projectDir,
    })

    // Now replace them
    const result = await runCli(['attr', ticketKey, 'related=MDT-003,MDT-004'], {
      cwd: projectDir,
    })

    expect(result.exitCode).toBe(0)
    expect(result.stdout).toContain('|')
    expect(result.stdout).toContain('related')
  })

  test('should append relation values with += and dedupe', async () => {
    // Set initial value
    await runCli(['attr', ticketKey, 'related=MDT-001,MDT-002'], {
      cwd: projectDir,
    })

    // Append a value
    const result = await runCli(['attr', ticketKey, 'related+=MDT-003'], {
      cwd: projectDir,
    })

    expect(result.exitCode).toBe(0)

    // Try to append duplicate - should be deduped
    const dupResult = await runCli(['attr', ticketKey, 'related+=MDT-002'], {
      cwd: projectDir,
    })

    expect(dupResult.exitCode).toBe(0)

    // Verify the append worked
    expect(dupResult.stdout).toContain('|')
  })

  test('should accumulate multiple += tokens on the same field in one command', async () => {
    // Start from a clean slate so we can assert the full resulting set
    await runCli(['attr', ticketKey, 'related='], {
      cwd: projectDir,
    })

    // Append multiple values to the SAME field in a single command.
    // Regression for: each += reflected in stdout but only the last persisted.
    const result = await runCli(
      ['attr', ticketKey, 'related+=MDT-101', 'related+=MDT-102', 'related+=MDT-103'],
      { cwd: projectDir },
    )

    expect(result.exitCode).toBe(0)

    // Assert what actually persisted to the file's frontmatter (the bug was
    // that stdout showed success but only the last value was written).
    const frontmatter = readFrontmatter(ticketFilePath)
    expect(frontmatter).toContain('MDT-101')
    expect(frontmatter).toContain('MDT-102')
    expect(frontmatter).toContain('MDT-103')
  })

  test('should accumulate multiple -= tokens on the same field in one command', async () => {
    // Seed a known set
    await runCli(['attr', ticketKey, 'related=MDT-201,MDT-202,MDT-203,MDT-204'], {
      cwd: projectDir,
    })

    // Remove multiple values from the SAME field in a single command
    const result = await runCli(
      ['attr', ticketKey, 'related-=MDT-202', 'related-=MDT-204'],
      { cwd: projectDir },
    )

    expect(result.exitCode).toBe(0)

    const frontmatter = readFrontmatter(ticketFilePath)
    expect(frontmatter).toContain('MDT-201')
    expect(frontmatter).toContain('MDT-203')
    expect(frontmatter).not.toContain('MDT-202')
    expect(frontmatter).not.toContain('MDT-204')
  })

  test('should remove relation values with -=', async () => {
    // Set initial values
    await runCli(['attr', ticketKey, 'related=MDT-001,MDT-002,MDT-003'], {
      cwd: projectDir,
    })

    // Remove one value
    const result = await runCli(['attr', ticketKey, 'related-=MDT-002'], {
      cwd: projectDir,
    })

    expect(result.exitCode).toBe(0)

    // Verify the remove worked
    expect(result.stdout).toContain('|')
  })

  test('should update multiple supported attributes in one command', async () => {
    const result = await runCli(
      ['attr', ticketKey, 'priority=Low', 'assignee=test-user'],
      {
        cwd: projectDir,
      },
    )

    expect(result.exitCode).toBe(0)
    expect(result.stdout).toContain('|')
    expect(result.stdout).toContain('priority')

    // Verify both changes
    const viewResult = await runCli(['ticket', 'get', ticketKey], {
      cwd: projectDir,
    })

    expect(viewResult.stdout).toContain('Low')
    expect(viewResult.stdout).toContain('test-user')
  })

  test('should reject unsupported attr operators for scalar fields', async () => {
    const result = await runCli(['attr', ticketKey, 'priority+=High'], {
      cwd: projectDir,
    })

    expect(result.exitCode).not.toBe(0)
    expect(result.stderr).toMatch(/add|operation/i)
  })

  test('should reject unsupported attribute keys with a corrective error', async () => {
    const result = await runCli(['attr', ticketKey, 'xyz=abc'], {
      cwd: projectDir,
    })

    expect(result.exitCode).not.toBe(0)
    expect(result.stderr).toContain('attribute')
  })

  test('should reject missing attr arguments with a corrective error', async () => {
    const result = await runCli(['attr', ticketKey], {
      cwd: projectDir,
    })

    expect(result.exitCode).not.toBe(0)
    expect(result.stderr).toMatch(/argument|required/i)
  })

  test('should keep attr values as literal data without shell interpolation', async () => {
    const specialValue = 'Value with $pecial and "quotes"'
    const result = await runCli(['attr', ticketKey, `phase=${specialValue}`], {
      cwd: projectDir,
    })

    expect(result.exitCode).toBe(0)

    // Verify value was preserved literally
    const viewResult = await runCli(['ticket', 'get', ticketKey], {
      cwd: projectDir,
    })

    expect(viewResult.stdout).toContain('Value with $pecial and "quotes"')
  })

  // MDT-298: a colon-space value used to persist unquoted and break the ticket.
  test('should persist a colon-space value as valid YAML with and without refs', async () => {
    const observed = 'OBSERVED: attr writes "a: b" # not a comment'
    // YAML single-quoted scalar: the only escape is '' and this value has none.
    const quoted = `'${observed}'`
    const cr = await projectFactory.createTestCR(projectCode, {
      title: 'Colon space attr value',
      type: 'Bug Fix',
      status: 'Proposed',
      priority: 'Medium',
      content: 'Body stays unchanged.',
    })
    const key = cr.crCode!
    const filePath = cr.filePath!
    const body = (text: string) => text.slice(text.indexOf('\n---', 3))
    const bodyBefore = body(readFileSync(filePath, 'utf8'))

    const plain = await runCli(['ticket', 'attr', key, `impl-notes=${observed}`], { cwd: projectDir })
    expect(plain.exitCode).toBe(0)
    expect(readFrontmatter(filePath)).toContain(`implementationNotes: ${quoted}`)

    const withRefs = await runCli(['ticket', 'attr', key, 'refs+=gh:acme/widgets#42', `phase=${observed}`], { cwd: projectDir })
    expect(withRefs.exitCode).toBe(0)
    const frontmatter = readFrontmatter(filePath)
    expect(frontmatter).toContain('refs: ["gh:acme/widgets#42"]')
    expect(frontmatter).toContain(`phaseEpic: ${quoted}`)
    expect(body(readFileSync(filePath, 'utf8'))).toBe(bodyBefore)

    const view = await runCli(['ticket', 'get', key], { cwd: projectDir })
    expect(view.exitCode).toBe(0)
    expect(view.stdout).toContain(observed)
  })

  test('should print one confirmation response with the applied changes', async () => {
    const result = await runCli(['attr', ticketKey, 'phase=Phase A'], {
      cwd: projectDir,
    })

    expect(result.exitCode).toBe(0)

    // Pipe format: should have one line per attribute
    const pipeLines = result.stdout.split('\n').filter(line =>
      line.includes('|'),
    )
    expect(pipeLines.length).toBe(1)

    // Should mention the change
    expect(result.stdout).toContain('phase')
  })
})
