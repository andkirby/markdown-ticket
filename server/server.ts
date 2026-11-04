import * as path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { readBuildIdentity } from '@mdt/shared/utils/buildIdentity.node.js'
import { DEFAULT_PORTS } from '@mdt/shared/utils/constants.js'
import { parsePortEnv } from '@mdt/shared/utils/env.js'
import { logger } from '@mdt/shared/utils/server-logger.js'
import { installShutdownHandlers, shutdownTimeout } from '@mdt/shared/utils/shutdown.node.js'
import { config } from 'dotenv'
import { createApplication } from './app.js'
import { setupLogInterception } from './modules/system/devtools.js'
import { createDocsRouter } from './modules/system/docs.js'

// Explicit environment loading belongs to the executable only.
const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
config({ path: path.resolve(rootDir, '.env.local') })
config({ path: path.resolve(rootDir, '.env') })

if (import.meta.url === `file://${process.argv[1]}`) {
  setupLogInterception()
  const handle = createApplication({
    docsRouter: createDocsRouter(),
    buildIdentity: readBuildIdentity(new URL('./build-identity.json', import.meta.url), 'backend'),
  })
  const port = parsePortEnv('BACKEND_PORT', 'PORT', DEFAULT_PORTS.BACKEND)
  const host = process.env.API_BIND_ADDRESS?.trim() || '127.0.0.1'
  const sockets = new Set<import('node:net').Socket>()
  const server = handle.app.listen(port, host)
  server.timeout = 0
  server.keepAliveTimeout = 0
  server.requestTimeout = 0
  server.headersTimeout = 0
  server.on('connection', (socket) => {
    sockets.add(socket)
    socket.on('close', () => sockets.delete(socket))
  })
  let stopping: Promise<void> | undefined
  function stop(): Promise<void> {
    stopping ??= (async () => {
      await handle.requestWork.stop()
      await handle.runtime.stop()
      const closed = new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
      for (const socket of sockets)
        socket.destroy()
      await closed
    })()
    return stopping
  }
  installShutdownHandlers(stop, shutdownTimeout(process.env.MDT_SHUTDOWN_TIMEOUT_MS), error => logger.error('Shutdown failed', error))
  server.once('listening', () => {
    if (stopping)
      return
    logger.info(`Ticket board server running at http://${host}:${port}`)
    void handle.runtime.start().catch(async (error) => {
      logger.error('Runtime startup failed', error)
      await stop()
      process.exitCode = 1
    })
  })
  server.once('error', (error) => {
    logger.error('HTTP listener failed', error)
    void stop().finally(() => {
      process.exitCode = 1
    })
  })
}
