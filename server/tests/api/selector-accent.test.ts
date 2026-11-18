import { readFileSync, writeFileSync } from 'node:fs'
import * as path from 'node:path'
import request from 'supertest'
import { createApplication } from '../../app.js'
import { buildRuntimeConfig } from '../../config/runtimeConfig.js'
import { SystemService } from '../../modules/system/SystemService.js'
import { createReadSessionCookie } from '../../security/readSession.js'
import { API_TEST_ADMIN_TOKEN, cleanupAuthenticatedTestEnvironment, setupAuthenticatedTestEnvironment } from './setup'

describe('PATCH /api/config/selector/accent (MDT-278)', () => {
  let context: Awaited<ReturnType<typeof setupAuthenticatedTestEnvironment>>
  const original = {
    MDT: { favorite: true, lastUsedAt: '2026-11-10T10:00:00Z', count: 42 },
    OTHER: { favorite: false, lastUsedAt: null, count: 4, accent: '#123456' },
  }
  const endpoint = '/api/config/selector/accent'

  beforeEach(async () => {
    context = await setupAuthenticatedTestEnvironment()
    writeFileSync(path.join(context.configDir, 'project-selector.json'), JSON.stringify(original))
  })

  afterEach(async () => {
    jest.restoreAllMocks()
    await cleanupAuthenticatedTestEnvironment(context.authRequest, context.tempDir)
  })

  it('saves normalized accent, returns authoritative state and clears only accent', async () => {
    const response = await context.authRequest.patch(endpoint).send({ projectCode: 'MDT', accent: '#ABCDEF' })
    expect(response.status).toBe(200)
    expect(response).toSatisfyApiSpec()
    expect(response.body).toEqual({ success: true, selectorState: { ...original, MDT: { ...original.MDT, accent: '#abcdef' } } })
    const cleared = await context.authRequest.patch(endpoint).send({ projectCode: 'MDT', accent: null })
    expect(cleared.status).toBe(200)
    expect(cleared.body.selectorState).toEqual(original)
    expect(JSON.parse(readFileSync(path.join(context.configDir, 'project-selector.json'), 'utf8'))).toEqual(original)
  })

  it.each([
    { projectCode: 'MDT', accent: '#fff' },
    { projectCode: 'MDT', accent: 'red' },
    { projectCode: '../MDT', accent: '#abcdef' },
    { projectCode: '__proto__', accent: '#abcdef' },
    { projectCode: 'mdt', accent: '#abcdef' },
    { projectCode: 'MDT', accent: '#abcdef', favorite: false },
    { projectCode: 'MDT' },
    { accent: '#abcdef' },
  ])('rejects invalid operation without writing: %j', async (body) => {
    const file = path.join(context.configDir, 'project-selector.json')
    const before = readFileSync(file, 'utf8')
    expect((await context.authRequest.patch(endpoint).send(body)).status).toBe(400)
    expect(readFileSync(file, 'utf8')).toBe(before)
  })

  it('denies anonymous and read-only principals through existing config policy', async () => {
    expect((await request(context.app).patch(endpoint).send({ projectCode: 'MDT', accent: null })).status).toBe(403)
    const secret = context.app.locals.runtimeConfig.readSessions.secret
    const cookie = createReadSessionCookie(secret, { projectRefs: ['MDT'] }, { secure: false }).split(';')[0]
    const response = await request(context.app).patch(endpoint).set('Cookie', cookie).send({ projectCode: 'MDT', accent: null })
    expect(response.status).toBe(403)
    expect(JSON.parse(readFileSync(path.join(context.configDir, 'project-selector.json'), 'utf8'))).toEqual(original)
  })

  it('keeps maintenance gating and supports the existing local no-auth owner mode', async () => {
    const runtimeConfig = buildRuntimeConfig({ NODE_ENV: 'test', CONFIG_DIR: context.configDir, API_LOCAL_HOST_BYPASS: 'true' })
    const handle = createApplication({ runtimeConfig, watcherIntegration: false })
    try {
      const local = await request(handle.app).patch(endpoint).set('Host', 'localhost').send({ projectCode: 'MDT', accent: null })
      expect(local.status).toBe(200)
      runtimeConfig.system.maintenanceEndpointsEnabled = false
      expect((await request(handle.app).patch(endpoint).set('Host', 'localhost').send({ projectCode: 'MDT', accent: null })).status).toBe(404)
    }
    finally {
      await handle.requestWork.stop()
      await handle.runtime.stop()
    }
  })

  it('reports persistence failure and allows retry', async () => {
    jest.spyOn(SystemService.prototype, 'mutateSelectorAccent').mockRejectedValueOnce(new Error('write failed'))
    expect((await context.authRequest.patch(endpoint).send({ projectCode: 'MDT', accent: '#abcdef' })).status).toBe(500)
    expect((await context.authRequest.patch(endpoint).send({ projectCode: 'MDT', accent: '#abcdef' })).status).toBe(200)
  })

  it('drains an admitted accent mutation before request shutdown completes', async () => {
    const handle = createApplication({ runtimeConfig: context.app.locals.runtimeConfig, watcherIntegration: false })
    let enter!: () => void
    let finish!: () => void
    const entered = new Promise<void>((resolve) => {
      enter = resolve
    })
    const gate = new Promise<void>((resolve) => {
      finish = resolve
    })
    const mutate = SystemService.prototype.mutateSelectorAccent
    jest.spyOn(SystemService.prototype, 'mutateSelectorAccent').mockImplementation(async function (this: SystemService, configDir, input) {
      enter()
      await gate
      return mutate.call(this, configDir, input)
    })
    const pending = request(handle.app).patch(endpoint).set('Authorization', `Bearer ${API_TEST_ADMIN_TOKEN}`).send({ projectCode: 'MDT', accent: '#abcdef' }).then(response => response)
    try {
      await entered
      let stopped = false
      const stop = handle.requestWork.stop().then(() => {
        stopped = true
      })
      await new Promise<void>(resolve => setImmediate(resolve))
      expect(stopped).toBe(false)
      expect((await request(handle.app).patch(endpoint).send({ projectCode: 'MDT', accent: null })).status).toBe(503)
      finish()
      expect((await pending).status).toBe(200)
      await stop
    }
    finally {
      finish()
      await pending
      await handle.runtime.stop()
    }
  })
})
