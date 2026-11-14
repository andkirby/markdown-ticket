// node docs/CRs/MDT-279/poc/run.mjs /tmp/mdt-279-cruiser /tmp/mdt-279-evidence
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import cases from './cases.mjs'
import config from './cruiser.config.mjs'

const [installation, output] = process.argv.slice(2)
assert(installation && output, 'Pass isolated install and output directories')
const binary = path.resolve(installation, 'node_modules/.bin/depcruise')
const root = process.cwd()
const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), 'mdt-279-fixtures-'))
const results = []
try {
  for (const fixture of cases) {
    const cwd = path.join(sandbox, fixture.name)
    const sources = { ...fixture.sources, 'domain-contracts/src/index.ts': fixture.sources['domain-contracts/src/index.ts'] ?? 'export interface Value {}' }
    for (const [file, source] of Object.entries(sources)) {
      fs.mkdirSync(path.dirname(path.join(cwd, file)), { recursive: true })
      fs.writeFileSync(path.join(cwd, file), source)
    }
    fs.symlinkSync(path.join(root, 'node_modules'), path.join(cwd, 'node_modules'), 'dir')
    fs.writeFileSync(path.join(cwd, 'frontend/tsconfig.json'), JSON.stringify({ compilerOptions: {
      jsx: 'react-jsx', baseUrl: '.', paths: { '@/*': ['src/*'], '@mdt/shared/*': ['../shared/*'], '@mdt/domain-contracts': ['../domain-contracts/src/index.ts'] },
    } }))
    const configPath = path.join(cwd, 'cruiser.json')
    fs.writeFileSync(configPath, JSON.stringify(config))
    const run = spawnSync(binary, ['frontend/src', '--config', configPath, '--output-type', 'json'], { cwd, encoding: 'utf8' })
    assert(run.stdout.trim(), `${fixture.name}: ${run.stderr}`)
    const graph = JSON.parse(run.stdout)
    assert(!graph.summary.environment?.issues?.some(issue => issue.name === 'missing-tsc-transpiler'), 'TypeScript must be available')
    const violations = graph.summary.violations
    if (fixture.rule) {
      assert(violations.some(v => v.rule.name === fixture.rule && v.from && v.to), `${fixture.name}: expected ${fixture.rule}; ${JSON.stringify(violations)}`)
      assert(graph.summary.advisedExitCode !== 0, `${fixture.name}: expected failing validation`)
    }
    else {
      assert.equal(violations.length, 0, `${fixture.name}: ${JSON.stringify(violations)}`)
    }
    if (fixture.edge) {
      const [from, to] = fixture.edge
      assert(graph.modules.find(m => m.source === from)?.dependencies.some(d => d.resolved === to), `${fixture.name}: missing ${from} → ${to}`)
    }
    results.push({ name: fixture.name, expectedRule: fixture.rule ?? null, passed: true, exit: run.status, advisedExit: graph.summary.advisedExitCode, violations, limitation: fixture.limitation })
  }
  fs.mkdirSync(output, { recursive: true })
  fs.writeFileSync(path.join(output, 'cruiser-fixtures.json'), JSON.stringify(results, null, 2))
  console.log(`${results.length} dependency-cruiser fixture expectations passed`)
}
finally {
  fs.rmSync(sandbox, { recursive: true, force: true })
}
