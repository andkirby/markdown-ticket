/// <reference types="jest" />
import type { Express } from 'express'
import request from 'supertest'
import { createApplication } from '../../app'
import { createReadSessionCookie, getReadSessionSecret } from '../../security/readSession'
import { API_TEST_ADMIN_TOKEN, cleanupAuthenticatedTestEnvironment, setupAuthenticatedTestEnvironment } from './setup'

describe('MDT-270 protected build identity', () => {
  let app: Express
  let context: Awaited<ReturnType<typeof setupAuthenticatedTestEnvironment>>
  let handle: ReturnType<typeof createApplication>
  const identity = { schemaVersion: 1 as const, component: 'backend' as const, version: '1.2.3', commit: 'a'.repeat(40), source: 'release' as const, dirty: false, buildId: '7c9ee656-641d-4bd8-aa98-9cc88e639a64' }

  beforeAll(async () => {
    context = await setupAuthenticatedTestEnvironment()
    handle = createApplication({ ...{ buildIdentity: identity }, watcherIntegration: false })
    app = handle.app
  })
  afterAll(async () => {
    await handle?.runtime.stop()
    await cleanupAuthenticatedTestEnvironment(context.authRequest, context.tempDir)
  })

  it('owner receives only the injected immutable artifact identity', async () => {
    const expected = { ...identity }
    const first = await request(app).get('/api/system/build').set('Authorization', `Bearer ${API_TEST_ADMIN_TOKEN}`)
    expect(first.status).toBe(200)
    expect(first.body).toEqual(expected)
    identity.version = '9.9.9'
    const second = await request(app).get('/api/system/build').set('Authorization', `Bearer ${API_TEST_ADMIN_TOKEN}`)
    expect(second.body).toEqual(expected)
    expect(JSON.stringify(second.body)).not.toContain(context.configDir)
    expect(JSON.stringify(second.body)).not.toContain(API_TEST_ADMIN_TOKEN)
  })

  it('anonymous and scoped read sessions receive no diagnostic data for GET or HEAD', async () => {
    const secret = getReadSessionSecret(undefined, process.env)
    if (!secret)
      throw new Error('Expected local read-session secret')
    const cookie = createReadSessionCookie(secret, { projectRefs: ['MDT'] }, { secure: false }).split(';')[0]
    for (const method of ['get', 'head'] as const) {
      const anonymous = await request(app)[method]('/api/system/build')
      const scoped = await request(app)[method]('/api/system/build').set('Cookie', cookie)
      expect(anonymous.status).toBe(403)
      expect(scoped.status).toBe(403)
      expect(JSON.stringify(scoped.body)).not.toContain(identity.buildId)
    }
  })

  it('source-mode application defaults to unknown without consulting a checkout', async () => {
    const response = await context.authRequest.get('/api/system/build')
    expect(response.status).toBe(200)
    expect(response.body).toEqual({ schemaVersion: 1, component: 'backend', version: null, commit: null, source: 'unknown', dirty: null, buildId: null })
  })

  it('public health and status do not grow operational identity', async () => {
    for (const path of ['/api/health', '/api/status']) {
      const response = await request(app).get(path)
      expect(response.status).toBe(200)
      expect(response.body.status).toBe('ok')
      for (const key of ['commit', 'buildId', 'version', 'component']) expect(response.body).not.toHaveProperty(key)
    }
  })
})
