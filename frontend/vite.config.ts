/* eslint-disable node/prefer-global/process -- Build config, unused-imports/no-unused-vars -- Unused variables in config, unicorn/prefer-number-properties, node/handle-callback-err, style/multiline-ternary -- Config file patterns */
import type http from 'node:http'
import type { IncomingHttpHeaders } from 'node:http'
import type { Plugin } from 'vite'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { captureBuildIdentity } from '@mdt/shared/utils/buildIdentity.node.js'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// Canonical dev port defaults (mirror of shared/utils/constants.ts DEFAULT_PORTS).
// Inlined here to avoid a build-time dependency on the @mdt/shared build artifact.
const VITE_DEFAULT_PORTS = { FRONTEND: 3075, FRONTEND_PREVIEW: 3070, BACKEND: 3001 } as const

// Deprecation warnings fire from both `server.port` and `preview.port` branches;
// dedupe so each distinct scope prints at most once per process.
const portWarnings: Record<'frontend' | 'backend', boolean> = { frontend: false, backend: false }
function warnDeprecatedPort(scope: 'frontend' | 'backend', primary: string, value: number): void {
  if (portWarnings[scope])
    return
  portWarnings[scope] = true

  console.warn(
    `\n⚠️  Environment variable \`PORT\` is deprecated for the ${scope}; use \`${primary}\` instead.`
    + ` Reading ${value} from \`PORT\` for now.\n`,
  )
}

/**
 * Resolve a port from FRONTEND_PORT, falling back to a one-time deprecation
 * warning when the legacy PORT env var is set. Mirrors shared/utils/env.ts
 * `parsePortEnv` — kept local because this config loads before `shared` is built.
 */
function resolveFrontendPort(defaultValue: number): number {
  const primary = process.env.FRONTEND_PORT
  if (primary !== undefined && primary !== '') {
    const parsed = Number.parseInt(primary, 10)
    if (!Number.isNaN(parsed))
      return parsed
  }
  const legacy = process.env.PORT
  if (legacy !== undefined && legacy !== '') {
    const parsed = Number.parseInt(legacy, 10)
    if (!Number.isNaN(parsed)) {
      warnDeprecatedPort('frontend', 'FRONTEND_PORT', parsed)
      return parsed
    }
  }
  return defaultValue
}

/**
 * Resolve the backend port from BACKEND_PORT, with a one-time deprecation
 * warning when only the legacy PORT is set. Mirrors `parsePortEnv` from
 * shared/utils/env.ts. Used to drive the dev-server `/api` proxy target so
 * the proxy tracks BACKEND_PORT automatically (MDT-117).
 */
function resolveBackendPort(defaultValue: number): number {
  const primary = process.env.BACKEND_PORT
  if (primary !== undefined && primary !== '') {
    const parsed = Number.parseInt(primary, 10)
    if (!Number.isNaN(parsed))
      return parsed
  }
  const legacy = process.env.PORT
  if (legacy !== undefined && legacy !== '') {
    const parsed = Number.parseInt(legacy, 10)
    if (!Number.isNaN(parsed)) {
      warnDeprecatedPort('backend', 'BACKEND_PORT', parsed)
      return parsed
    }
  }
  return defaultValue
}

// Frontend logging state
let frontendSessionActive = false
let frontendSessionStart = null
const SESSION_TIMEOUT = 30 * 60 * 1000 // 30 minutes
const frontendLogs = []
const MAX_FRONTEND_LOGS = 1000
const streamClients = new Set<http.ServerResponse>() // SSE clients

// DEV mode logging state
let devModeActive = false
let devModeStart = null
const DEV_MODE_TIMEOUT = 60 * 60 * 1000 // 1 hour
const devModeLogs = []
const MAX_DEV_MODE_LOGS = 1000
const DEV_MODE_RATE_LIMIT = 300 // 300 logs per minute
let devModeLogCount = 0
let devModeRateLimitStart = Date.now()
const devStreamClients = new Set<http.ServerResponse>() // DEV mode SSE clients

