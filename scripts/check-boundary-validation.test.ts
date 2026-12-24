import { describe, expect, it } from 'bun:test'
import { checkRegistry, compareManifest, scanSources } from './check-boundary-validation'

const file = 'server/controllers/Fixture.ts'
const helper = 'import { parseRequest } from \'../http/parseRequest.js\';'
const scan = (body: string) => scanSources({ [file]: `${helper} function write(request: Request, res: Response) { ${body} }` })

describe('boundary convention fixtures', () => {
  it.each([
    'const input = request.body as T',
    'const alias = request.body; save(alias)',
    'const {body: input} = request; save(input)',
    'save(request[\'body\'])',
    'save(request?.body)',
    'const other = request; save(other.body)',
    'let other; other = request; save(other.body)',
    'const { ...other } = request; save(other.body)',
    'parseRequest(schema, request.body, res, \'body\'); save(request.body)',
    'parseRequest(schema, request.body as T, res, \'body\')',
    'arbitraryService(request)',
    'function parseRequest() {}; parseRequest(schema, request.body, res, \'body\')',
  ])('rejects bypass: %s', body => expect(scan(body).length).toBeGreaterThan(0))
  it('accepts direct imported helper parsing', () => expect(scan('const parsed = parseRequest(schema, request.body, res, \'body\'); if (!parsed.success) return; save(parsed.data)')).toEqual([]))
  it('accepts aliased canonical import', () => {
    expect(scanSources({ [file]: 'import {parseRequest as parse} from \'../http/parseRequest.js\'; function f(input: Request) { const p = parse(s, input[\'body\'], res, \'body\') }' })).toEqual([])
  })
  it('rejects an unrelated same-name helper', () => {
    expect(scanSources({ [file]: 'import {parseRequest} from \'./fake.js\'; function f(input: Request) { parseRequest(s,input.body,res,\'body\') }' })).toHaveLength(1)
  })
  it('distinguishes shadowed identifiers', () => {
    expect(scan('[{}].map(request => request.body)')).toEqual([])
  })
  it('discovers renamed route bindings and parameter destructuring', () => {
    expect(scanSources({ 'server/routes/fixture.ts': 'router.post(\'/x\', (input, response) => save(input.body))' })).toHaveLength(1)
    expect(scanSources({ [file]: 'function f({body}: Request) { save(body) }' })).toHaveLength(1)
  })
  it('discovers imported Request aliases and named route callbacks', () => {
    expect(scanSources({ [file]: 'import type { Request as Input } from \'express\'; function f(payload: Input) { save(payload.body) }' })).toHaveLength(1)
    expect(scanSources({ 'server/routes/fixture.ts': 'const handler = (payload, response) => save(payload.body); router.post(\'/x\', handler)' })).toHaveLength(1)
    expect(scanSources({ 'server/routes/fixture.ts': 'router.post(\'/x\', ({body}, response) => save(body))' })).toHaveLength(1)
  })
  it('binds Request delegations to their imported owner', () => {
    const source = 'import { guard } from \'./security.js\'; function f(input: Request) { guard(input) }'
    const sites = scanSources({ [file]: source })
    const legacy = sites.map(site => ({ ...site, reason: 'Existing security guard', phase: 3 }))
    expect(compareManifest(scanSources({ [file]: source.replace('./security.js', './arbitrary.js') }), legacy)).not.toEqual([])
  })
  it.each(['trackRequest', 'trackRequest as wrap'])('keeps route identity through the canonical %s wrapper', (binding) => {
    const name = binding.includes(' as ') ? 'wrap' : 'trackRequest'
    const file = 'server/routes/fixture.ts'
    const source = `import {${binding}} from '../http/requestWork.js'; router.patch('/one', ${name}((input: Request) => save(input.body)))`
    const sites = scanSources({ [file]: source })
    expect(sites[0].function).toBe('router.patch("/one")')
    const legacy = sites.map(site => ({ ...site, reason: 'Exact wrapped route', phase: 5 }))
    expect(compareManifest(scanSources({ [file]: source.replace('/one', '/two') }), legacy).length).toBeGreaterThan(0)
  })
  it('discovers the untyped Request parameter of a canonically wrapped route callback', () => {
    const file = 'server/routes/fixture.ts'
    const sites = scanSources({ [file]: 'import {trackRequest as wrap} from \'../http/requestWork.js\'; router.post(\'/x\', wrap((input, res) => save(input.body)))' })
    expect(sites).toHaveLength(1)
    expect(sites[0]).toMatchObject({ kind: 'request-read', function: 'router.post("/x")' })
    expect(scanSources({ [file]: 'import {trackRequest} from \'../http/requestWork.js\'; router.post(\'/x\', trackRequest((input, res) => controller.handle(input, res)))' })[0]).toMatchObject({ kind: 'request-delegation', function: 'router.post("/x")' })
  })
  it('does not give an unrelated same-name wrapper the canonical route identity', () => {
    const sites = scanSources({ 'server/routes/fixture.ts': 'import {trackRequest} from \'./unrelated.js\'; router.patch(\'/one\', trackRequest((input: Request) => save(input.body)))' })
    expect(sites[0].function).toBe('trackRequest()')
  })
  it('does not give a shadowed wrapper the canonical route identity', () => {
    const sites = scanSources({ 'server/routes/fixture.ts': 'import {trackRequest} from \'../http/requestWork.js\'; function routes(trackRequest: unknown) { router.patch(\'/one\', trackRequest((input: Request) => save(input.body))) }' })
    expect(sites[0].function).toBe('routes/trackRequest()')
  })
  it('permits exact approved guards and rejects duplicate, moved and stale sites', () => {
    const sites = scan('existingGuard(request.body)')
    const legacy = sites.map(site => ({ ...site, reason: 'Phase 2 guard migration', phase: 2 }))
    expect(compareManifest(sites, legacy)).toEqual([])
    expect(compareManifest(scan('existingGuard(request.body); existingGuard(request.body)'), legacy)).not.toEqual([])
    expect(compareManifest(scanSources({ [file]: 'function other(request: Request) {existingGuard(request.body)}' }), legacy)).not.toEqual([])
    expect(compareManifest(scan('newService(request.body)'), legacy)).not.toEqual([])
    expect(compareManifest([], legacy)[0]).toContain('Stale')
  })
  it.each(['JSON.parse(text) as Config', 'parseToml(text) as Config', '(JSON.parse(text) as unknown) as Config'])('rejects new typed decoder: %s', (expression) => {
    expect(scanSources({ 'shared/new-loader.ts': `function load() {return ${expression}}` }).length).toBeGreaterThan(0)
  })
  it('tracks decoder aliases and typed assignments', () => {
    expect(scanSources({ 'shared/new-loader.ts': 'function load() {const raw=JSON.parse(text); const alias=raw; return alias as Config}' })).toHaveLength(1)
    expect(scanSources({ 'shared/new-loader.ts': 'const config: Config = JSON.parse(text)' })).toHaveLength(1)
    expect(scanSources({ 'shared/new-loader.ts': 'import {parseToml as parse} from \'./toml\'; const config = parse(text) as Config' })).toHaveLength(1)
    expect(scanSources({ 'shared/new-loader.ts': 'const config = JSON[\'parse\'](text) as Config' })).toHaveLength(1)
  })
  it('treats an unknown-annotated decoded value as opaque, not as a trusted-type promotion', () => {
    expect(scanSources({ 'shared/new-loader.ts': 'function load() {const raw: unknown = JSON.parse(text); return Array.isArray(raw) ? raw : []}' })).toEqual([])
    expect(scanSources({ 'shared/new-loader.ts': 'const raw: Config = JSON.parse(text)' })).toHaveLength(1)
    expect(scanSources({ 'shared/new-loader.ts': 'const raw: any = JSON.parse(text)' })).toHaveLength(1)
    expect(scanSources({ 'shared/new-loader.ts': 'function load() {const raw: unknown = JSON.parse(text); return raw as Config}' })).toHaveLength(1)
    expect(scanSources({ 'shared/new-loader.ts': 'function load() {const raw: unknown = JSON.parse(text); const alias: Config = raw; return alias}' })).toHaveLength(1)
  })
  it('allows syntax-only unknown-returning decoders outside finite ingress registry', () => expect(scanSources({ 'shared/trace.ts': 'function read(): unknown {return JSON.parse(text)}' })).toEqual([]))
  it('accepts a direct throwing canonical write-file parse in a registered loader', () => {
    const file = 'shared/loader.ts'
    expect(scanSources({ [file]: 'import {ProjectConfigWriteFileSchema as schema} from "@mdt/domain-contracts"; function load() {return schema.parse(JSON.parse(text))}' }, new Set([file]))).toEqual([])
  })
  it.each([
    'import {ProjectConfigWriteFileSchema as schema} from "./fake"; return schema.parse(JSON.parse(text))',
    'import {ProjectConfigWriteFileSchema as schema} from "@mdt/domain-contracts"; schema.safeParse(JSON.parse(text)); return {}',
    'import {ProjectConfigWriteFileSchema as schema} from "@mdt/domain-contracts"; function f(schema: unknown) {return schema.parse(JSON.parse(text))}',
    'import {ProjectConfigWriteFileSchema as schema} from "@mdt/domain-contracts"; const raw = JSON.parse(text); schema.parse(raw); return raw',
  ])('rejects unchecked/shadowed decoder consumption: %s', (body) => {
    const file = 'shared/loader.ts'
    expect(scanSources({ [file]: body }, new Set([file])).length).toBeGreaterThan(0)
  })
  it('rejects raw MCP members through renamed dispatcher arguments and aliases', () => {
    expect(scanSources({ 'mcp-server/src/tools/new.ts': 'class Tools {handleToolCall(name: string, input: unknown) {const alias=input; return alias.key}}' })).toHaveLength(1)
  })
})

