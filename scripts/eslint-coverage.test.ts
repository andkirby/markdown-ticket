/**
 * ESLint coverage guard (MDT-300 AC-17).
 *
 * @antfu/eslint-config excludes '**\/output' by default (meant for build output). That glob also
 * matched the CLI source directories cli/src/output and cli/tests/{unit,e2e}/output, so neither the
 * CLI package lint nor the root config (lefthook eslint-staged) checked them. This test asks each
 * config whether those source files are ignored, and checks that build output stays ignored.
 */
import { join } from 'node:path'
import { describe, expect, it } from 'bun:test'
import { ESLint } from 'eslint'

const repoRoot = join(import.meta.dir, '..')
const cliRoot = join(repoRoot, 'cli')

const cliSourceFiles = [
  'src/output/colors.ts',
  'tests/unit/output/depsFormatter.test.ts',
  'tests/e2e/output/color-scheme.spec.ts',
]

describe('eslint coverage of CLI output directories', () => {
  it('cli package config lints cli/src/output and its tests', async () => {
    const eslint = new ESLint({ cwd: cliRoot })
    for (const file of cliSourceFiles)
      expect({ file, ignored: await eslint.isPathIgnored(join(cliRoot, file)) }).toEqual({ file, ignored: false })
    expect(await eslint.isPathIgnored(join(cliRoot, 'dist/index.js'))).toBe(true)
  })

  it('root config lints cli/src/output', async () => {
    const eslint = new ESLint({ cwd: repoRoot })
    expect(await eslint.isPathIgnored(join(cliRoot, 'src/output/colors.ts'))).toBe(false)
    expect(await eslint.isPathIgnored(join(cliRoot, 'dist/index.js'))).toBe(true)
  })
})