// Status endpoint rate limiting - reduced for development
const statusRequestTimes = new Map() // IP -> last request time
const STATUS_RATE_LIMIT = 2000 // 2 seconds minimum between requests (reduced from 10s)

interface FrontendLoggingRequestLike {
  headers: IncomingHttpHeaders
  socket?: {
    remoteAddress?: string
  }
  connection?: {
    remoteAddress?: string
  }
  ip?: string
}

interface FrontendLoggingResponseLike {
  statusCode: number
  setHeader: (name: string, value: string) => void
  end: (body?: string) => void
}

function toAllowedHost(entry: string) {
  try {
    return new URL(entry).hostname
  }
  catch {
    return entry
      .replace(/^[a-z]+:\/\//i, '')
      .replace(/\/.*$/, '')
      .replace(/:\d+$/, '')
      .trim()
  }
}

function publicOriginHost(value?: string) {
  const origin = value?.trim()
  return origin ? [toAllowedHost(origin)] : []
}

export function isLoopbackAddress(address: string | undefined): boolean {
  if (!address) {
    return false
  }

  const normalizedAddress = address.trim().replace(/^\[|\]$/g, '').toLowerCase()

  if (normalizedAddress === 'localhost' || normalizedAddress === '::1' || normalizedAddress === '0:0:0:0:0:0:0:1') {
    return true
  }

  if (normalizedAddress.startsWith('::ffff:')) {
    return isLoopbackAddress(normalizedAddress.slice('::ffff:'.length))
  }

  const ipv4Parts = normalizedAddress.split('.')
  if (ipv4Parts.length !== 4) {
    return false
  }

  const [firstPart, ...remainingParts] = ipv4Parts
  return firstPart === '127' && remainingParts.every((part) => {
    if (!/^\d+$/.test(part)) {
      return false
    }

    const value = Number(part)
    return value >= 0 && value <= 255
  })
}

export function isLocalFrontendLoggingRequest(req: FrontendLoggingRequestLike): boolean {
  const remoteAddress = req.socket?.remoteAddress || req.connection?.remoteAddress || req.ip
  return isLoopbackAddress(remoteAddress)
}

export function rejectNonLocalFrontendLoggingRequest(
  req: FrontendLoggingRequestLike,
  res: FrontendLoggingResponseLike,
): boolean {
  if (isLocalFrontendLoggingRequest(req)) {
    return false
  }

  res.statusCode = 403
  res.setHeader('Content-Type', 'application/json')
  res.end(JSON.stringify({ error: 'Forbidden' }))
  return true
}

export function parseFrontendLogsRequestBody(body: string): { ok: true, logs?: unknown[] } | { ok: false } {
  try {
    const parsedBody = JSON.parse(body) as { logs?: unknown[] }
    return { ok: true, logs: parsedBody.logs }
  }
  catch {
    return { ok: false }
  }
}

// Vite plugin for frontend logging endpoints
function frontendLoggingPlugin() {
  return {
    name: 'frontend-logging',
    configureServer(server) {
      // Disable Vite HTTP server timeouts for SSE connections
      // Node.js defaults: keepAliveTimeout=5s, requestTimeout=300s — both kill long-lived SSE
      server.middlewares.use('/api/events', (req, res, next) => {
        if (req.headers.accept?.includes('text/event-stream')) {
          req.setTimeout(0)
          res.setTimeout(0)
          if (req.socket) {
            req.socket.setTimeout(0)
            req.socket.setKeepAlive(true)
          }
        }
        next()
      })

      // Also disable server-level timeouts (covers Bun where socket APIs may be no-ops)
      if (server.httpServer) {
        server.httpServer.timeout = 0
        server.httpServer.keepAliveTimeout = 0
        server.httpServer.requestTimeout = 0
        server.httpServer.headersTimeout = 0
      }

      server.middlewares.use('/api/frontend/logs/status', (req, res, next) => {
        if (req.method === 'GET') {
          if (rejectNonLocalFrontendLoggingRequest(req, res)) {
            return
          }

          // Rate limiting for status endpoint - improved IP detection for Docker
          const clientIP = req.headers['x-forwarded-for']
            || req.headers['x-real-ip']
            || req.connection?.remoteAddress
            || req.socket?.remoteAddress
            || req.ip
            || 'unknown'
          const now = Date.now()
          void statusRequestTimes.get(clientIP) // Retrieved for potential rate limiting (currently disabled)

          // Temporarily disable rate limiting for development
          // if (lastRequest && (now - lastRequest) < STATUS_RATE_LIMIT) {
          //   const waitTime = STATUS_RATE_LIMIT - (now - lastRequest);
          //   console.log(`[Frontend Logs] Rate limited IP: ${clientIP}, Last: ${lastRequest}, Now: ${now}, Wait: ${waitTime}ms`);
          //   res.statusCode = 429;
          //   res.setHeader('Content-Type', 'application/json');
          //   res.setHeader('Retry-After', Math.ceil(waitTime / 1000).toString());
          //   res.end(JSON.stringify({
          //     error: 'Rate limited',
          //     waitTime: Math.ceil(waitTime / 1000),
          //     clientIP: clientIP,
          //     lastRequest: lastRequest,
          //     currentTime: now
          //   }));
          //   return;
          // }

          statusRequestTimes.set(clientIP, now)

          // Debug logging for rate limiting issues
          console.log(`[Frontend Logs] Status check from IP: ${clientIP}, Session active: ${frontendSessionActive}`)

          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({
            active: frontendSessionActive,
            sessionStart: frontendSessionStart,
            timeRemaining: frontendSessionActive ? (SESSION_TIMEOUT - (Date.now() - frontendSessionStart)) : null,
            clientIP,
            rateLimit: STATUS_RATE_LIMIT,
          }))
        }
        else {
          next()
        }
      })

      server.middlewares.use('/api/frontend/logs/start', (req, res, next) => {
        if (req.method === 'POST') {
          if (rejectNonLocalFrontendLoggingRequest(req, res)) {
            return
          }

          frontendSessionActive = true
          frontendSessionStart = Date.now()
          console.log('🔍 Frontend logging session started')
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ status: 'started', sessionStart: frontendSessionStart }))
        }
        else {
          next()
        }
      })

      server.middlewares.use('/api/frontend/logs/stop', (req, res, next) => {
        if (req.method === 'POST') {
          if (rejectNonLocalFrontendLoggingRequest(req, res)) {
            return
          }

          frontendSessionActive = false
          frontendSessionStart = null
          console.log('🔍 Frontend logging session stopped')
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ status: 'stopped' }))
        }
        else {
          next()
        }
      })

      // SSE streaming endpoint
      server.middlewares.use('/api/frontend/logs/stream', (req, res, next) => {
        if (req.method === 'GET') {
          if (rejectNonLocalFrontendLoggingRequest(req, res)) {
            return
          }

          // Set SSE headers
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Cache-Control',
          })

          // Send initial connection event
          res.write(`data: {"type":"connection","status":"connected","timestamp":${Date.now()}}\n\n`)

          // Add client to stream
          streamClients.add(res)
          console.log(`SSE client connected. Total clients: ${streamClients.size}`)

          // Handle client disconnect
          req.on('close', () => {
            console.log('SSE client disconnected')
            streamClients.delete(res)
          })

          req.on('aborted', () => {
            console.log('SSE client aborted')
            streamClients.delete(res)
          })
        }
        else {
          next()
        }
      })

      // Cache clear endpoint
      server.middlewares.use('/api/cache/clear', (req, res, next) => {
        if (req.method === 'POST') {
        // Call backend to clear cache
          const backendUrl = process.env.VITE_BACKEND_URL || `http://localhost:${resolveBackendPort(VITE_DEFAULT_PORTS.BACKEND)}`
          fetch(`${backendUrl}/api/cache/clear`, { method: 'POST' })
            .then(response => response.json())
            .then(() => {
              console.log('🔄 Config cache cleared via frontend')
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({
                success: true,
                message: 'Config cache cleared successfully',
                timestamp: new Date().toISOString(),
              }))
            })
            .catch(() => {
              console.log('⚠️ Backend cache clear failed, continuing anyway')
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({
                success: true,
                message: 'Cache clear requested (backend may be unavailable)',
                timestamp: new Date().toISOString(),
              }))
            })
        }
        else {
          next()
        }
      })

      // DEV mode rate limiting helper
      const checkDevModeRateLimit = () => {
        const now = Date.now()
        if (now - devModeRateLimitStart > 60000) {
          devModeLogCount = 0
          devModeRateLimitStart = now
        }
        return devModeLogCount < DEV_MODE_RATE_LIMIT
      }

      // DEV mode status endpoint
      server.middlewares.use('/api/frontend/dev-logs/status', (req, res, next) => {
        if (req.method === 'GET') {
          const now = Date.now()

          // Auto-disable after timeout
          if (devModeActive && devModeStart && (now - devModeStart) > DEV_MODE_TIMEOUT) {
            devModeActive = false
            devModeStart = null
            console.log('🛠️ DEV mode logging auto-disabled after 1 hour timeout')
          }

          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({
            active: devModeActive,
            sessionStart: devModeStart,
            timeRemaining: devModeActive && devModeStart ? (DEV_MODE_TIMEOUT - (now - devModeStart)) : null,
            rateLimit: {
              limit: DEV_MODE_RATE_LIMIT,
              current: devModeLogCount,
              resetTime: devModeRateLimitStart + 60000,
            },
          }))
        }
        else {
          next()
        }
      })

      // DEV mode logs endpoint
      server.middlewares.use('/api/frontend/dev-logs', (req, res, next) => {
        if (req.method === 'POST') {
          if (!devModeActive) {
            res.statusCode = 403
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({
              error: 'DEV mode not active',
              message: 'DEV mode logging is not currently active',
            }))
            return
          }

          if (!checkDevModeRateLimit()) {
            res.statusCode = 429
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({
              error: 'Rate limit exceeded',
              message: 'DEV mode logging rate limit of 300 logs per minute exceeded',
            }))
            return
          }

          let body = ''
          req.on('data', chunk => body += chunk)
          req.on('end', () => {
            const { logs } = JSON.parse(body)
            if (logs && Array.isArray(logs)) {
              devModeLogs.push(...logs)
              devModeLogCount += logs.length
              if (devModeLogs.length > MAX_DEV_MODE_LOGS) {
                devModeLogs.splice(0, devModeLogs.length - MAX_DEV_MODE_LOGS)
              }
              console.log(`🛠️ DEV: Received ${logs.length} frontend log entries`)

              // Broadcast logs to DEV mode SSE clients
              logs.forEach((log) => {
                devStreamClients.forEach((client) => {
                  try {
                    client.write(`data: ${JSON.stringify({
                      type: 'dev-log',
                      timestamp: log.timestamp,
                      level: log.level,
                      message: log.message,
                      url: log.url,
                    })}\n\n`)
                  }
                  catch {
                    devStreamClients.delete(client)
                  }
                })
              })
            }
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({
              received: logs?.length || 0,
              rateLimit: {
                remaining: DEV_MODE_RATE_LIMIT - devModeLogCount,
                resetTime: devModeRateLimitStart + 60000,
              },
            }))
          })
        }
        else if (req.method === 'GET') {
          if (!devModeActive) {
            res.statusCode = 403
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({
              error: 'DEV mode not active',
              message: 'DEV mode logging is not currently active',
            }))
            return
          }

          const url = new URL(req.url, `http://${req.headers.host}`)
          const lines = Math.min(Number.parseInt(url.searchParams.get('lines')) || 20, MAX_DEV_MODE_LOGS)
          const filter = url.searchParams.get('filter')

          let filteredLogs = devModeLogs
          if (filter) {
            filteredLogs = devModeLogs.filter(log =>
              log.message.toLowerCase().includes(filter.toLowerCase()),
            )
          }

          const recentLogs = filteredLogs.slice(-lines)
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({
            logs: recentLogs,
            total: filteredLogs.length,
            devMode: true,
            timeRemaining: devModeStart ? (DEV_MODE_TIMEOUT - (Date.now() - devModeStart)) : null,
          }))
        }
        else {
          next()
        }
      })

      server.middlewares.use('/api/frontend/logs', (req, res, next) => {
        if (req.method === 'POST') {
          if (rejectNonLocalFrontendLoggingRequest(req, res)) {
            return
          }

          let body = ''
          req.on('data', chunk => body += chunk)
          req.on('end', () => {
            const parsedBody = parseFrontendLogsRequestBody(body)
            if (!parsedBody.ok) {
              res.statusCode = 400
              res.setHeader('Content-Type', 'application/json')
              res.end(JSON.stringify({ error: 'Invalid JSON' }))
              return
            }

            const { logs } = parsedBody
            if (logs && Array.isArray(logs)) {
              frontendLogs.push(...logs)
              if (frontendLogs.length > MAX_FRONTEND_LOGS) {
                frontendLogs.splice(0, frontendLogs.length - MAX_FRONTEND_LOGS)
              }
              console.log(`📝 Received ${logs.length} frontend log entries`)

              // Broadcast logs to SSE clients
              logs.forEach((log) => {
                streamClients.forEach((client) => {
                  try {
                    client.write(`data: ${JSON.stringify({
                      type: 'log',
                      timestamp: log.timestamp,
                      level: log.level,
                      message: log.message,
                      url: log.url,
                    })}\n\n`)
                  }
                  catch {
                  // Remove broken clients
                    streamClients.delete(client)
                  }
                })
              })
            }
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ received: logs?.length || 0 }))
          })
        }
        else if (req.method === 'GET') {
          if (rejectNonLocalFrontendLoggingRequest(req, res)) {
            return
          }

          const url = new URL(req.url, `http://${req.headers.host}`)
          const lines = Math.min(Number.parseInt(url.searchParams.get('lines')) || 20, MAX_FRONTEND_LOGS)
          const filter = url.searchParams.get('filter')

          let filteredLogs = frontendLogs
          if (filter) {
            filteredLogs = frontendLogs.filter(log =>
              log.message.toLowerCase().includes(filter.toLowerCase()),
            )
          }

          const recentLogs = filteredLogs.slice(-lines)
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ logs: recentLogs, total: filteredLogs.length }))
        }
        else {
          next()
        }
      })
    },
  }
}

