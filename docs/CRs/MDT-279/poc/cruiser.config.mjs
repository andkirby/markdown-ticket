// Experiment only. Run from the repository root; not a production policy owner.
export function rules(prefix = 'frontend/src') {
  const hook = `${prefix}/components/routes/hooks/`
  return [
    {
      name: 'route-hooks-do-not-reach-shell', severity: 'error',
      from: { path: `^${hook}` },
      to: { path: `^${prefix}/(?:App|components/routes/(?:ProjectRouteHandler|ProjectOverlays))\\.tsx$`, reachable: true },
    },
    {
      name: 'route-hooks-do-not-reach-siblings', severity: 'error',
      from: { path: `^${hook}([^/]+)\\.tsx?$` },
      to: { path: `^${hook}`, pathNot: `^${hook}$1\\.tsx?$`, reachable: true },
    },
    {
      name: 'declared-policy-is-pure', severity: 'error',
      from: { path: `^${prefix}/(?:components/routes/viewModeDerivation|utils/ticketLevels|policy)\\.tsx?$` },
      to: { path: `(?:^|/)node_modules/react(?:/|$)|^(?:react(?:/|$)|node:|${prefix}/(?:components/(?!routes/viewModeDerivation)|services/|adapters/))`, reachable: true },
    },
    {
      name: 'no-unresolved', severity: 'error', from: {}, to: { couldNotResolve: true },
    },
    {
      name: 'no-runtime-cycle', severity: 'error', from: {},
      to: { circular: true, dependencyTypesNot: ['type-only'], viaOnly: { dependencyTypesNot: ['type-only'] } },
    },
  ]
}

export default {
  forbidden: rules(),
  options: {
    tsConfig: { fileName: 'frontend/tsconfig.json' },
    tsPreCompilationDeps: true,
    preserveSymlinks: true,
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'default'] },
    doNotFollow: { path: 'node_modules|^(?:shared|domain-contracts)/dist/' },
    exclude: { path: '^frontend/src/styleguide/dist/|\\.(?:test|spec)\\.[cm]?[jt]sx?$|/test-setup\\.ts$|\\.d\\.ts$' },
  },
}
