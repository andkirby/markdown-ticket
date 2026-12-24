/**
 * MDT-292 read exception for MCP (MDT-300): a legacy ticket that a linked Git
 * worktree inherited unchanged does not make read-only tools report the key
 * as ambiguous (get_cr, suggest_cr_improvements, manage_cr_sections list and
 * get). Tools whose lookup leads to a write stay strict, and a copy that
 * changed is still ambiguous.
 */

import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ProjectSetup } from '../helpers/core/project-setup'
import { MCPClient } from '../helpers/mcp-client'
import { TestEnvironment } from '../helpers/test-environment'

const RELATIVE = 'docs/CRs/DEMO-001-canonical-one.md'
const LEGACY = '---\ncode: DEMO-001\nstatus: Proposed\ntype: Bug Fix\npriority: Medium\n---\n\n# Canonical one\n\n## 1. Description\n\nInherited copy.\n'

const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-C', cwd, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', ...args], { stdio: 'pipe' })

describe('read-only MCP tools accept a clean inherited worktree copy', () => {
  let testEnv: TestEnvironment
  let mcpClient: MCPClient
  let base: string
  let linked: string

  beforeEach(async () => {
    testEnv = new TestEnvironment()
    await testEnv.setup()
    base = await new ProjectSetup({ testEnv }).createProjectStructure('DEMO', 'Demo')
    linked = join(testEnv.getTempDir(), 'wt', 'demo')
    writeFileSync(join(base, RELATIVE), LEGACY)
    git(base, 'init', '-q', '-b', 'main')
    git(base, 'add', '.')
    git(base, 'commit', '-q', '-m', 'init')
    git(base, 'worktree', 'add', '-q', '-b', 'DEMO-002', linked)
    mcpClient = new MCPClient(testEnv, { transport: 'stdio' })
    await mcpClient.start()
  })

  afterEach(async () => {
    await mcpClient.stop()
    await testEnv.cleanup()
  })

  it('get_cr and suggest_cr_improvements read the routed copy and change neither file', async () => {
    const get = await mcpClient.callTool('get_cr', { project: 'DEMO', key: 'DEMO-001', mode: 'full' })
    expect(get.error).toBeUndefined()
    expect(get.success).toBe(true)
    expect(get.data).toContain('Inherited copy.')

    const suggest = await mcpClient.callTool('suggest_cr_improvements', { project: 'DEMO', key: 'DEMO-001' })
    expect(suggest.error).toBeUndefined()
    expect(suggest.success).toBe(true)

    expect(readFileSync(join(base, RELATIVE), 'utf8')).toBe(LEGACY)
    expect(readFileSync(join(linked, RELATIVE), 'utf8')).toBe(LEGACY)
  })

  it('manage_cr_sections list and get read the routed copy and change neither file', async () => {
    const list = await mcpClient.callTool('manage_cr_sections', { project: 'DEMO', key: 'DEMO-001', operation: 'list' })
    expect(list.error).toBeUndefined()
    expect(list.success).toBe(true)
    expect(list.data).toContain('1. Description')

    const get = await mcpClient.callTool('manage_cr_sections', { project: 'DEMO', key: 'DEMO-001', operation: 'get', section: '1. Description' })
    expect(get.error).toBeUndefined()
    expect(get.success).toBe(true)
    expect(get.data).toContain('Inherited copy.')

    expect(readFileSync(join(base, RELATIVE), 'utf8')).toBe(LEGACY)
    expect(readFileSync(join(linked, RELATIVE), 'utf8')).toBe(LEGACY)
  })

  it('tools that write stay strict and change neither file', async () => {
    const update = await mcpClient.callTool('update_cr_status', { project: 'DEMO', key: 'DEMO-001', status: 'In Progress' })
    expect(update.success).toBe(false)
    expect(JSON.stringify(update.error)).toMatch(/ambiguous|more than one/i)

    const remove = await mcpClient.callTool('delete_cr', { project: 'DEMO', key: 'DEMO-001' })
    expect(remove.success).toBe(false)
    expect(JSON.stringify(remove.error)).toMatch(/ambiguous|more than one/i)

    const edit = await mcpClient.callTool('manage_cr_sections', { project: 'DEMO', key: 'DEMO-001', operation: 'replace', section: '1. Description', content: 'Edited.' })
    expect(edit.success).toBe(false)
    expect(JSON.stringify(edit.error)).toMatch(/ambiguous|more than one/i)

    expect(readFileSync(join(base, RELATIVE), 'utf8')).toBe(LEGACY)
    expect(readFileSync(join(linked, RELATIVE), 'utf8')).toBe(LEGACY)
  })

  it('get_cr still reports the key as ambiguous once the inherited copy has changed', async () => {
    writeFileSync(join(linked, RELATIVE), `${LEGACY}\nChanged copy\n`)

    const get = await mcpClient.callTool('get_cr', { project: 'DEMO', key: 'DEMO-001', mode: 'full' })
    expect(get.success).toBe(false)
    expect(JSON.stringify(get.error)).toMatch(/ambiguous|more than one/i)

    const list = await mcpClient.callTool('manage_cr_sections', { project: 'DEMO', key: 'DEMO-001', operation: 'list' })
    expect(list.success).toBe(false)
    expect(JSON.stringify(list.error)).toMatch(/ambiguous|more than one/i)
  })
})
