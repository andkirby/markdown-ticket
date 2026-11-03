#!/usr/bin/env bun
/** Verify actual compiled native consumers from an unrelated cwd without Git in PATH. */
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { cpSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { BuildIdentitySchema } from '@mdt/domain-contracts'

const root = fileURLToPath(new URL('..', import.meta.url))
const temporary = realpathSync(mkdtempSync(join(tmpdir(), 'mdt-compiled-identity-')))
const node = Bun.which('node')
assert(node, 'Node must be available for compiled native acceptance')
const directories = { backend: 'server', cli: 'cli', mcp: 'mcp-server' } as const
const artifact = (component: keyof typeof directories) => join(temporary, directories[component], 'dist')
const token = 'identity-probe-owner'
const env = { ...process.env, PATH: '', CONFIG_DIR: join(temporary, 'config'), NODE_ENV: 'test', API_SECURITY_AUTH: 'true', API_AUTH_TOKEN: token, API_LOCAL_HOST_BYPASS: 'false', MCP_QUIET: 'true', MCP_HTTP_ENABLED: 'false', MCP_SECURITY_AUTH: 'true', MCP_AUTH_TOKEN: token, MCP_SECURITY_ORIGIN_VALIDATION: 'false', MCP_SECURITY_RATE_LIMITING: 'false' }

function manifest(component: keyof typeof directories) {
  return BuildIdentitySchema.parse(JSON.parse(readFileSync(join(artifact(component), 'build-identity.json'), 'utf8')))
}
async function port() {
  const server = createServer()
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  assert(address && typeof address !== 'string')
  const value = address.port
  await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve()))
  return value
}
async function waitForUrl(url: string, child: ReturnType<typeof spawn>) {
  for (let attempt = 0; attempt < 100; attempt++) {
    assert(child.exitCode === null, 'Compiled process exited before readiness')
    try {
      const response = await fetch(url)
      if (response.ok)
        return
    }
    catch { /* Disposable listener is still starting. */ }
    await new Promise(resolve => setTimeout(resolve, 100))
  }
  throw new Error(`Disposable process did not become ready: ${url}`)
}
async function stop(child: ReturnType<typeof spawn>) {
  if (child.exitCode !== null || child.signalCode)
    return
  const stopped = new Promise(resolve => child.once('exit', resolve))
  child.kill('SIGTERM')
  const fallback = setTimeout(() => child.kill('SIGKILL'), 1000)
  await stopped
  clearTimeout(fallback)
}

