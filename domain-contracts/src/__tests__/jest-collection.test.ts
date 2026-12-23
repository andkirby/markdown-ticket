/**
 * Guard: domain-contracts Jest must not collect bun:test suites (MDT-299 F-T1).
 *
 * bun:test suites run through `bun run test:bun`. If Jest collects one, it
 * fails type-checking on the `bun:test` import and the whole run goes red.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'

const PACKAGE_ROOT = join(__dirname, '..', '..')
const BUN_TEST_IMPORT = /from\s+['"]bun:test['"]/

describe('domain-contracts Jest collection', () => {
  it('collects no file that imports bun:test', () => {
    const jestBin = require.resolve('jest/bin/jest')
    const output = execFileSync(process.execPath, [jestBin, '--listTests', '--json'], {
      cwd: PACKAGE_ROOT,
      encoding: 'utf8',
    })
    const collected: string[] = JSON.parse(output)
    expect(collected.length).toBeGreaterThan(0)
    const bunSuites = collected.filter(file => BUN_TEST_IMPORT.test(readFileSync(file, 'utf8')))
    expect(bunSuites).toEqual([])
  })
})
