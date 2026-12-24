/**
 * MDT-300: PATCH and PUT on a ticket file that cannot be rewritten safely
 * (frontmatter to fix by hand, or bytes that are not valid UTF-8) answer one
 * 4xx with a stable code and leave the file untouched; a write that meets a
 * held lock or an ambiguous key answers 409 with the documented body.
 */

/// <reference types="jest" />

import type { ProjectFactory } from '@mdt/shared/test-lib'
import type { SuperAgentTest } from 'supertest'
import { Buffer } from 'node:buffer'
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cleanupAuthenticatedTestEnvironment, setupAuthenticatedTestEnvironment } from './setup'

const frontmatter = (code: string, extra: string) => `---\ncode: ${code}\nstatus: Proposed\ntype: Bug Fix\npriority: Medium\n${extra}---\n\n# Rejected write\n\nBody.\n`

describe('rejected ticket writes through REST (MDT-300)', () => {
  let authRequest: SuperAgentTest
  let tempDir: string
  let projectFactory: ProjectFactory

  beforeAll(async () => {
    const context = await setupAuthenticatedTestEnvironment()
    authRequest = context.authRequest
    tempDir = context.tempDir
    projectFactory = context.projectFactory
  })

  afterAll(async () => {
    await cleanupAuthenticatedTestEnvironment(authRequest, tempDir)
  })

  async function ticketFile(content: (code: string) => string | Buffer): Promise<{ projectKey: string, code: string, filePath: string, bytes: Buffer }> {
    const project = await projectFactory.createProject('empty')
    const code = `${project.key}-001`
    const filePath = join(project.path, 'docs/CRs', `${code}-rejected-write.md`)
    writeFileSync(filePath, content(code))
    return { projectKey: project.key, code, filePath, bytes: readFileSync(filePath) }
  }

  it.each([
    ['frontmatter with a repeated key', (code: string) => frontmatter(code, 'component: api\ncomponent: web\n'), /repeated key 'component'/],
    ['a body that is not valid UTF-8', (code: string) => Buffer.concat([Buffer.from(frontmatter(code, '')), Buffer.from([0xFF, 0x0A])]), /not valid UTF-8/],
  ])('PATCH and PUT on %s answer 422 ticket_write_rejected and leave the file unchanged', async (_label, content, reason) => {
    const { projectKey, code, filePath, bytes } = await ticketFile(content)

    for (const method of ['patch', 'put'] as const) {
      const response = await authRequest[method](`/api/projects/${projectKey}/crs/${code}`).send({ priority: 'High' })

      expect(response.status).toBe(422)
      expect(response.body).toEqual({ error: 'Unprocessable Entity', code: 'ticket_write_rejected', message: expect.stringMatching(reason) })
      expect(response.body.message).not.toContain(filePath)
      expect(readFileSync(filePath)).toEqual(bytes)
      expect(response).toSatisfyApiSpec()
    }
  })

  it('POST answers 409 ticket_write_conflict naming the lock file when another creator holds the create lock', async () => {
    const project = await projectFactory.createProject('empty')
    const ticketsDir = join(project.path, 'docs/CRs')
    mkdirSync(ticketsDir, { recursive: true })
    // A creator on another host or container: its lock is never taken over.
    const lock = '.mdt-create.0123456789ab-1-12345-abcdef01.lock'
    writeFileSync(join(ticketsDir, lock), '')

    const response = await authRequest.post(`/api/projects/${project.key}/crs`).send({ title: 'Blocked create', type: 'Bug Fix' })

    expect(response.status).toBe(409)
    expect(response.body).toEqual({ error: 'Conflict', code: 'ticket_write_conflict', message: expect.stringContaining(`lock file ${lock}`) })
    expect(response.body.message).not.toContain(project.path)
    expect(readdirSync(ticketsDir).filter(name => name.endsWith('.md'))).toEqual([])
    expect(response).toSatisfyApiSpec()
  }, 30_000)

  it.each(['patch', 'put', 'delete'] as const)('%s answers 409 ticket_write_conflict naming the lock file when another process holds the ticket lock', async (method) => {
    const { projectKey, code, filePath, bytes } = await ticketFile(code => frontmatter(code, ''))
    // A writer on another host or container: its lock is never taken over.
    const lock = `${code}-rejected-write.md.0123456789ab-1-12345-abcdef01.lock`
    writeFileSync(join(filePath, '..', lock), '')

    const response = await authRequest[method](`/api/projects/${projectKey}/crs/${code}`).send({ priority: 'High' })

    expect(response.status).toBe(409)
    expect(response.body).toEqual({ error: 'Conflict', code: 'ticket_write_conflict', message: expect.stringContaining(`lock file ${lock}`) })
    expect(readFileSync(filePath)).toEqual(bytes)
    expect(response).toSatisfyApiSpec()
  }, 30_000)

  it.each(['patch', 'put', 'delete'] as const)('%s answers 409 ticket_key_ambiguous listing the relative paths when the key resolves to two files', async (method) => {
    const { projectKey, code, filePath, bytes } = await ticketFile(code => frontmatter(code, ''))
    writeFileSync(join(filePath, '..', `${code}-duplicate.md`), frontmatter(code, ''))

    const response = await authRequest[method](`/api/projects/${projectKey}/crs/${code}`).send({ priority: 'High' })

    expect(response.status).toBe(409)
    expect(response.body).toEqual({ error: 'Conflict', code: 'ticket_key_ambiguous', message: expect.any(String), paths: [`docs/CRs/${code}-duplicate.md`, `docs/CRs/${code}-rejected-write.md`] })
    expect(readFileSync(filePath)).toEqual(bytes)
    expect(response).toSatisfyApiSpec()
  })
})
