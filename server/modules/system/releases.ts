import type { ReleaseDiscoveryService } from '@mdt/shared/services/release-discovery/ReleaseDiscoveryService.js'
import type { Request, Response } from 'express'
import { ReleaseEmptyRequestSchema as EmptySchema, ReleaseSettingsSchema, ReleaseSnapshotSchema } from '@mdt/domain-contracts'
import { Router } from 'express'
import { parseRequest } from '../../http/parseRequest.js'
import { trackRequest } from '../../http/requestWork.js'

export function createReleaseRouter(discovery: ReleaseDiscoveryService, saveEnabled: (enabled: boolean) => Promise<void>) {
  const router = Router()
  const route = (action: (req: Request, res: Response) => Promise<void>) => trackRequest(async (req, res) => {
    res.set('Cache-Control', 'no-store')
    if (!parseRequest(EmptySchema, req.query, res, 'query').success)
      return
    try {
      await action(req, res)
    }
    catch {
      res.status(503).json({ error: 'storage' })
    }
  })
  router.get('/', route(async (_req, res) => {
    res.json(ReleaseSnapshotSchema.parse(await discovery.snapshot()))
  }))
  router.post('/check', route(async (req, res) => {
    if (!parseRequest(EmptySchema.optional(), req.body, res, 'body').success)
      return
    res.json(ReleaseSnapshotSchema.parse(await discovery.check()))
  }))
  router.put('/settings', route(async (req, res) => {
    const parsed = parseRequest(ReleaseSettingsSchema, req.body, res, 'body')
    if (!parsed.success)
      return
    await saveEnabled(parsed.data.enabled)
    await discovery.refreshConfiguration()
    res.json(ReleaseSnapshotSchema.parse(await discovery.snapshot()))
  }))
  return router
}