// Plugin to inject environment variables into HTML
function envInjectionPlugin() {
  return {
    name: 'env-injection',
    transformIndexHtml(html, context) {
    // Access Vite's environment variables from the config
      const autoStartValue = context.server?.config?.env?.VITE_FRONTEND_LOGGING_AUTOSTART === 'true'
        || process.env.VITE_FRONTEND_LOGGING_AUTOSTART === 'true'

      // Debug: Uncomment the line below to debug environment variable injection
      // console.log('🔍 Environment variable debug:', { viteEnv: context.server?.config?.env?.VITE_FRONTEND_LOGGING_AUTOSTART, autoStartValue });

      const scriptTag = `    <script>
      // Inject environment variable for mcp-logger.js
      window.VITE_FRONTEND_LOGGING_AUTOSTART = ${JSON.stringify(autoStartValue)};
    </script>`

      // Insert the script tag before the mcp-logger.js script
      return html.replace(
        '    <!-- MCP Logger - loads before React, works even when app is broken -->',
        `    <!-- Environment variables injection -->
${scriptTag}
    <!-- MCP Logger - loads before React, works even when app is broken -->`,
      )
    },
  }
}

/**
 * Content-Security-Policy for the app shell, delivered as a meta tag so every
 * way of serving it carries the same policy: Vite dev, Vite preview and the
 * nginx image.
 *
 * The app renders untrusted markdown in an origin whose API can write project
 * files. DOMPurify is the first barrier. This is the second: a script that is
 * not part of the bundle does not run, which covers inline handlers and
 * `javascript:` URLs that reach the DOM by any path.
 *
 * Inline scripts the shell itself contains (env injection, the React refresh
 * preamble in dev) are allowed by hash, so this hook must run last.
 * `frame-ancestors` is not valid in a meta tag; framing stays with the
 * `X-Frame-Options` header.
 *
 * @param directBackendOrigin Set when the browser calls the backend directly
 *   (VITE_BACKEND_URL) instead of through the same-origin `/api` proxy.
 */
