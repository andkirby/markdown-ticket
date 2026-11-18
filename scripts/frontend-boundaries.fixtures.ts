/** MDT-282: filesystem inputs and expected outcomes; policy lives in .dependency-cruiser.cjs. */
interface BoundaryFixture {
  name: string
  sources: Record<string, string>
  rule?: string
  edge?: [string, string]
  limitation?: string
  legacyRouteRestriction?: boolean
}

const hook = 'frontend/src/components/routes/hooks/useA.ts'
const sibling = 'frontend/src/components/routes/hooks/useB.ts'
const shell = 'frontend/src/components/routes/ProjectRouteHandler.tsx'
const policy = 'frontend/src/utils/ticketLevels.ts'
const domain = 'domain-contracts/src/index.ts'
const leaf = 'export const value = 1; export interface Value {}'
const route = 'route-hooks-do-not-reach-shell'
const peer = 'route-hooks-do-not-reach-siblings'
const pure = 'declared-policy-is-pure'

export const frontendBoundaryFixtures: BoundaryFixture[] = [
  { name: 'frontend-alias-tsx', sources: { 'frontend/src/main.tsx': 'import {value} from \'@/value\'; export const App = () => <b>{value}</b>', 'frontend/src/value.ts': leaf, 'server/value.ts': leaf }, edge: ['frontend/src/main.tsx', 'frontend/src/value.ts'] },
  { name: 'shared-alias', sources: { 'frontend/src/a.ts': 'import type {Value} from \'@mdt/shared/models/Value\'; export type A = Value', 'shared/models/Value.ts': leaf }, edge: ['frontend/src/a.ts', 'shared/models/Value.ts'] },
  { name: 'shell-to-hook', sources: { [shell]: 'import {value} from \'./hooks/useA\'; export const Shell = () => value', [hook]: leaf } },
  { name: 'hook-to-shell-relative', sources: { [hook]: 'import {value} from \'../ProjectRouteHandler\'; export const hook = () => value', [shell]: leaf }, rule: route },
  { name: 'hook-to-shell-alias', sources: { [hook]: 'import {value} from \'@/components/routes/ProjectRouteHandler\'; export const hook = () => value', [shell]: leaf }, rule: route },
  { name: 'hook-to-shell-barrel', sources: { [hook]: 'import {value} from \'@/bridge\'; export const hook = () => value', 'frontend/src/bridge.ts': 'export * from \'./components/routes/ProjectRouteHandler\'', [shell]: leaf }, rule: route },
  { name: 'hook-to-sibling-type', sources: { [hook]: 'import type {Value} from \'./useB\'; export type A = Value', [sibling]: leaf }, rule: peer },
  { name: 'hook-to-sibling-barrel', sources: { [hook]: 'import {value} from \'@/bridge\'; export const hook = () => value', 'frontend/src/bridge.ts': 'export * from \'./components/routes/hooks/useB\'', [sibling]: leaf }, rule: peer },
  { name: 'policy-to-domain-type', sources: { [policy]: 'import type {Value} from \'@mdt/domain-contracts\'; export type Policy = Value', [domain]: leaf } },
  { name: 'policy-to-react', sources: { [policy]: 'import {useState} from \'react\'; export const policy = useState' }, rule: pure },
  { name: 'policy-to-ui', sources: { [policy]: 'import {value} from \'../components/Card\'; export const policy = value', 'frontend/src/components/Card.tsx': leaf }, rule: pure },
  { name: 'policy-to-io-adapter', sources: { [policy]: 'import {value} from \'../adapters/api\'; export const policy = value', 'frontend/src/adapters/api.ts': leaf }, rule: pure },
  ...['utils/linkTargetPolicy', 'components/DocumentsView/documentTreeTraversal', 'components/DocumentsView/pathSelectionModel'].flatMap(owner => [
    { name: `${owner} rejects React`, sources: { [`frontend/src/${owner}.ts`]: 'export {useState} from \'react\'' }, rule: pure },
    { name: `${owner} rejects UI through alias`, sources: { [`frontend/src/${owner}.ts`]: 'export {value} from \'@/components/Card\'', 'frontend/src/components/Card.tsx': leaf }, rule: pure },
    { name: `${owner} permits domain data`, sources: { [`frontend/src/${owner}.ts`]: 'import type {Value} from \'@mdt/domain-contracts\'; export type Data = Value', [domain]: leaf } },
  ]),
  { name: 'declared decision cores may compose', sources: { 'frontend/src/components/DocumentsView/pathSelectionModel.ts': 'export {value} from \'./documentTreeTraversal\'', 'frontend/src/components/DocumentsView/documentTreeTraversal.ts': leaf } },
  { name: 'runtime-cycle', sources: { 'frontend/src/a.ts': 'export * from \'./b\'', 'frontend/src/b.ts': 'export const value = () => import(\'./a\')' }, rule: 'no-runtime-cycle' },
  { name: 'type-only-cycle', sources: { 'frontend/src/a.ts': 'import type {B} from \'./b\'; export interface A {b: B}', 'frontend/src/b.ts': 'import type {A} from \'./a\'; export interface B {a: A}' } },
  { name: 'mixed-type-runtime-cycle', sources: { 'frontend/src/a.ts': 'import type {B} from \'./b\'; export const value = 1; export interface A {b: B}', 'frontend/src/b.ts': 'import {value} from \'./a\'; export interface B {a: typeof value}' } },
  { name: 'literal-dynamic-forbidden', sources: { [hook]: 'export const hook = () => import(\'../ProjectRouteHandler\')', [shell]: leaf }, rule: route },
  { name: 'unresolved-relative', sources: { 'frontend/src/a.ts': 'import \'./missing\'' }, rule: 'no-unresolved' },
  { name: 'unresolved-alias', sources: { 'frontend/src/a.ts': 'import \'@/missing\'' }, rule: 'no-unresolved' },
  { name: 'computed-import-limit', sources: { [hook]: 'export const hook = (name: string) => import(name)', [shell]: leaf }, limitation: 'Computed import target is absent from both static graphs.' },
  { name: 'nested hook alias sibling', sources: { 'frontend/src/components/routes/hooks/nested/useA.ts': 'import type {Value} from \'@/components/routes/hooks/useB\'; export type A = Value', [sibling]: leaf }, rule: peer, legacyRouteRestriction: true },
  { name: 'nested hook relative sibling', sources: { 'frontend/src/components/routes/hooks/nested/useA.ts': 'export {value} from \'./useB\'', 'frontend/src/components/routes/hooks/nested/useB.ts': leaf }, rule: peer, legacyRouteRestriction: true },
  { name: 'policy-to-react-dom', sources: { [policy]: 'export {createPortal} from \'react-dom\'' }, rule: pure },
  { name: 'policy-to-router', sources: { [policy]: 'export {useNavigate} from \'react-router-dom\'' }, rule: pure },
  { name: 'policy-to-node-fs', sources: { [policy]: 'export {readFile} from \'node:fs/promises\'' }, rule: pure },
  { name: 'policy-to-bare-fs', sources: { [policy]: 'export {readFile} from \'fs/promises\'' }, rule: pure },
  { name: 'asset-leaf', sources: { 'frontend/src/a.ts': 'import icon from \'./icon.svg\'; export const logo = icon', 'frontend/src/icon.svg': '<svg />' } },
  { name: 'package-exports', sources: { 'frontend/src/a.ts': 'export {default as diagram} from \'mermaid\'' } },
  ...[
    { target: shell, rule: route, specifiers: ['../ProjectRouteHandler', '../ProjectRouteHandler.tsx', '../ProjectRouteHandler.js', '@/components/routes/ProjectRouteHandler'] },
    { target: 'frontend/src/components/routes/ProjectOverlays.tsx', rule: route, specifiers: ['../ProjectOverlays', '../ProjectOverlays.tsx', '../ProjectOverlays.js', '@/components/routes/ProjectOverlays'] },
    { target: 'frontend/src/App.tsx', rule: route, specifiers: ['../../../App', '../../../App.tsx', '../../../App.js', '@/App'] },
    { target: sibling, rule: peer, specifiers: ['./useB', './useB.ts', './useB.js', '@/components/routes/hooks/useB'] },
  ].flatMap(({ target, rule, specifiers }) => specifiers.flatMap(specifier => [
    `import {value} from '${specifier}'; export const hook = () => value`,
    `import type {Value} from '${specifier}'; export type Hook = Value`,
    `export {value} from '${specifier}'`,
  ].map((source, index) => ({
    name: `legacy route import ${specifier} form ${index}`,
    sources: { [hook]: source, [target]: leaf },
    rule,
    legacyRouteRestriction: true,
  })))),
]