try {
  writeFileSync(join(temporary, 'package.json'), '{"type":"module"}')
  symlinkSync(join(root, 'node_modules'), join(temporary, 'node_modules'), 'dir')
  // Preserve the native monorepo output layout: server tsc-alias emits relative shared imports.
  for (const directory of ['server', 'cli', 'mcp-server', 'shared', 'domain-contracts'])
    cpSync(join(root, directory, 'dist'), join(temporary, directory, 'dist'), { recursive: true })
  for (const name of ['backend', 'cli', 'mcp'] as const)
    assert.equal(manifest(name).component, name)

  const cli = spawnSync(node, [join(artifact('cli'), 'index.js'), 'version', '--json'], { cwd: temporary, env, encoding: 'utf8', timeout: 10000 })
  assert.equal(cli.status, 0, cli.stderr)
  assert.deepEqual(JSON.parse(cli.stdout).data.build, manifest('cli'))
  const yaml = spawnSync(node, [join(artifact('cli'), 'index.js'), 'version', '--yaml'], { cwd: temporary, env, encoding: 'utf8', timeout: 10000 })
  assert.equal(yaml.status, 0, yaml.stderr)
  assert(yaml.stdout.includes(manifest('cli').buildId ?? 'buildId: null'))

  const backendPort = await port()
  const backend = spawn(node, [join(artifact('backend'), 'server.js')], { cwd: temporary, env: { ...env, BACKEND_PORT: String(backendPort), API_BIND_ADDRESS: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe'] })
  let backendErrors = ''
  backend.stderr?.on('data', (chunk) => {
    backendErrors = `${backendErrors}${chunk}`.slice(-4000)
  })
  backend.stdout?.resume()
  try {
    await waitForUrl(`http://127.0.0.1:${backendPort}/api/health`, backend).catch((error) => {
      throw new Error(`${error}\n${backendErrors}`)
    })
    const url = `http://127.0.0.1:${backendPort}/api/system/build`
    const expected = manifest('backend')
    assert.equal((await fetch(url)).status, 403)
    const authorized = () => fetch(url, { headers: { Authorization: `Bearer ${token}` } })
    assert.deepEqual(await (await authorized()).json(), expected)
    writeFileSync(join(artifact('backend'), 'build-identity.json'), '{}')
    assert.deepEqual(await (await authorized()).json(), expected)
  }
  finally { await stop(backend) }

  const mcpExpected = manifest('mcp')
  const mcp = spawn(node, [join(artifact('mcp'), 'index.js'), '--quiet'], { cwd: temporary, env, stdio: ['pipe', 'pipe', 'pipe'] })
  mcp.stderr?.resume()
  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Compiled MCP protocol timed out')), 15000)
      let buffer = ''
      mcp.on('error', reject)
      mcp.stdout?.on('data', (chunk) => {
        buffer += String(chunk)
        while (buffer.includes('\n')) {
          const end = buffer.indexOf('\n')
          const line = buffer.slice(0, end)
          buffer = buffer.slice(end + 1)
          try {
            const reply = JSON.parse(line)
            assert.equal(reply.jsonrpc, '2.0', 'MCP stdout must contain protocol messages only')
            if (reply.id === 1) {
              assert(reply.result.capabilities.resources)
              writeFileSync(join(artifact('mcp'), 'build-identity.json'), '{}')
              mcp.stdin?.write(`${JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' })}\n`)
              mcp.stdin?.write(`${JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'resources/read', params: { uri: 'mdt://build-identity' } })}\n`)
            }
            if (reply.id === 2) {
              assert.deepEqual(JSON.parse(reply.result.contents[0].text), mcpExpected)
              clearTimeout(timeout)
              resolve()
            }
          }
          catch (error) {
            clearTimeout(timeout)
            reject(error)
          }
        }
      })
      mcp.stdin?.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'identity-probe', version: '1.0.0' } } })}\n`)
    })
  }
  finally { await stop(mcp) }

  // HTTP transport uses the same compiled executable and snapshot, behind its existing token gate.
  writeFileSync(join(artifact('mcp'), 'build-identity.json'), JSON.stringify(mcpExpected))
  const httpPort = await port()
  const http = spawn(node, [join(artifact('mcp'), 'index.js'), '--quiet'], { cwd: temporary, env: { ...env, MCP_HTTP_ENABLED: 'true', MCP_HTTP_PORT: String(httpPort), MCP_BIND_ADDRESS: '127.0.0.1' }, stdio: ['ignore', 'pipe', 'pipe'] })
  http.stdout?.resume()
  http.stderr?.resume()
  try {
    await waitForUrl(`http://127.0.0.1:${httpPort}/health`, http)
    const url = `http://127.0.0.1:${httpPort}/mcp`
    const message = { jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: 'mdt://build-identity' } }
    assert.equal((await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(message) })).status, 401)
    const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` }, body: JSON.stringify(message) })
    assert.equal(response.status, 200)
    const reply = JSON.parse(await response.text())
    assert.deepEqual(JSON.parse(reply.result.contents[0].text), mcpExpected)
  }
  finally { await stop(http) }

  const frontendAssets = readdirSync(join(root, 'dist/assets')).filter(file => file.endsWith('.js')).map(file => readFileSync(join(root, 'dist/assets', file), 'utf8'))
  const backendManifest = BuildIdentitySchema.parse(JSON.parse(readFileSync(join(root, 'server/dist/build-identity.json'), 'utf8')))
  assert(backendManifest.commit)
  assert(frontendAssets.some(content => content.includes(backendManifest.commit!) && content.includes('buildId')), 'Frontend bundle must embed provenance')
  console.log('PASS: compiled CLI, backend, MCP stdio/HTTP, immutable snapshots and frontend provenance; Git absent from runtime PATH')
}
finally { rmSync(temporary, { recursive: true, force: true }) }
