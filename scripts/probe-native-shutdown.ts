#!/usr/bin/env bun
/** Native signal acceptance against compiled executables; owns only disposable children/data. */
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = realpathSync(fileURLToPath(new URL('..', import.meta.url)))
const temporary = realpathSync(mkdtempSync(join(tmpdir(), 'mdt-native-stop-')))
const node = Bun.which('node')
assert(node, 'Compiled native probe requires Node')
const config = join(temporary, 'config')
const project = join(temporary, 'probe')
mkdirSync(join(config, 'projects'), { recursive: true })
mkdirSync(join(project, 'docs/CRs'), { recursive: true })
writeFileSync(
  join(project, '.mdt-config.toml'),
  '[project]\ncode="PRB"\nname="Shutdown Probe"\nid="probe"\nticketsPath="docs/CRs"\n',
)
writeFileSync(
  join(config, 'projects/probe.toml'),
  `[project]\npath=${JSON.stringify(project)}\nactive=true\n[metadata]\ndateRegistered="2026-11-04"\nlastAccessed="2026-11-04"\nversion="1.0.0"\n`,
)
const ticket = join(project, 'docs/CRs/PRB-001-preserved.md')
const original = `---\ncode: PRB-001\ncreationId: ${randomUUID()}\nstatus: Proposed\ntype: Research\npriority: Medium\ndateCreated: 2026-11-04T00:00:00.000Z\n---\n\n# Shutdown fixture\n`
const preload = join(temporary, 'observe.mjs')
writeFileSync(
  preload,
  `import { appendFileSync, writeFileSync } from 'node:fs';
import { MCPTools } from ${JSON.stringify(pathToFileURL(join(root, 'mcp-server/dist/tools/index.js')).href)};
import { SessionManager } from ${JSON.stringify(pathToFileURL(join(root, 'mcp-server/dist/transports/sessionManager.js')).href)};
import { TicketService } from ${JSON.stringify(pathToFileURL(join(root, 'server/dist/services/TicketService.js')).href)};
import { ProjectService } from ${JSON.stringify(pathToFileURL(join(root, 'shared/dist/services/ProjectService.js')).href)};
const marker = process.env.PROBE_MARKER;
const delay = async () => new Promise(resolve => setTimeout(resolve, Number(process.env.PROBE_DELAY_MS)));
for (const signal of ['SIGTERM','SIGINT']) process.on(signal,()=>writeFileSync(marker+'.signal',signal));
for (const [target, method] of [[TicketService.prototype,'updateCRPartial'],[MCPTools.prototype,'handleToolCall']]) {
 const original = target[method]; target[method] = async function(...args) { appendFileSync(marker+'.admitted','x'); await delay(); const result = await original.apply(this,args); appendFileSync(marker+'.settled','x'); return result; };
}
const shutdown=SessionManager.prototype.shutdown; SessionManager.prototype.shutdown=function(...args){appendFileSync(marker+'.disposed','x');return shutdown.apply(this,args);};
if(process.env.PROBE_START_DELAY) { const original=ProjectService.prototype.resolveCurrentProject; ProjectService.prototype.resolveCurrentProject=async function(...args){writeFileSync(marker+'.startup','yes');await new Promise(r=>setTimeout(r,600));const result=await original.apply(this,args);writeFileSync(marker+'.startup-settled','yes');return result;}; }
`,
)
const token = randomUUID()
const environment = Object.fromEntries(
  ['PATH', 'HOME', 'USER', 'TMPDIR'].flatMap(key =>
    process.env[key] ? [[key, process.env[key]]] : [],
  ),
)
Object.assign(environment, {
  CONFIG_DIR: config,
  NODE_ENV: 'test',
  API_SECURITY_AUTH: 'true',
  API_AUTH_TOKEN: token,
  API_LOCAL_HOST_BYPASS: 'false',
  API_BIND_ADDRESS: '127.0.0.1',
  MCP_QUIET: 'true',
  MCP_SECURITY_AUTH: 'true',
  MCP_AUTH_TOKEN: token,
  MCP_BIND_ADDRESS: '127.0.0.1',
  MCP_SECURITY_ORIGIN_VALIDATION: 'false',
  MCP_SECURITY_RATE_LIMITING: 'false',
  MDT_PROJECTION_STREAM_ROLLOUT: 'false',
})
const headers = {
  'Content-Type': 'application/json',
  'Authorization': `Bearer ${token}`,
}
type Kind = 'backend' | 'http' | 'stdio'
async function port() {
  const server = createServer()
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  assert(address && typeof address !== 'string')
  await new Promise<void>(resolve => server.close(() => resolve()))
  return address.port
}
async function until(
  check: () => boolean | Promise<boolean>,
  description: string,
) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (await check())
      return
    await new Promise(resolve => setTimeout(resolve, 10))
  }
  throw new Error(`Timed out: ${description}`)
}
function rpc(id: number, method: string, params: object = {}) {
  return { jsonrpc: '2.0', id, method, params }
}
const children = new Set<ReturnType<typeof spawn>>()
const observations: object[] = []
async function cleanup(child: ReturnType<typeof spawn>) {
  if (child.exitCode !== null || child.signalCode)
    return
  const done = new Promise(resolve => child.once('exit', resolve))
  child.kill('SIGTERM')
  const fallback = setTimeout(() => child.kill('SIGKILL'), 2000)
  await done
  clearTimeout(fallback)
}
async function scenario(
  kind: Kind,
  signal: 'SIGTERM' | 'SIGINT' | null,
  mode: 'active' | 'timeout' | 'idle' | 'disconnect' | 'startup' = 'active',
) {
  writeFileSync(ticket, original)
  const marker = join(temporary, randomUUID())
  const listenerPort = await port()
  const url = `http://127.0.0.1:${listenerPort}`
  const child = spawn(
    node!,
    [
      '--import',
      preload,
      join(
        root,
        kind === 'backend'
          ? 'server/dist/server.js'
          : 'mcp-server/dist/index.js',
      ),
      '--quiet',
    ],
    {
      cwd: temporary,
      env: {
        ...environment,
        BACKEND_PORT: String(listenerPort),
        MCP_HTTP_PORT: String(listenerPort),
        MCP_HTTP_ENABLED: kind === 'stdio' ? 'false' : 'true',
        PROBE_MARKER: marker,
        PROBE_DELAY_MS: '350',
        MDT_SHUTDOWN_TIMEOUT_MS: mode === 'timeout' ? '50' : '4000',
        ...(mode === 'startup' ? { PROBE_START_DELAY: 'true' } : {}),
      },
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  )
  children.add(child)
  let stderr = ''
  let buffer = ''
  const replies = new Map<
    number,
    { jsonrpc: string, id?: number, result?: unknown, error?: unknown }
  >()
  child.stderr?.on('data', (chunk) => {
    stderr = (stderr + String(chunk)).slice(-5000)
  })
  child.stdout?.on('data', (chunk) => {
    if (kind !== 'stdio')
      return
    buffer += String(chunk)
    while (buffer.includes('\n')) {
      const index = buffer.indexOf('\n')
      const line = buffer.slice(0, index)
      buffer = buffer.slice(index + 1)
      const reply = JSON.parse(line)
      assert.equal(
        reply.jsonrpc,
        '2.0',
        'MCP stdout must remain protocol-only',
      )
      if (typeof reply.id === 'number')
        replies.set(reply.id, reply)
    }
  })
  const send = (message: object) =>
    child.stdin?.write(`${JSON.stringify(message)}\n`)
  const exit = new Promise<number | null>(resolve =>
    child.once('exit', resolve),
  )
  let stream: Pick<ReadableStreamDefaultReader<Uint8Array>, 'read' | 'cancel'> | undefined
  try {
    if (mode === 'startup') {
      await until(() => existsSync(`${marker}.startup`), 'startup reached')
      child.kill(signal!)
      await until(() => existsSync(`${marker}.signal`), 'signal observed')
      child.kill(signal!)
      assert.equal(await exit, 0, stderr)
      assert(
        existsSync(`${marker}.startup-settled`),
        'startup must settle before clean exit',
      )
      observations.push({ kind, signal, mode, settled: true })
      return
    }
    if (kind === 'stdio') {
      send(
        rpc(1, 'initialize', {
          protocolVersion: '2025-06-18',
          capabilities: {},
          clientInfo: { name: 'shutdown-probe', version: '1' },
        }),
      )
      await until(() => replies.has(1), 'stdio initialize')
      send({ jsonrpc: '2.0', method: 'notifications/initialized' })
    }
    else {
      await until(async () => {
        assert.equal(child.exitCode, null, stderr)
        try {
          return (
            await fetch(
              `${url}${kind === 'backend' ? '/api/health' : '/health'}`,
            )
          ).ok
        }
        catch {
          return false
        }
      }, 'native readiness')
      if (mode !== 'timeout') {
        const response = await fetch(
          `${url}${kind === 'backend' ? '/api/events' : '/mcp'}`,
          { headers: { ...headers, Accept: 'text/event-stream' } },
        )
        assert.equal(response.status, 200)
        stream = response.body!.getReader()
        await stream.read()
      }
    }
    if (mode === 'idle') {
      child.kill(signal!)
      assert.equal(await exit, 0, stderr)
      observations.push({ kind, signal, mode, settled: true })
      return
    }
    const aborted = new AbortController()
    let result: Promise<{
      completed: boolean
      status?: number
      body?: unknown
    }>
    if (kind === 'stdio') {
      send(rpc(2, 'tools/call', { name: 'list_projects', arguments: {} }))
      result = until(
        () => replies.has(2) || child.exitCode !== null,
        'stdio response',
      ).then(() => ({ completed: replies.has(2), body: replies.get(2) }))
    }
    else {
      result = fetch(
        `${url}${kind === 'backend' ? '/api/projects/probe/crs/PRB-001' : '/mcp'}`,
        {
          method: kind === 'backend' ? 'PATCH' : 'POST',
          headers,
          signal: aborted.signal,
          body: JSON.stringify(
            kind === 'backend'
              ? { priority: 'High' }
              : rpc(2, 'tools/call', { name: 'list_projects', arguments: {} }),
          ),
        },
      ).then(
        async response => ({
          completed: true,
          status: response.status,
          body: JSON.parse(await response.text()),
        }),
        () => ({ completed: false }),
      )
    }
    await until(
      () => existsSync(`${marker}.admitted`),
      'actual operation admitted',
    )
    if (mode === 'disconnect')
      aborted.abort()
    if (signal) {
      child.kill(signal)
      if (mode !== 'timeout') {
        await until(() => existsSync(`${marker}.signal`), 'signal observed')
        child.kill(signal)
        if (kind !== 'stdio') {
          const late = await fetch(
            `${url}${kind === 'backend' ? '/api/system/build' : '/mcp'}`,
            {
              method: kind === 'backend' ? 'GET' : 'POST',
              headers,
              ...(kind === 'backend'
                ? {}
                : { body: JSON.stringify(rpc(3, 'resources/list')) }),
            },
          ).catch(() => ({ status: 0 }))
          assert.equal(
            late.status,
            503,
            'Late dispatch must be rejected during drain',
          )
        }
      }
    }
    const response = await result
    if (!signal) {
      await until(() => existsSync(`${marker}.settled`), 'control settled')
      child.kill('SIGTERM')
    }
    const code = await exit
    if (mode === 'timeout') {
      assert.equal(
        code,
        1,
        'An unresolved deadline must not exit successfully',
      )
      assert(!existsSync(`${marker}.settled`))
      assert.match(stderr, /shutdown|unresolved|deadline/i)
    }
    else {
      assert.equal(code, 0, stderr)
      assert(
        existsSync(`${marker}.settled`),
        'Admitted operation was abandoned before exit',
      )
      assert.equal(
        readFileSync(`${marker}.settled`, 'utf8'),
        'x',
        'Admitted operation settles exactly once',
      )
      assert.equal(readFileSync(`${marker}.admitted`, 'utf8'), 'x')
      if (mode !== 'disconnect')
        assert(response.completed, 'Signal must preserve admitted response')
      if (kind === 'backend')
        assert.match(readFileSync(ticket, 'utf8'), /priority: High/)
      if (kind === 'http')
        assert.equal(readFileSync(`${marker}.disposed`, 'utf8'), 'x')
      if (kind === 'stdio') {
        assert(replies.get(2)?.result)
        assert.equal(buffer.trim(), '')
      }
    }
    observations.push({
      kind,
      signal,
      mode,
      exitCode: code,
      settled: mode !== 'timeout',
    })
    console.log(`PASS ${kind} ${signal ?? 'control'} ${mode}`)
  }
  finally {
    if (stream)
      await stream.cancel().catch(() => {})
    await cleanup(child)
  }
}
const sentinel = spawn(node!, ['-e', 'setInterval(()=>{},1000)'], {
  stdio: 'ignore',
})
children.add(sentinel)
try {
  for (const kind of ['backend', 'http', 'stdio'] as const) {
    await scenario(kind, null)
    for (const signal of ['SIGTERM', 'SIGINT'] as const)
      await scenario(kind, signal)
    await scenario(kind, 'SIGTERM', 'timeout')
    for (const signal of ['SIGTERM', 'SIGINT'] as const)
      await scenario(kind, signal, 'idle')
  }
  await scenario('backend', 'SIGTERM', 'disconnect')
  await scenario('http', 'SIGTERM', 'startup')
  assert.equal(sentinel.exitCode, null)
  assert.equal(sentinel.signalCode, null)
  assert.equal(observations.length, 20)
  console.log(
    `PASS: ${observations.length} compiled native shutdown scenarios`,
  )
}
finally {
  for (const child of children) await cleanup(child)
  rmSync(temporary, { recursive: true, force: true })
}