const APP_SHELL_PATH = '/index.html'

function contentSecurityPolicyPlugin(directBackendOrigin: string | undefined): Plugin {
  return {
    name: 'content-security-policy',
    transformIndexHtml: {
      order: 'post',
      handler(html, context) {
        // Vite's dev server passes every HTML file under the root through this
        // hook. Only the app shell renders untrusted content; the styleguide
        // page keeps its own scripts.
        if (context.path !== APP_SHELL_PATH) {
          return html
        }

        const inlineScriptHashes = Array.from(
          html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g),
          ([, body]) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`,
        )
        const backend = directBackendOrigin ? [directBackendOrigin] : []
        // Vite's HMR socket; `'self'` does not cover ws: in every browser.
        const hmr = context.server ? ['ws:', 'wss:'] : []

        const policy = [
          ['default-src', `'self'`],
          ['script-src', `'self'`, ...inlineScriptHashes],
          // React style props, Mermaid and Prism all write inline styles.
          ['style-src', `'self'`, `'unsafe-inline'`],
          // Markdown documents embed remote images.
          ['img-src', `'self'`, 'data:', 'blob:', 'https:', 'http:'],
          ['font-src', `'self'`, 'data:'],
          ['connect-src', `'self'`, ...backend, ...hmr],
          ['frame-src', `'self'`],
          ['object-src', `'none'`],
          ['base-uri', `'self'`],
          ['form-action', `'self'`],
        ].map(directive => directive.join(' ')).join('; ')

        // The policy governs only what the parser meets after it, so it sits first.
        const charset = '<meta charset="UTF-8" />'
        if (!html.includes(charset)) {
          throw new Error(`index.html has no ${charset}; cannot place the Content-Security-Policy`)
        }

        return html.replace(
          charset,
          `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`,
        )
      },
    },
  }
}

/** Origin of an absolute http(s) URL, or undefined when unset or malformed. */
function httpOrigin(value: string | undefined): string | undefined {
  try {
    const url = new URL(value ?? '')
    return ['http:', 'https:'].includes(url.protocol) ? url.origin : undefined
  }
  catch {
    return undefined
  }
}

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env vars from .env and .env.local at the REPO ROOT (Vite's loadEnv
  // returns an object but does not populate process.env). Operator env files
  // stay at the repository root even though this config lives in frontend/ and
  // runs with cwd=frontend/. Mirror file-only values into process.env without
  // overriding real env (e.g. Docker compose) so the port resolvers
  // resolveFrontendPort/resolveBackendPort honor .env. (MDT-117)
  const env = loadEnv(mode, path.resolve(__dirname, '..'), '')
  for (const [k, v] of Object.entries(env)) {
    if (process.env[k] === undefined)
      process.env[k] = v
  }

  // Precedence: VITE_BACKEND_URL (real env — e.g. Docker compose — wins because
  // the mirror loop above never overrides it, then .env/.env.local file values)
  // → localhost on the resolved backend port (BACKEND_PORT, legacy PORT, then 3001).
  // MDT-117: DOCKER_BACKEND_URL was a duplicate of VITE_BACKEND_URL and is gone.
  const backendUrl = process.env.VITE_BACKEND_URL || `http://localhost:${resolveBackendPort(VITE_DEFAULT_PORTS.BACKEND)}`

  // Shared API proxy — dev and preview both forward /api to the backend.
  // MDT-157 UAT 2026-08-06: changeOrigin must be false so the backend sees the
  // real browser Host header, which the loopback-host no-auth carve-out keys
  // off. With changeOrigin:true the backend would see Host: localhost:3001 for
  // every proxied request and could not distinguish local from tunnel. Aligns
  // dev with nginx.conf (`Host $host`) used in Docker.
  const apiProxy = {
    '/api/events': {
      target: backendUrl,
      changeOrigin: false,
      secure: false,
      // SSE connections must never timeout at the proxy level
      timeout: 0,
      proxyTimeout: 0,
    },
    '/api': {
      target: backendUrl,
      changeOrigin: false,
      secure: false,
    },
    '/api-docs': {
      target: backendUrl,
      changeOrigin: false,
      secure: false,
    },
  }

  // Allowed hosts for Vite dev server (for tunneling/custom domains)
  const additionalHosts = publicOriginHost(env.PUBLIC_ORIGIN || process.env.PUBLIC_ORIGIN)
  const allowedHosts = [
    '.loca.lt',
    '.trycloudflare.com',
    '.ngrok-free.app',
    ...additionalHosts,
  ]

  // MDT-157 UAT 2026-08-06: default the listen socket to loopback so a
  // tunnel/LAN client cannot reach the frontend proxy and forge Host: localhost
  // against the backend. Operators who want LAN/tunnel reach set
  // VITE_SERVER_HOST=0.0.0.0 explicitly and accept that loopback bypass is
  // then forgeable from that network.
  const serverHost = env.VITE_SERVER_HOST || process.env.VITE_SERVER_HOST || '127.0.0.1'

  return {
    // Frontend root is frontend/ (this config runs with cwd=frontend/); the
    // operator env files (.env, .env.local) intentionally stay at the repo root.
    envDir: path.resolve(__dirname, '..'),
    plugins: [
      react(),
      frontendLoggingPlugin(),
      envInjectionPlugin(),
      contentSecurityPolicyPlugin(httpOrigin(process.env.VITE_BACKEND_URL)),
    ],
    build: {
      chunkSizeWarningLimit: 1500,
      // Emit the production bundle to the repo-root dist/ — the location
      // start.sh and the Dockerfile/nginx static serving expect.
      outDir: path.resolve(__dirname, '../dist'),
      emptyOutDir: true,
    },
    define: {
      'import.meta.env.MDT_BUILD_IDENTITY': JSON.stringify(captureBuildIdentity('frontend', path.resolve(__dirname, '..'))),
      // Inject the resolved backend port so non-browser code can build an absolute
      // backend URL without hardcoding it. Browser code uses same-origin through the
      // /api proxy (which tracks BACKEND_PORT) and never needs this. (MDT-117)
      'import.meta.env.VITE_BACKEND_PORT': JSON.stringify(resolveBackendPort(VITE_DEFAULT_PORTS.BACKEND)),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        '@mdt/shared': path.resolve(__dirname, '../shared/dist'),
      },
      // One React forever. Without dedupe, a dependency pre-bundled in a
      // separate optimizer session (e.g. a package added while the dev server
      // was running) can carry its own React copy — its hooks then hit a null
      // dispatcher and React unmounts the whole tree (MDT-248 UAT r8).
      dedupe: ['react', 'react-dom'],
    },
    server: {
      host: serverHost,
      port: resolveFrontendPort(VITE_DEFAULT_PORTS.FRONTEND),
      strictPort: true,
      allowedHosts,
      proxy: apiProxy,
    },
    preview: {
      host: serverHost,
      port: resolveFrontendPort(VITE_DEFAULT_PORTS.FRONTEND_PREVIEW),
      strictPort: true,
      allowedHosts,
      proxy: apiProxy,
    },
  }
})
