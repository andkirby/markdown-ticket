import type { TicketService } from '../../services/TicketService.js'
import express from 'express'
import request from 'supertest'
import { TicketController } from '../../modules/tickets/index.js'
import { createMockProjectService } from '../utils/setupTests.js'

// The real shared error, not the server Jest shared-service mock.
const { TicketWriteConflictError } = jest.requireActual<typeof import('@mdt/shared/services/ticket/ticketFile.js')>('../../../shared/services/ticket/ticketFile.ts')

describe('ticket write conflicts through HTTP', () => {
  it.each(['patch', 'put'] as const)('%s answers 409 ticket_write_conflict without file paths when the ticket changed during the write', async (method) => {
    const updateCRPartial = jest.fn().mockRejectedValue(new TicketWriteConflictError('/private/root/docs/CRs/TEST-001-a.md', 'changed after it was read'))
    const controller = new TicketController(createMockProjectService() as never, { updateCRPartial } as unknown as TicketService)
    const app = express()
    app.use(express.json())
    app.use((req, _res, next) => {
      Object.assign(req, { mdtAccess: { canWrite: true, mode: 'owner-admin', projectRefs: [], shareIds: [] } })
      next()
    })
    app[method]('/:projectId/crs/:crId', (req, res) => method === 'patch' ? controller.patchCR(req, res) : controller.updateCR(req, res))

    const response = await request(app)[method]('/fixture/crs/TEST-001').send({ status: 'In Progress' })

    expect(updateCRPartial).toHaveBeenCalled()
    expect(response.status).toBe(409)
    expect(response.body).toEqual({
      error: 'Conflict',
      code: 'ticket_write_conflict',
      message: 'The ticket changed while this update was being written; nothing was changed. Reload and retry.',
    })
    expect(JSON.stringify(response.body)).not.toContain('/private/root')
  })

  it.each(['patch', 'put'] as const)('%s names the lock file, without its directory, when another process holds the ticket lock', async (method) => {
    const lockPath = '/private/root/docs/CRs/TEST-001-a.md.0123456789ab-42-1700000000000-deadbeef.lock'
    const updateCRPartial = jest.fn().mockRejectedValue(new TicketWriteConflictError('/private/root/docs/CRs/TEST-001-a.md', 'is being written by process 42', { retryable: false, lockPath }))
    const controller = new TicketController(createMockProjectService() as never, { updateCRPartial } as unknown as TicketService)
    const app = express()
    app.use(express.json())
    app.use((req, _res, next) => {
      Object.assign(req, { mdtAccess: { canWrite: true, mode: 'owner-admin', projectRefs: [], shareIds: [] } })
      next()
    })
    app[method]('/:projectId/crs/:crId', (req, res) => method === 'patch' ? controller.patchCR(req, res) : controller.updateCR(req, res))

    const response = await request(app)[method]('/fixture/crs/TEST-001').send({ status: 'In Progress' })

    expect(response.status).toBe(409)
    expect(response.body).toEqual({
      error: 'Conflict',
      code: 'ticket_write_conflict',
      message: 'Another process is writing this ticket (lock file TEST-001-a.md.0123456789ab-42-1700000000000-deadbeef.lock); nothing was changed. Retry later.',
    })
    expect(JSON.stringify(response.body)).not.toContain('/private/root')
  })

  it('delete answers 409 ticket_write_conflict, without file paths, when a different ticket took the path after lookup', async () => {
    const deleteCR = jest.fn().mockRejectedValue(new TicketWriteConflictError('/private/root/docs/CRs/TEST-001-a.md', 'was replaced by a different ticket after it was read', { retryable: false }))
    const controller = new TicketController(createMockProjectService() as never, { deleteCR } as unknown as TicketService)
    const app = express()
    app.use((req, _res, next) => {
      Object.assign(req, { mdtAccess: { canWrite: true, mode: 'owner-admin', projectRefs: [], shareIds: [] } })
      next()
    })
    app.delete('/:projectId/crs/:crId', (req, res) => controller.deleteCR(req, res))

    const response = await request(app).delete('/fixture/crs/TEST-001')

    expect(deleteCR).toHaveBeenCalled()
    expect(response.status).toBe(409)
    expect(response.body).toMatchObject({ error: 'Conflict', code: 'ticket_write_conflict' })
    expect(JSON.stringify(response.body)).not.toContain('/private/root')
  })
})
