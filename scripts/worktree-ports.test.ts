/**
 * .env.local rewrite rules of scripts/worktree-ports.ts (MDT-300 review): user lines survive a
 * damaged managed block, and a hand-set port wins over the managed one under dotenv.
 */
import { describe, expect, it } from 'bun:test'
import { parse } from 'dotenv'
import { nextEnvLocal, pinnedValues, portsForBase, stripBlock } from './worktree-ports'

const START = '# >>> mdt-worktree-ports (managed by scripts/worktree-ports.ts — do not edit)'
const END = '# <<< mdt-worktree-ports'
const ports = portsForBase(31_200)
const managed = nextEnvLocal('', ports).trimEnd()

describe('stripBlock', () => {
  it('removes an intact block and keeps the surrounding lines', () => {
    expect(stripBlock(`A=1\n\n${managed}\nB=2\n`)).toBe('A=1\nB=2')
  })

  it('keeps user settings after a block whose closing marker was removed', () => {
    const damaged = `A=1\n\n${managed.replace(`\n${END}`, '')}\nUSER_SETTING=keep\n`
    expect(stripBlock(damaged)).toBe('A=1\nUSER_SETTING=keep')
  })

  it('keeps a user line added inside the block', () => {
    const edited = managed.replace(`\n${END}`, `\nUSER_SETTING=keep\n${END}`)
    expect(stripBlock(edited)).toBe('USER_SETTING=keep')
  })
})

describe('nextEnvLocal', () => {
  it('is idempotent and keeps user settings across a damaged block', () => {
    const damaged = `USER_A=1\n\n${START}\nBACKEND_PORT=1\nUSER_SETTING=keep\n`
    const next = nextEnvLocal(damaged, ports)
    expect(parse(next)).toMatchObject({ USER_A: '1', USER_SETTING: 'keep', BACKEND_PORT: String(ports.backend) })
    expect(nextEnvLocal(next, ports)).toBe(next)
  })

  it('makes a port pinned above the block effective under dotenv', () => {
    const current = `BACKEND_PORT=40123\n\n${managed}\n`
    const pinned = pinnedValues([current, ''])
    expect(pinned).toEqual({ BACKEND_PORT: '40123' })
    const env = parse(nextEnvLocal(current, ports, pinned))
    expect(env.BACKEND_PORT).toBe('40123')
    expect(env.FRONTEND_PORT).toBe(String(ports.frontend))
    expect(env.MCP_HTTP_PORT).toBe(String(ports.mcp))
  })

  it('derives the allowed origins from a pinned frontend port', () => {
    const current = 'export FRONTEND_PORT="40200"\n'
    const env = parse(nextEnvLocal(current, ports, pinnedValues([current])))
    expect(env.FRONTEND_PORT).toBe('40200')
    expect(env.MDT_ALLOWED_ORIGINS).toBe('http://localhost:40200,http://127.0.0.1:40200')
  })

  it('does not count the managed block as a pin', () => {
    expect(pinnedValues([`${managed}\n`])).toEqual({})
  })
})
