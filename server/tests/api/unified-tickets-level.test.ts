/**
 * Unified tickets endpoint — `level` field regression (MDT-205/MDT-206).
 *
 * The board reads `/api/projects/:id/tickets/unified` (NOT `/crs`). The
 * unified serializer must carry `level` so the frontend can detect epic
 * tickets — without it, `isEpicTicket()` always returns false, epics leak onto
 * the flat board as regular cards, and swimlanes never form epic lanes.
 *
 * This is a production-path test (real TicketService → real MarkdownService),
 * not a mock — it guards the contract that mocks previously masked.
 */

/// <reference types="jest" />

import type { Project } from '@mdt/shared/models/Project'
import type { ProjectFactory } from '@mdt/shared/test-lib'
import type { SuperAgentTest } from 'supertest'
import { readFile, writeFile } from 'node:fs/promises'
import { normalizeTicket } from '@mdt/shared/models/Ticket'
import { CloudProjectionReadModel } from '@mdt/shared/services/cloud-sync/CloudProjectionReadModel.js'
import { TicketService as SharedTicketService } from '@mdt/shared/services/TicketService.js'
import { TicketService } from '../../services/TicketService'
import { assertSuccess } from './helpers'
import { cleanupAuthenticatedTestEnvironment, setupAuthenticatedTestEnvironment } from './setup'

describe('Unified tickets endpoint — level field (MDT-205/206)', () => {
  let authRequest: SuperAgentTest
  let tempDir: string
  let projectFactory: ProjectFactory

  beforeAll(async () => {
    const ctx = await setupAuthenticatedTestEnvironment()
    authRequest = ctx.authRequest
    tempDir = ctx.tempDir
    projectFactory = ctx.projectFactory
  })

  afterAll(async () => {
    await cleanupAuthenticatedTestEnvironment(authRequest, tempDir)
  })

  it('includes level:"epic" on a canonical local epic so the board can detect it', async () => {
    const project = await projectFactory.createProject('empty')
    const crResult = await projectFactory.createTestCR(project.key, {
      title: 'Epic CR',
      type: 'Feature Enhancement',
      priority: 'Medium',
      content: 'Epic content.',
    })
    if (!crResult.success || !crResult.crCode || !crResult.filePath)
      throw new Error(`Failed to create test CR: ${crResult.error}`)

    // Promote the CR to an epic the way MDT-205 epics are authored: add
    // `level: epic` to the frontmatter.
    const raw = await readFile(crResult.filePath, 'utf8')
    await writeFile(crResult.filePath, raw.replace('priority: Medium\n', 'priority: Medium\nlevel: epic\n'), 'utf8')

    const response = await authRequest.get(`/api/projects/${project.key}/tickets/unified`)
    assertSuccess(response)

    const item = response.body.find((i: { code: string }) => i.code === crResult.crCode)
    expect(item).toBeDefined()
    // The serializer must carry level through; the frontend normalizer defaults
    // a missing/null level to 'ticket', which would hide the epic.
    expect(item.level).toBe('epic')
  })

  it('includes level:"ticket" (the default) on a regular canonical ticket', async () => {
    const project = await projectFactory.createProject('empty')
    const crResult = await projectFactory.createTestCR(project.key, {
      title: 'Plain CR',
      type: 'Feature Enhancement',
      priority: 'Medium',
      content: 'Plain content.',
    })
    if (!crResult.success || !crResult.crCode)
      throw new Error(`Failed to create test CR: ${crResult.error}`)

    const response = await authRequest.get(`/api/projects/${project.key}/tickets/unified`)
    assertSuccess(response)

    const item = response.body.find((i: { code: string }) => i.code === crResult.crCode)
    expect(item).toBeDefined()
    // No level in frontmatter → shared normalizer defaults to 'ticket'; the
    // serializer must forward that default rather than dropping it.
    expect(item.level).toBe('ticket')
  })

  // phaseEpic (child→epic lane assignment) is verified end-to-end by the
  // swimlane E2E suite ("switches to swimlanes, renders lanes …" checks child
  // tickets land inside their epic lane), which drives the real create flow.
  // The serializer forwards `phaseEpic: t.phaseEpic ?? null` on the same path
  // proven for `level` above.

  it('preserves worktree location, resolved refs and projection capabilities through unified serialization and normalization', async () => {
    const createdProject = await projectFactory.createProject('empty')
    const created = await projectFactory.createTestCR(createdProject.key, {
      title: 'Unified metadata boundary',
      type: 'Feature Enhancement',
      status: 'Approved',
      content: 'Authored body.',
    })
    if (!created.crCode)
      throw new Error('Failed to create unified fixture')
    const projects = (await authRequest.get('/api/projects')).body as Project[]
    const project = projects.find(p => p.project.code === createdProject.key)!
    const read = await authRequest.get(`/api/projects/${createdProject.key}/crs/${created.crCode}`)
    assertSuccess(read)
    const canonical = { ...normalizeTicket(read.body), inWorktree: true, worktreePath: '/isolated/worktree', refs: ['work:PRJ-123'], externalRefs: [] }
    // Inject the shared query result at the adapter seam: these values come
    // from the worktree resolver in production, not persisted frontmatter.
    const list = jest.spyOn(SharedTicketService.prototype, 'listCRs').mockResolvedValue([canonical])
    try {
      const service = new TicketService({ getAllProjects: async () => [project] })
      const readModel = new CloudProjectionReadModel({ rootDir: tempDir, localProjectId: project.id })
      const projections = [
        { ticketNumber: 1, projectionVersion: 3, projectRevision: 4, lifecycle: 'active', header: { code: canonical.code, title: 'Duplicate projection', status: 'Proposed', type: null, priority: null, assignee: null, date_created: null, last_modified: '2026-11-03T00:00:00Z' } },
        { ticketNumber: 999, projectionVersion: 3, projectRevision: 4, lifecycle: 'active', header: { code: `${createdProject.key}-999`, title: 'Projection only', status: 'Proposed', type: null, priority: null, assignee: null, date_created: null, last_modified: '2026-11-03T00:00:00Z' } },
      ] as const
      for (const entry of projections)
        readModel.applyDelta(entry.projectRevision, entry.ticketNumber, entry.projectionVersion, entry.lifecycle, entry.header)
      service.setProjectionReadModelProvider(() => ({ stale: readModel.stale, entries: codes => readModel.unifiedView(codes) }))
      const items = await service.getUnifiedTickets(project.id)
      expect(items).toHaveLength(2)
      expect(items[0]).toMatchObject({ code: canonical.code, kind: 'canonical', readOnly: false, stale: false, inWorktree: true, worktreePath: '/isolated/worktree', refs: ['work:PRJ-123'] })
      expect(normalizeTicket(items[0])).toMatchObject({ kind: 'canonical', readOnly: false, stale: false, inWorktree: true, worktreePath: '/isolated/worktree', refs: ['work:PRJ-123'] })
      expect(normalizeTicket(items[1])).toMatchObject({ kind: 'projected', readOnly: true, stale: true, content: '', filePath: '' })
      expect(items[1]).not.toHaveProperty('worktreePath')
      expect(JSON.stringify(items)).not.toMatch(/projectionVersion|projectRevision/)
    }
    finally { list.mockRestore() }
  })
})