const config = 'export const TOOL_NAMES = { WRITE: \'write\' } as const'
const index = 'import { defineTool } from \'./defineTool.js\'; class Tools {constructor() {this.registry = {[TOOL_NAMES.WRITE]: defineTool(schema, run)}} handleToolCall(name: string, args: unknown) {}}'
describe('registry fixtures', () => {
  it('accepts real wrapper entries', () => expect(checkRegistry(index, config)).toEqual([]))
  it('rejects a new advertised tool without registry entry', () => expect(checkRegistry(index, 'export const TOOL_NAMES = {WRITE:\'write\', NEW:\'new\'} as const')).not.toEqual([]))
  it('rejects local or unrelated defineTool', () => {
    expect(checkRegistry(index.replace('\'./defineTool.js\'', '\'./fake.js\''), config)).not.toEqual([])
    expect(checkRegistry(`${index}; function defineTool() {}`, config)).not.toEqual([])
  })
  it('rejects typed raw dispatcher arguments', () => expect(checkRegistry(index.replace('args: unknown', 'args: Record<string,unknown>'), config)).not.toEqual([]))
})

describe('phase 4 persisted parser recognition', () => {
  const file = 'shared/persisted.ts'
  it.each(['ProjectConfigReadFileSchema', 'ProjectRegistryReadFileSchema', 'ProjectRegistrySharingFileSchema', 'ProjectDocumentReadFileSchema', 'ProjectConfigDisplayFileSchema', 'PersistedTicketFrontmatterSchema', 'TemplatesFileSchema', 'PendingOperationFileSchema', 'PendingProjectionFileSchema', 'ProjectionReadModelFileSchema'])('accepts canonical %s, rejects safeParse/raw reuse and shadowed imports', (schema) => {
    const imported = `import {${schema} as schema} from '@mdt/domain-contracts';`
    const scan = (body: string) => scanSources({ [file]: imported + body }, new Set([file]))
    expect(scan('function read() {return schema.parse(JSON.parse(text))}')).toEqual([])
    expect(scan('schema.safeParse(JSON.parse(text)); return {}').length).toBeGreaterThan(0)
    expect(scan('const raw=JSON.parse(text); schema.parse(raw); return raw').length).toBeGreaterThan(0)
    expect(scan('function read(schema: unknown) {return schema.parse(JSON.parse(text))}').length).toBeGreaterThan(0)
    expect(scanSources({ [file]: `import {${schema} as schema} from './fake'; schema.parse(JSON.parse(text))` }, new Set([file])).length).toBeGreaterThan(0)
  })
  it.each(['parsePinStateOrDefault', 'parseDocumentFavStateOrDefault'])('accepts the canonical tolerant parser %s consuming the decoded value directly', (parser) => {
    const scan = (body: string) => scanSources({ [file]: body }, new Set([file]))
    expect(scan(`import {${parser} as parse} from '@mdt/domain-contracts'; function read() {return parse(JSON.parse(text))}`)).toEqual([])
    expect(scan(`import {${parser} as parse} from './fake'; function read() {return parse(JSON.parse(text))}`).length).toBeGreaterThan(0)
    expect(scan(`import {${parser} as parse} from '@mdt/domain-contracts'; function read(parse: unknown) {return parse(JSON.parse(text))}`).length).toBeGreaterThan(0)
    expect(scan(`import {${parser} as parse} from '@mdt/domain-contracts'; function read() {const raw = JSON.parse(text); parse(raw); return raw}`).length).toBeGreaterThan(0)
    expect(scan(`import {${parser} as parse} from '@mdt/domain-contracts'; function read() {return parse(other, JSON.parse(text))}`).length).toBeGreaterThan(0)
  })
  it('recognizes gray-matter .data only inside a canonical frontmatter parse', () => {
    const prefix = 'import matter from "gray-matter"; import {PersistedTicketFrontmatterSchema as schema} from "@mdt/domain-contracts";'
    expect(scanSources({ [file]: `${prefix}return schema.parse(matter(text).data)` }, new Set([file]))).toEqual([])
    expect(scanSources({ [file]: `${prefix}return matter(text).data` }, new Set([file]))).toHaveLength(1)
  })
})
