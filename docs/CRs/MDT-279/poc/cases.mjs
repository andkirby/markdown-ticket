const hook = 'frontend/src/components/routes/hooks/useA.ts'
const sibling = 'frontend/src/components/routes/hooks/useB.ts'
const shell = 'frontend/src/components/routes/ProjectRouteHandler.tsx'
const policy = 'frontend/src/policy.ts'
const domain = 'domain-contracts/src/index.ts'
const leaf = 'export const value = 1; export interface Value {}'
const route = 'route-hooks-do-not-reach-shell'
const peer = 'route-hooks-do-not-reach-siblings'
const pure = 'declared-policy-is-pure'

export default [
  { name: 'frontend-alias-tsx', sources: { 'frontend/src/main.tsx': "import {value} from '@/value'; export const App = () => <b>{value}</b>", 'frontend/src/value.ts': leaf, 'server/value.ts': leaf }, edge: ['frontend/src/main.tsx', 'frontend/src/value.ts'] },
  { name: 'shared-alias', sources: { 'frontend/src/a.ts': "import type {Value} from '@mdt/shared/models/Value'; export type A = Value", 'shared/models/Value.ts': leaf }, edge: ['frontend/src/a.ts', 'shared/models/Value.ts'] },
  { name: 'shell-to-hook', sources: { [shell]: "import {value} from './hooks/useA'; export const Shell = () => value", [hook]: leaf } },
  { name: 'hook-to-shell-relative', sources: { [hook]: "import {value} from '../ProjectRouteHandler'; export const hook = () => value", [shell]: leaf }, rule: route },
  { name: 'hook-to-shell-alias', sources: { [hook]: "import {value} from '@/components/routes/ProjectRouteHandler'; export const hook = () => value", [shell]: leaf }, rule: route },
  { name: 'hook-to-shell-barrel', sources: { [hook]: "import {value} from '@/bridge'; export const hook = () => value", 'frontend/src/bridge.ts': "export * from './components/routes/ProjectRouteHandler'", [shell]: leaf }, rule: route },
  { name: 'hook-to-sibling-type', sources: { [hook]: "import type {Value} from './useB'; export type A = Value", [sibling]: leaf }, rule: peer },
  { name: 'hook-to-sibling-barrel', sources: { [hook]: "import {value} from '@/bridge'; export const hook = () => value", 'frontend/src/bridge.ts': "export * from './components/routes/hooks/useB'", [sibling]: leaf }, rule: peer },
  { name: 'policy-to-domain-type', sources: { [policy]: "import type {Value} from '@mdt/domain-contracts'; export type Policy = Value", [domain]: leaf } },
  { name: 'policy-to-react', sources: { [policy]: "import {useState} from 'react'; export const policy = useState" }, rule: pure },
  { name: 'policy-to-ui', sources: { [policy]: "import {value} from './components/Card'; export const policy = value", 'frontend/src/components/Card.tsx': leaf }, rule: pure },
  { name: 'policy-to-io-adapter', sources: { [policy]: "import {value} from './adapters/api'; export const policy = value", 'frontend/src/adapters/api.ts': leaf }, rule: pure },
  { name: 'runtime-cycle', sources: { 'frontend/src/a.ts': "export * from './b'", 'frontend/src/b.ts': "export const value = () => import('./a')" }, rule: 'no-runtime-cycle' },
  { name: 'type-only-cycle', sources: { 'frontend/src/a.ts': "import type {B} from './b'; export interface A {b: B}", 'frontend/src/b.ts': "import type {A} from './a'; export interface B {a: A}" } },
  { name: 'mixed-type-runtime-cycle', sources: { 'frontend/src/a.ts': "import type {B} from './b'; export const value = 1; export interface A {b: B}", 'frontend/src/b.ts': "import {value} from './a'; export interface B {a: typeof value}" } },
  { name: 'literal-dynamic-forbidden', sources: { [hook]: "export const hook = () => import('../ProjectRouteHandler')", [shell]: leaf }, rule: route },
  { name: 'unresolved-relative', sources: { 'frontend/src/a.ts': "import './missing'" }, rule: 'no-unresolved' },
  { name: 'unresolved-alias', sources: { 'frontend/src/a.ts': "import '@/missing'" }, rule: 'no-unresolved' },
  { name: 'computed-import-limit', sources: { [hook]: "export const hook = (name: string) => import(name)", [shell]: leaf }, limitation: 'Computed import target is absent from both static graphs.' },
]
