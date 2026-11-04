import request from 'supertest'
import { createApplication } from '../../app'
import * as sessions from '../../security/readSession'
import * as stores from '../../security/readTokenStore'
import {
  cleanupAuthenticatedTestEnvironment,
  setupAuthenticatedTestEnvironment,
} from './setup'

it('stop owns real asynchronous authentication and its subsequent admitted dispatch', async () => {
  const context = await setupAuthenticatedTestEnvironment()
  const handle = createApplication({ watcherIntegration: false })
  let enter!: () => void
  let finish!: () => void
  const entered = new Promise<void>((resolve) => {
    enter = resolve
  })
  const gate = new Promise<void>((resolve) => {
    finish = resolve
  })
  const originalStore = stores.createReadTokenStore
  jest
    .spyOn(sessions, 'getReadSessionState')
    .mockReturnValue({
      authenticated: true,
      projectRefs: ['probe'],
      tokenIds: ['fixture'],
      staticProjectRefs: [],
      shareIds: [],
      tokenProjectRefs: [],
    })
  jest.spyOn(stores, 'createReadTokenStore').mockImplementation(options => ({
    ...originalStore(options),
    resolveTokenById: async () => {
      enter()
      await gate
      return { tokenId: 'fixture', projectRefs: ['probe'], expiresAt: null }
    },
  }))
  const dispatch = jest
    .spyOn(handle.projectDiscovery, 'getAllProjects')
    .mockResolvedValue([])
  const pending = request(handle.app)
    .get('/api/projects')
    .then(response => response)
  try {
    await entered
    let stopped = false
    const stop = handle.requestWork.stop().then(() => {
      stopped = true
    })
    await new Promise(resolve => setTimeout(resolve, 10))
    expect(dispatch).not.toHaveBeenCalled()
    expect(stopped).toBe(false)
    finish()
    expect((await pending).status).toBe(200)
    await stop
    expect(dispatch).toHaveBeenCalledTimes(1)
  }
  finally {
    finish()
    await pending
    await handle.runtime.stop()
    jest.restoreAllMocks()
    await cleanupAuthenticatedTestEnvironment(
      context.authRequest,
      context.tempDir,
    )
  }
})
