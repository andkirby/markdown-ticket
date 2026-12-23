/**
 * Server startup guards for shared/test-lib.
 *
 * - The assigned test port must win over a worktree's `.env.local`.
 * - A failed start must not leave the spawned server running.
 */

import type { ChildProcess } from 'node:child_process'
import type { ServerConfig } from '../types.js'
import process from 'node:process'
import { jest } from '@jest/globals'
import { HealthCheckManager } from '../core/health-check-manager.js'
import { ProcessLifecycleManager } from '../core/process-lifecycle-manager.js'
import { ProcessSpawner } from '../core/process-spawner.js'
import { ServerConfigFactory } from '../core/server-config-factory.js'

const PORTS = { frontend: 6173, backend: 4001, mcp: 4002 }

function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0)
    return true
  }
  catch {
    return false
  }
}

describe('test server startup', () => {
  afterEach(() => {
    jest.restoreAllMocks()
  })

  // `.env.local` sets the primary names, which beat the legacy PORT alias.
  it.each([
    ['frontend', 'FRONTEND_PORT', '6173'],
    ['backend', 'BACKEND_PORT', '4001'],
    ['mcp', 'MCP_HTTP_PORT', '4002'],
  ] as const)('passes the %s port as %s', (serverType, variable, expected) => {
    const config = new ServerConfigFactory().createConfig(serverType, '/unused', PORTS)
    expect(config.env?.[variable]).toBe(expected)
  })

  it('terminates the spawned process when the health check fails', async () => {
    const spawnSpy = jest.spyOn(ProcessSpawner.prototype, 'spawn')
    jest.spyOn(HealthCheckManager.prototype, 'waitForReady').mockRejectedValue(new Error('never ready'))
    const config: ServerConfig = {
      type: 'backend',
      port: PORTS.backend,
      command: process.execPath,
      args: ['-e', 'setInterval(() => {}, 1000)'],
      env: {},
      url: `http://localhost:${PORTS.backend}`,
      healthEndpoint: '/api/status',
      state: 'stopped',
    }

    await expect(new ProcessLifecycleManager().start('backend', process.cwd(), config)).rejects.toThrow('never ready')

    const pid = (spawnSpy.mock.results[0]?.value as ChildProcess).pid as number
    expect(typeof pid).toBe('number')
    try {
      expect(isAlive(pid)).toBe(false)
    }
    finally {
      if (isAlive(pid))
        process.kill(pid, 'SIGKILL')
    }
  })

  it('kills a child that ignores SIGTERM when the health check fails (MDT-300 review)', async () => {
    const spawnSpy = jest.spyOn(ProcessSpawner.prototype, 'spawn')
    jest.spyOn(HealthCheckManager.prototype, 'waitForReady').mockImplementation(async () => {
      // Give the child time to install its SIGTERM handler before startup fails.
      await new Promise(resolve => setTimeout(resolve, 1000))
      throw new Error('never ready')
    })
    const config: ServerConfig = {
      type: 'backend',
      port: PORTS.backend,
      command: process.execPath,
      args: ['-e', 'process.on("SIGTERM", () => {}); setInterval(() => {}, 1000)'],
      env: {},
      url: `http://localhost:${PORTS.backend}`,
      healthEndpoint: '/api/status',
      state: 'stopped',
    }

    await expect(new ProcessLifecycleManager().start('backend', process.cwd(), config)).rejects.toThrow('never ready')

    const pid = (spawnSpy.mock.results[0]?.value as ChildProcess).pid as number
    try {
      expect(isAlive(pid)).toBe(false)
    }
    finally {
      if (isAlive(pid))
        process.kill(pid, 'SIGKILL')
    }
  }, 20_000)
})

describe('processTerminator', () => {
  it('escalates to SIGKILL after the grace period and reports it', async () => {
    const { spawn } = await import('node:child_process')
    const { ProcessTerminator } = await import('../core/process-terminator.js')
    const child = spawn(process.execPath, ['-e', 'process.on("SIGTERM", () => {}); console.log("ready"); setInterval(() => {}, 1000)'], { stdio: ['ignore', 'pipe', 'ignore'] })
    await new Promise(resolve => child.stdout?.once('data', resolve))
    try {
      const result = await new ProcessTerminator().terminate('backend', child, { gracefulTimeout: 300 })
      expect(result).toEqual({ signal: 'SIGTERM', forceKilled: true })
      expect(isAlive(child.pid as number)).toBe(false)
    }
    finally {
      if (isAlive(child.pid as number))
        child.kill('SIGKILL')
    }
  }, 20_000)

  it('does not escalate when the child exits on SIGTERM', async () => {
    const { spawn } = await import('node:child_process')
    const { ProcessTerminator } = await import('../core/process-terminator.js')
    const child = spawn(process.execPath, ['-e', 'console.log("ready"); setInterval(() => {}, 1000)'], { stdio: ['ignore', 'pipe', 'ignore'] })
    await new Promise(resolve => child.stdout?.once('data', resolve))
    expect(await new ProcessTerminator().terminate('backend', child, { gracefulTimeout: 5000 })).toEqual({ signal: 'SIGTERM', forceKilled: false })
    expect(isAlive(child.pid as number)).toBe(false)
  }, 20_000)
})
