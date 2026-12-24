/**
 * MDT-292 read exception for `ticket get`: a legacy ticket that a linked Git
 * worktree inherited unchanged is read from the routed checkout, from either
 * checkout; a copy that changed is still reported as ambiguous.
 */

import type { Project } from '../../../models/Project.js'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, jest } from '@jest/globals'
import { TicketService } from '../../../services/TicketService.js'

const RELATIVE = 'docs/CRs/DEMO-001-canonical-one.md'
const LEGACY = '---\ncode: DEMO-001\nstatus: Proposed\ntype: Bug Fix\npriority: Medium\n---\n\n# Canonical one\n'

let root: string
let base: string
let linked: string

const git = (cwd: string, ...args: string[]) => execFileSync('git', ['-C', cwd, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.invalid', '-c', 'commit.gpgsign=false', ...args], { stdio: 'pipe' })

beforeEach(() => {
  root = realpathSync(mkdtempSync(join(tmpdir(), 'mdt-inherited-read-')))
  base = join(root, 'demo')
  linked = join(root, 'wt', 'demo')
  mkdirSync(join(base, 'docs/CRs'), { recursive: true })
  writeFileSync(join(base, '.mdt-config.toml'), '[project]\nname = "Demo"\ncode = "DEMO"\nticketsPath = "docs/CRs"\n')
  writeFileSync(join(base, RELATIVE), LEGACY)
  git(base, 'init', '-q', '-b', 'main')
  git(base, 'add', '.')
  git(base, 'commit', '-q', '-m', 'init')
  git(base, 'worktree', 'add', '-q', '-b', 'DEMO-002', linked)
})

afterEach(() => {
  jest.restoreAllMocks()
  rmSync(root, { recursive: true, force: true })
})

/** A service whose project is the checkout the command runs in. */
function serviceIn(checkout: string): TicketService {
  const project = { id: 'demo', project: { path: checkout, code: 'DEMO', ticketsPath: 'docs/CRs', name: 'Demo', active: true } } as unknown as Project
  const service = new TicketService(true)
  const internals = service as unknown as { projectService: { getProject: (ref: string) => Promise<{ data: Project }> } }
  jest.spyOn(internals.projectService, 'getProject').mockResolvedValue({ data: project })
  return service
}

it.each([
  ['canonical checkout', () => base],
  ['linked worktree', () => linked],
])('ticket get in the %s reads that checkout\'s copy and changes neither file', async (_label, checkout) => {
  const { data } = await serviceIn(checkout()).getTicket({ projectRef: 'demo', ticketKey: 'DEMO-001' })

  expect(data.filePath).toBe(join(checkout(), RELATIVE))
  expect(data.title).toBe('Canonical one')
  expect(readFileSync(join(base, RELATIVE), 'utf8')).toBe(LEGACY)
  expect(readFileSync(join(linked, RELATIVE), 'utf8')).toBe(LEGACY)
})

it('ticket get still reports the key as ambiguous once the inherited copy has changed', async () => {
  writeFileSync(join(linked, RELATIVE), `${LEGACY}\nChanged copy\n`)

  await expect(serviceIn(base).getTicket({ projectRef: 'demo', ticketKey: 'DEMO-001' })).rejects.toMatchObject({ code: 'ticket_key_ambiguous' })
})
