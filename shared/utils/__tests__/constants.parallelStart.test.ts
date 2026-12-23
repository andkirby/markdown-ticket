/**
 * MDT-300 AC-12: processes that start together with one writable CONFIG_DIR
 * all use it. The write probe used to be one shared `.write-test` file: a
 * process whose probe another process deleted fell back to ~/.config.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'

const PROCESSES = 60
const constantsModule = resolve(__dirname, '..', 'constants.ts')

function startProcess(env: NodeJS.ProcessEnv): Promise<{ stdout: string, stderr: string }> {
  return new Promise((resolvePromise, reject) => {
    const child = spawn('bun', ['-e', `const { DEFAULT_PATHS } = await import(${JSON.stringify(constantsModule)}); console.log(DEFAULT_PATHS.CONFIG_DIR)`], { env, stdio: ['ignore', 'pipe', 'pipe'] })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => {
      stdout += chunk
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk
    })
    child.on('error', reject)
    child.on('close', () => resolvePromise({ stdout: stdout.trim(), stderr }))
  })
}

describe('getOrCreateConfigDir under parallel start (MDT-300 AC-12)', () => {
  let root: string

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'mdt-config-race-'))
  })

  afterEach(() => {
    rmSync(root, { recursive: true, force: true })
  })

  it(`gives all ${PROCESSES} processes the shared CONFIG_DIR and leaves no probe file`, async () => {
    const configDir = join(root, 'config')
    const home = join(root, 'home')
    mkdirSync(configDir)
    mkdirSync(home)
    // HOME is redirected so a fallback can never touch the real ~/.config.
    const env = { ...process.env, CONFIG_DIR: configDir, HOME: home }

    const results = await Promise.all(Array.from({ length: PROCESSES }, () => startProcess(env)))

    const fellBack = results.filter(result => result.stdout !== configDir)
    expect(fellBack.map(result => `${result.stdout} ${result.stderr}`)).toEqual([])
    expect(results.filter(result => result.stderr.includes('Could not create or write'))).toEqual([])
    expect(readdirSync(configDir)).toEqual([])
    expect(existsSync(join(home, '.config'))).toBe(false)
  }, 60_000)

  it('still falls back, with a warning, when CONFIG_DIR cannot be created', async () => {
    const blocker = join(root, 'not-a-directory')
    const home = join(root, 'home')
    mkdirSync(home)
    // A file where a directory is expected: unusable on every platform and for root.
    writeFileSync(blocker, 'x')

    const result = await startProcess({ ...process.env, CONFIG_DIR: join(blocker, 'config'), HOME: home })

    expect(result.stdout).toBe(join(home, '.config', 'markdown-ticket'))
    expect(result.stderr).toContain('Could not create or write to config directory')
  }, 30_000)
})
