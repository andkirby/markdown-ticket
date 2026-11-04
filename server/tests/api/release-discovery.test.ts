/// <reference types="jest" />
import type { Express } from 'express'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import request from 'supertest'
import { createApplication } from '../../app'
import { createReadSessionCookie, getReadSessionSecret } from '../../security/readSession'
import { API_TEST_ADMIN_TOKEN, cleanupAuthenticatedTestEnvironment, setupAuthenticatedTestEnvironment } from './setup'

/** Common HTTP graph, actual config writer and disk store; upstream transport is isolated. */
describe('MDT-271 owner release discovery and independent ticket access', () => {
  let context: Awaited<ReturnType<typeof setupAuthenticatedTestEnvironment>>
  let handle: ReturnType<typeof createApplication>
  let app: Express
  const authorization = `Bearer ${API_TEST_ADMIN_TOKEN}`
  let calls = 0
  beforeAll(async () => {
    context = await setupAuthenticatedTestEnvironment()
    handle = createApplication({ watcherIntegration: false, releaseDiscoveryOptions: { fetch: async () => {
      calls++
      return new Response('private upstream body', { status: 404 })
    } } })
    app = handle.app
  })
  afterAll(async () => {
    await handle?.runtime.stop()
    await cleanupAuthenticatedTestEnvironment(context.authRequest, context.tempDir)
  })
  it('defaults disabled with zero requests and strict input rejects before any mutation', async () => {
    const first = await request(app).get('/api/system/releases').set('Authorization', authorization)
    expect(first.status).toBe(200)
    expect(first.body.enabled).toBe(false)
    expect(calls).toBe(0)
    for (const value of [{ enabled: 'true' }, { enabled: true, repository: 'evil' }, {}]) {
      expect((await request(app).put('/api/system/releases/settings').set('Authorization', authorization).send(value)).status).toBe(400)
    }
    expect((await request(app).post('/api/system/releases/check').set('Authorization', authorization).send({ url: 'https://evil.invalid' })).status).toBe(400)
    expect((await request(app).get('/api/system/releases?repository=evil').set('Authorization', authorization)).status).toBe(400)
    expect(calls).toBe(0)
  })
  it('anonymous and scoped readers cannot read or change release controls with any route casing', async () => {
    const secret = getReadSessionSecret(undefined, process.env)
    if (!secret)
      throw new Error('missing test read secret')
    const cookie = createReadSessionCookie(secret, { projectRefs: ['MDT'] }, { secure: false }).split(';')[0]
    for (const route of ['/api/system/releases', '/api/SYSTEM/Releases']) {
      for (const method of ['get', 'head', 'options'] as const) {
        expect((await request(app)[method](route)).status).toBe(403)
        expect((await request(app)[method](route).set('Cookie', cookie)).status).toBe(403)
      }
    }
    expect((await request(app).put('/api/system/releases/settings').set('Cookie', cookie).send({ enabled: true })).status).toBe(403)
    expect((await request(app).post('/api/system/releases/check').set('Cookie', cookie).send({})).status).toBe(403)
  })
  it('persists opt-in, reports missing feed honestly and keeps ordinary project access working', async () => {
    const saved = await request(app).put('/api/system/releases/settings').set('Authorization', authorization).send({ enabled: true })
    expect(saved.status).toBe(200)
    expect(saved.body.enabled).toBe(true)
    expect(await readFile(join(context.configDir, 'config.toml'), 'utf8')).toContain('enabled = true')
    const checked = await request(app).post('/api/system/releases/check').set('Authorization', authorization).send({})
    expect(checked.status).toBe(200)
    expect(checked.body.state).toBe('unavailable')
    expect(checked.body.error).toBe('no-release')
    expect(calls).toBe(1)
    expect(checked.headers['cache-control']).toBe('no-store')
    const serialized = JSON.stringify(checked.body)
    for (const privateValue of [context.configDir, API_TEST_ADMIN_TOKEN, 'private upstream body', 'etag', 'filePath']) expect(serialized).not.toContain(privateValue)
    expect((await request(app).get('/api/projects').set('Authorization', authorization)).status).toBe(200)
    expect((await request(app).get('/api/health')).status).toBe(200)
  })
  it('a new graph observes saved opt-in and budget, generic config controls can disable it', async () => {
    const restarted = createApplication({ watcherIntegration: false, releaseDiscoveryOptions: { fetch: async () => {
      calls++
      throw new Error('offline')
    } } })
    try {
      const snapshot = await request(restarted.app).get('/api/system/releases').set('Authorization', authorization)
      expect(snapshot.body.enabled).toBe(true)
      expect(snapshot.body.error).toBe('no-release')
      await request(restarted.app).post('/api/system/releases/check').set('Authorization', authorization).send({})
      expect(calls).toBe(1)
      const selectors = await request(restarted.app).get('/api/config/selectors').set('Authorization', authorization)
      expect(selectors.body.selectors).toEqual(expect.arrayContaining([expect.objectContaining({ selector: 'updates.enabled', scope: 'global', exposure: 'editable' })]))
      const disabled = await request(restarted.app).patch('/api/config').set('Authorization', authorization).send({ selector: 'updates.enabled', value: false })
      expect(disabled.status).toBe(200)
      expect((await request(restarted.app).post('/api/system/releases/check').set('Authorization', authorization).send({})).body.state).toBe('disabled')
      expect(calls).toBe(1)
    }
    finally {
      await restarted.runtime.stop()
    }
  })
  it('startup and ticket reads/edits complete while release transport is blocked', async () => {
    const project = await context.projectFactory.createProject('empty')
    const created = await context.projectFactory.createTestCR(project.key, { title: 'Offline safe ticket', type: 'Feature Enhancement', priority: 'Medium', content: 'Still usable.' })
    if (!created.success || !created.crCode)
      throw new Error('Could not create isolated ticket')
    let enter!: () => void
    let finish!: () => void
    const entered = new Promise<void>((resolve) => {
      enter = resolve
    })
    const blocked = new Promise<void>((resolve) => {
      finish = resolve
    })
    const owned = createApplication({ watcherIntegration: false, releaseDiscoveryOptions: { fetch: async () => {
      enter()
      await blocked
      throw new Error('offline')
    } } })
    let work: Promise<unknown> | undefined
    let watchdog: ReturnType<typeof setTimeout> | undefined
    try {
      await request(owned.app).put('/api/system/releases/settings').set('Authorization', authorization).send({ enabled: true })
      // This installation retains the previous cooldown; advance the test clock instead of resetting its budget.
      await owned.runtime.stop()
      const active = createApplication({ watcherIntegration: false, releaseDiscoveryOptions: { now: () => Date.now() + 86_400_000, fetch: async () => {
        enter()
        await blocked
        throw new Error('offline')
      } } })
      try {
        work = active.runtime.releaseDiscovery.check()
        await entered
        await Promise.race([active.runtime.start(), new Promise((_resolve, reject) => {
          watchdog = setTimeout(() => reject(new Error('Startup waited for upstream')), 2000)
        })])
        expect(active.runtime.state).toBe('started')
        expect((await request(active.app).get(`/api/projects/${project.key}/tickets/unified`).set('Authorization', authorization)).body).toEqual(expect.arrayContaining([expect.objectContaining({ code: created.crCode })]))
        expect((await request(active.app).patch(`/api/projects/${project.key}/crs/${created.crCode}`).set('Authorization', authorization).send({ status: 'In Progress' })).status).toBe(200)
      }
      finally {
        finish()
        await work
        await active.runtime.stop()
      }
    }
    finally {
      if (watchdog)
        clearTimeout(watchdog)
      finish()
      await owned.runtime.stop()
      await request(app).put('/api/system/releases/settings').set('Authorization', authorization).send({ enabled: false })
    }
  })
})
