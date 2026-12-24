/**
 * MDT-300: generated test project codes never repeat, within a process or
 * across workers that share one projects dir. A repeat made two "separate"
 * projects share one ticket folder.
 */

import type { Buffer } from 'node:buffer'
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { TestProjectBuilder } from '../ticket/test-project-builder.js'

let projectsDir: string

beforeEach(() => {
  projectsDir = mkdtempSync(join(tmpdir(), 'mdt-code-claim-'))
})

afterEach(() => {
  rmSync(projectsDir, { recursive: true, force: true })
})

it('hands out 2000 distinct codes from two builders on one projects dir, each with its directory claimed', () => {
  const first = new TestProjectBuilder(projectsDir)
  const second = new TestProjectBuilder(projectsDir)
  const codes = Array.from({ length: 2000 }, (_, i) => (i % 2 ? first : second).generateUniqueProjectCode())

  expect(new Set(codes).size).toBe(codes.length)
  for (const code of codes) {
    expect(code).toMatch(/^T[A-Z]{4}$/)
    expect(existsSync(join(projectsDir, code))).toBe(true)
  }
})

it('never returns a code whose project directory already exists', () => {
  const builder = new TestProjectBuilder(projectsDir)
  const taken = new Set(Array.from({ length: 500 }, () => builder.generateUniqueProjectCode()))
  // A fresh builder (another worker) sees only the directories.
  const other = new TestProjectBuilder(projectsDir)
  for (let i = 0; i < 500; i++)
    expect(taken.has(other.generateUniqueProjectCode())).toBe(false)
})

it('keeps codes distinct across concurrent processes sharing the projects dir', async () => {
  const builderPath = join(__dirname, '..', 'ticket', 'test-project-builder.ts')
  const script = `const { TestProjectBuilder } = await import(${JSON.stringify(builderPath)}); const b = new TestProjectBuilder(${JSON.stringify(projectsDir)}); console.log(JSON.stringify(Array.from({ length: 300 }, () => b.generateUniqueProjectCode())))`
  mkdirSync(projectsDir, { recursive: true })
  const run = () => new Promise<string[]>((resolve, reject) => {
    const child = spawn(process.env.BUN_PATH ?? 'bun', ['-e', script], { stdio: ['ignore', 'pipe', 'inherit'] })
    let out = ''
    child.stdout.on('data', (chunk: Buffer) => {
      out += chunk.toString('utf8')
    })
    child.on('error', reject)
    child.on('close', exitCode => exitCode === 0 ? resolve(JSON.parse(out.trim().split('\n').pop()!) as string[]) : reject(new Error(`worker exited ${exitCode}`)))
  })
  const codes = (await Promise.all([run(), run(), run()])).flat()
  expect(codes).toHaveLength(900)
  expect(new Set(codes).size).toBe(codes.length)
}, 60000)
