/** MDT-282: exercise the permanent frontend policy and real CLI exit behavior. */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { describe, expect, it } from 'bun:test'
import { ESLint } from 'eslint'
import { frontendBoundaryFixtures } from './frontend-boundaries.fixtures'

const root = path.resolve(import.meta.dir, '..')
const cli = path.join(root, 'node_modules/.bin/depcruise')
const configuration = path.join(root, '.dependency-cruiser.cjs')
const checkCommand = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')).scripts['check:frontend:modules'] as string

function run(cwd: string, reporter: 'json' | 'err') {
  const args = reporter === 'json'
    ? ['--bun', cli, 'frontend/src', '--config', configuration, '--output-type', 'json']
    : ['run', 'check:frontend:modules']
  return spawnSync(process.execPath, args, {
    cwd,
    encoding: 'utf8',
    timeout: 20_000,
    env: reporter === 'err'
      ? { ...process.env, PATH: path.join(cwd, 'bin') }
      : process.env,
  })
}

describe('permanent frontend dependency policies', () => {
  for (const fixture of frontendBoundaryFixtures) {
    it(fixture.name, () => {
      const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'mdt-frontend-boundary-'))
      try {
        for (const [file, source] of Object.entries(fixture.sources)) {
          fs.mkdirSync(path.dirname(path.join(directory, file)), { recursive: true })
          fs.writeFileSync(path.join(directory, file), source)
        }
        fs.mkdirSync(path.join(directory, 'frontend'), { recursive: true })
        fs.symlinkSync(path.join(root, 'node_modules'), path.join(directory, 'node_modules'), 'dir')
        fs.copyFileSync(configuration, path.join(directory, '.dependency-cruiser.cjs'))
        fs.writeFileSync(path.join(directory, 'package.json'), JSON.stringify({
          type: 'module',
          scripts: { 'check:frontend:modules': checkCommand },
        }))
        fs.mkdirSync(path.join(directory, 'bin'))
        fs.symlinkSync(process.execPath, path.join(directory, 'bin/bun'))
        fs.writeFileSync(path.join(directory, 'bin/node'), '#!/bin/sh\necho "Node fallback is forbidden in the frontend gate" >&2\nexit 99\n', { mode: 0o755 })
        fs.writeFileSync(path.join(directory, 'frontend/tsconfig.json'), JSON.stringify({
          compilerOptions: {
            jsx: 'react-jsx',
            baseUrl: '.',
            paths: {
              '@/*': ['src/*'],
              '@mdt/shared/*': ['../shared/*'],
              '@mdt/domain-contracts': ['../domain-contracts/src/index.ts'],
            },
          },
        }))

        const json = run(directory, 'json')
        expect(json.error).toBeUndefined()
        expect(json.status, json.stderr).toBe(0)
        const graph = JSON.parse(json.stdout)
        expect(graph.summary.environment?.issues ?? []).toEqual([])
        const violations = graph.summary.violations as Array<{ from: string, to: string, rule: { name: string } }>
        if (fixture.rule) {
          expect(violations).toEqual(expect.arrayContaining([
            expect.objectContaining({ from: expect.any(String), to: expect.any(String), rule: expect.objectContaining({ name: fixture.rule }) }),
          ]))
          expect(graph.summary.advisedExitCode).not.toBe(0)
        }
        else {
          expect(violations).toEqual([])
          expect(graph.summary.advisedExitCode).toBe(0)
        }
        if (fixture.edge) {
          const [from, to] = fixture.edge
          expect(graph.modules.find((module: { source: string }) => module.source === from)?.dependencies)
            .toEqual(expect.arrayContaining([expect.objectContaining({ resolved: to })]))
        }
        if (fixture.limitation) {
          expect(graph.modules.find((module: { source: string }) => module.source.endsWith('/useA.ts'))?.dependencies).toEqual([])
        }

        const validation = run(directory, 'err')
        expect(validation.error).toBeUndefined()
        expect(validation.status).toBe(fixture.rule ? 1 : 0)
        if (fixture.rule)
          expect(`${validation.stdout}${validation.stderr}`).toContain(fixture.rule)
      }
      finally {
        fs.rmSync(directory, { recursive: true, force: true })
      }
    }, 30_000)
  }
})

describe('retained shared-package ESLint restriction', () => {
  it('still rejects relative shared imports from route hooks', async () => {
    const eslint = new ESLint({ cwd: root })
    const result = await eslint.lintText('import type { X } from \'../../../../shared/models/Project\'\n\nexport type Probe = X\n', {
      filePath: 'frontend/src/components/routes/hooks/sharedBoundaryProbe.ts',
    })
    expect(result.flatMap(file => file.messages).filter(message => message.ruleId === 'no-restricted-imports')).toHaveLength(1)
  }, 15_000)
})
