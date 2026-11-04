import type { RequestHandler } from 'express'
import { existsSync } from 'node:fs'
import * as path from 'node:path'
import express from 'express'
import request from 'supertest'

async function adapter() {
  const file = path.resolve(__dirname, '../../http/requestWork.ts')
  expect(existsSync(file)).toBe(true)
  return (await import(file)) as {
    createRequestWork: () => {
      middleware: RequestHandler
      stop: () => Promise<void>
    }
    trackRequest: (handler: RequestHandler) => RequestHandler
  }
}
function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((accept) => {
    resolve = accept
  })
  return { promise, resolve }
}
describe('HTTP shutdown owns handler promises', () => {
  it('late admission is 503 while accepted nested handlers settle', async () => {
    const { createRequestWork, trackRequest } = await adapter()
    const work = createRequestWork()
    const app = express()
    app.use(work.middleware)
    const entered = deferred()
    const finish = deferred()
    let writes = 0
    const nested = express.Router()
    nested.post(
      '/',
      trackRequest(async (_req, res) => {
        entered.resolve()
        await finish.promise
        writes++
        res.json({ written: true })
      }),
    )
    app.use('/write', nested)
    const pending = request(app)
      .post('/write')
      .then(response => response)
    await entered.promise
    const stop = work.stop()
    expect((await request(app).post('/write')).status).toBe(503)
    expect(writes).toBe(0)
    finish.resolve()
    expect((await pending).body).toEqual({ written: true })
    await stop
    expect(writes).toBe(1)
  })
  it('client disconnect does not settle the owned mutation', async () => {
    const { createRequestWork, trackRequest } = await adapter()
    const work = createRequestWork()
    const app = express()
    app.use(work.middleware)
    const entered = deferred()
    const finish = deferred()
    let writes = 0
    let stopped = false
    app.post(
      '/write',
      trackRequest(async (_req, res) => {
        entered.resolve()
        await finish.promise
        writes++
        res.json({ written: true })
      }),
    )
    const server = app.listen(0, '127.0.0.1')
    await new Promise<void>(resolve => server.once('listening', resolve))
    try {
      const address = server.address()
      if (!address || typeof address === 'string')
        throw new Error('Missing listener')
      const controller = new AbortController()
      const client = fetch(`http://127.0.0.1:${address.port}/write`, {
        method: 'POST',
        signal: controller.signal,
      }).catch(() => undefined)
      await entered.promise
      controller.abort()
      await client
      const stop = work.stop().then(() => {
        stopped = true
      })
      await new Promise(resolve => setTimeout(resolve, 5))
      expect(stopped).toBe(false)
      finish.resolve()
      await stop
      expect(writes).toBe(1)
    }
    finally {
      finish.resolve()
      server.closeAllConnections()
      await new Promise<void>(resolve => server.close(() => resolve()))
    }
  })
})
