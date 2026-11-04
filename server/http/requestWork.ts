import type { WorkLease } from '@mdt/shared/utils/workGroup.js'
import type { Request, RequestHandler } from 'express'
import { WorkGroup, WorkStoppingError } from '@mdt/shared/utils/workGroup.js'

const leases = new WeakMap<Request, WorkLease>()

export function createRequestWork(): {
  middleware: RequestHandler
  stop: () => Promise<void>
} {
  const group = new WorkGroup()
  const middleware: RequestHandler = (req, res, next) => {
    try {
      leases.set(req, group.admit())
      next()
    }
    catch (error) {
      if (!(error instanceof WorkStoppingError)) {
        next(error)
        return
      }
      res
        .set('Connection', 'close')
        .status(503)
        .json({ error: 'SERVER_STOPPING', message: 'Runtime is stopping' })
    }
  }
  return { middleware, stop: () => group.stop() }
}

/** Explicit async route boundary, also forwarding rejected handlers to Express. */
export function trackRequest(handler: RequestHandler): RequestHandler {
  return (req, res, next) => {
    const action = () => handler(req, res, next)
    const lease = leases.get(req)
    void (lease ? lease.run(action) : Promise.resolve().then(action)).catch(
      next,
    )
  }
}
