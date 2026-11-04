import request from 'supertest'
import { createTools } from '../src/tools/__tests__/boundary-fixtures.js'
import { createHttpTransportApp } from '../src/transports/http.js'

it('HTTP transport stop settles an admitted SDK dispatch before disposing sessions', async () => {
  const tools = createTools()
  let enter!: () => void, finish!: () => void
  const entered = new Promise<void>((resolve) => {
    enter = resolve
  })
  const gate = new Promise<void>((resolve) => {
    finish = resolve
  })
  jest.spyOn(tools, 'handleToolCall').mockImplementation(async () => {
    enter()
    await gate
    return 'settled'
  })
  const runtime: ReturnType<typeof createHttpTransportApp> & {
    stop?: () => Promise<void>
  } = createHttpTransportApp(tools, {
    port: 0,
    enableAuth: false,
    enableRateLimiting: false,
    enableOriginValidation: false,
  })
  const disposed = jest.spyOn(runtime.sessionManager, 'shutdown')
  try {
    expect(runtime.stop).toBeDefined()
    if (!runtime.stop)
      return
    const call = request(runtime.app)
      .post('/mcp')
      .send({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: { name: 'list_projects', arguments: {} },
      })
      .then(result => result)
    await entered
    const stop = runtime.stop()
    const denied = await request(runtime.app)
      .post('/mcp')
      .send({
        jsonrpc: '2.0',
        id: 2,
        method: 'tools/call',
        params: { name: 'list_projects', arguments: {} },
      })
    expect(denied.status).toBe(503)
    expect(tools.handleToolCall).toHaveBeenCalledTimes(1)
    expect(disposed).not.toHaveBeenCalled()
    finish()
    expect((await call).body.result.content[0].text).toBe('settled')
    await stop
    expect(disposed).toHaveBeenCalledTimes(1)
    await runtime.stop()
    expect(disposed).toHaveBeenCalledTimes(1)
  }
  finally {
    finish()
    runtime.sessionManager.shutdown()
    jest.restoreAllMocks()
  }
})
