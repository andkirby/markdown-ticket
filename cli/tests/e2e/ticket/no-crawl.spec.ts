/**
 * MDT-299 T1: ticket commands in a registered project never crawl the
 * discovery search paths. A preload counts ProjectScanner crawls in the CLI
 * process itself.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import process from 'node:process'
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'

const cliEntry = resolve(import.meta.dir, '../../../src/index.ts')
const scannerModule = resolve(import.meta.dir, '../../../../shared/dist/services/project/ProjectScanner.js')

describe('ticket commands in a registered project (MDT-299 T1)', () => {
  let root: string
  let configDir: string
  let projectPath: string
  let preload: string

  beforeAll(() => {
    root = realpathSync(mkdtempSync(join(tmpdir(), 'mdt-cli-no-crawl-')))
    configDir = join(root, 'config')
    const searchPath = join(root, 'search')
    projectPath = join(searchPath, 'crawlfree')
    for (let index = 0; index < 5; index++)
      mkdirSync(join(searchPath, `sibling-${index}`, 'nested'), { recursive: true })
    mkdirSync(join(projectPath, 'docs', 'CRs'), { recursive: true })
    mkdirSync(join(configDir, 'projects'), { recursive: true })
    writeFileSync(join(configDir, 'config.toml'), `[discovery]\nautoDiscover = true\nsearchPaths = ["${searchPath}"]\nmaxDepth = 3\n`)
    writeFileSync(join(projectPath, '.mdt-config.toml'), '[project]\nname = "Crawl Free"\ncode = "CRF"\nticketsPath = "docs/CRs"\nstartNumber = 1\ncounterFile = ".mdt-next"\n')
    writeFileSync(join(projectPath, 'docs', 'CRs', 'CRF-001-first.md'), '---\ncode: CRF-001\ntitle: First\nstatus: Proposed\ntype: Bug Fix\npriority: Medium\n---\n\n# First\n')
    writeFileSync(join(configDir, 'projects', 'crawlfree.toml'), `[project]\npath = "${projectPath}"\nactive = true\n`)
    preload = join(root, 'count-crawls.ts')
    writeFileSync(preload, `const { ProjectScanner } = await import(${JSON.stringify(scannerModule)})
let crawls = 0
const original = ProjectScanner.prototype.scanForDiscoveryConfigs
ProjectScanner.prototype.scanForDiscoveryConfigs = function (...args) { crawls++; return original.apply(this, args) }
process.on('exit', () => process.stderr.write('CRAWLS=' + crawls + '\\n'))
`)
  })

  afterAll(() => {
    rmSync(root, { recursive: true, force: true })
  })

  function crawlsOf(args: string[]): number {
    const result = spawnSync('bun', ['--preload', preload, cliEntry, ...args], {
      cwd: projectPath,
      env: { ...process.env, CONFIG_DIR: configDir, NO_COLOR: '1' },
      encoding: 'utf8',
    })
    expect(result.status).toBe(0)
    const match = /CRAWLS=(\d+)/.exec(result.stderr)
    expect(match).not.toBeNull()
    return Number(match![1])
  }

  test.each([
    [['project', 'current']],
    [['ticket', 'list']],
    [['ticket', 'list', '--json']],
    [['ticket', 'get', '1']],
    [['ticket', 'get', '1', '--json']],
    [['ticket', 'get', 'CRF-001']],
    [['ticket', 'get', 'CRF-001', '--json']],
    [['ticket', 'get', 'crf-1', '--json']],
  ])('%p crawls 0 times', (args) => {
    expect(crawlsOf(args)).toBe(0)
  })
})
