/// <reference types="jest" />
import { spawnSync } from 'node:child_process'
import * as path from 'node:path'
import process from 'node:process'
import { z } from 'zod'
import { schemas, zodToOpenApiSchema } from '../../openapi/schemas.js'

/**
 * MDT-300 AC-16: `openapi.yaml` is generator output.
 *
 * openapi/config.ts reads `import.meta.url`, which ts-jest's CommonJS output
 * cannot load, so the byte-for-byte check runs the real generator script in
 * `--check` mode (same yaml options, no write) in a child process.
 */
const serverDir = path.resolve(__dirname, '../..')

describe('openapi.yaml generation (MDT-300 AC-16)', () => {
  it('committed openapi.yaml equals generator output byte for byte', () => {
    const tsxCli = require.resolve('tsx/cli', { paths: [serverDir] })
    const result = spawnSync(process.execPath, [tsxCli, 'scripts/generate-openapi.ts', '--check'], {
      cwd: serverDir,
      encoding: 'utf8',
      env: process.env,
    })

    expect(`${result.stdout}${result.stderr}`).toContain('OpenAPI spec is up to date')
    expect(result.status).toBe(0)
  }, 300_000)
})

describe('zod v4 to OpenAPI constraint adapter', () => {
  it('keeps string length, pattern and format checks', () => {
    expect(zodToOpenApiSchema(z.string().trim().min(2).max(5).regex(/^[A-Z]+$/))).toEqual({
      type: 'string',
      minLength: 2,
      maxLength: 5,
      pattern: '^[A-Z]+$',
    })
    expect(zodToOpenApiSchema(z.string().length(3))).toEqual({ type: 'string', minLength: 3, maxLength: 3 })
    expect(zodToOpenApiSchema(z.string().email())).toEqual({ type: 'string', format: 'email' })
    expect(zodToOpenApiSchema(z.email())).toEqual({ type: 'string', format: 'email' })
    expect(zodToOpenApiSchema(z.uuid())).toEqual({ type: 'string', format: 'uuid' })
    expect(zodToOpenApiSchema(z.string().url())).toEqual({ type: 'string', format: 'uri' })
  })

  it('keeps integer and numeric bounds', () => {
    expect(zodToOpenApiSchema(z.number().int().min(1).max(10))).toEqual({ type: 'integer', minimum: 1, maximum: 10 })
    expect(zodToOpenApiSchema(z.number().refine(Number.isInteger).min(1))).toEqual({ type: 'integer', minimum: 1 })
    expect(zodToOpenApiSchema(z.int())).toEqual({ type: 'integer' })
    expect(zodToOpenApiSchema(z.number().gt(0).lt(1))).toEqual({
      type: 'number',
      minimum: 0,
      exclusiveMinimum: true,
      maximum: 1,
      exclusiveMaximum: true,
    })
    expect(zodToOpenApiSchema(z.number().refine(value => value > 0))).toEqual({ type: 'number' })
  })

  it('describes records as open objects', () => {
    expect(zodToOpenApiSchema(z.record(z.string(), z.unknown()))).toEqual({ type: 'object', additionalProperties: true })
    expect(zodToOpenApiSchema(z.record(z.string(), z.number()))).toEqual({ type: 'object', additionalProperties: { type: 'number' } })
  })

  it('carries domain-contract constraints into the Project schema', () => {
    const project = schemas.Project.properties.project as { properties: Record<string, unknown> }
    expect(project.properties.code).toEqual({ type: 'string', minLength: 2, maxLength: 5, pattern: '^[A-Z][A-Z0-9]{1,4}$' })
    expect(project.properties.startNumber).toEqual({ type: 'integer', minimum: 1 })
    const document = schemas.Project.properties.document as { properties: Record<string, unknown> }
    expect(document.properties.maxDepth).toEqual({ type: 'integer', minimum: 1, maximum: 10 })
    expect(schemas.CR.properties.title).toMatchObject({ type: 'string', minLength: 1, maxLength: 200 })
  })
})
