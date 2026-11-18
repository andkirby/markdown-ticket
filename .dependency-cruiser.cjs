// MDT-282: the single frontend dependency-policy owner. See frontend-routes-architecture.md.
// Explicit decision-core owners; a directory name alone never implies purity.
const purePolicies = '^frontend/src/(?:components/routes/viewModeDerivation|utils/(?:ticketLevels|linkTargetPolicy)|components/DocumentsView/(?:documentTreeTraversal|pathSelectionModel))\\.ts$'

/** @type {import('dependency-cruiser').IConfiguration} */
const configuration = {
  forbidden: [
    {
      name: 'route-hooks-do-not-reach-shell',
      severity: 'error',
      from: { path: '^frontend/src/components/routes/hooks/' },
      to: {
        path: '^frontend/src/(?:App|components/routes/(?:ProjectRouteHandler|ProjectOverlays))\\.tsx$',
        reachable: true,
      },
    },
    {
      name: 'route-hooks-do-not-reach-siblings',
      severity: 'error',
      from: { path: '^frontend/src/components/routes/hooks/(.+)\\.tsx?$' },
      to: {
        path: '^frontend/src/components/routes/hooks/',
        pathNot: '^frontend/src/components/routes/hooks/$1\\.tsx?$',
        reachable: true,
      },
    },
    {
      name: 'declared-policy-is-pure',
      severity: 'error',
      from: { path: purePolicies },
      to: {
        path: '(?:^|/)node_modules/(?:react|react-dom|react-router|react-router-dom)(?:/|$)|^(?:node:|fs(?:/|$)|frontend/src/(?:components/(?!routes/viewModeDerivation)|services/|adapters/))',
        pathNot: purePolicies,
        reachable: true,
      },
    },
    {
      name: 'no-unresolved',
      severity: 'error',
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'no-runtime-cycle',
      severity: 'error',
      from: {},
      to: {
        circular: true,
        dependencyTypesNot: ['type-only'],
        viaOnly: { dependencyTypesNot: ['type-only'] },
      },
    },
  ],
  options: {
    tsConfig: { fileName: 'frontend/tsconfig.json' },
    tsPreCompilationDeps: true,
    preserveSymlinks: true,
    enhancedResolveOptions: { exportsFields: ['exports'], conditionNames: ['import', 'default'] },
    doNotFollow: { path: 'node_modules|^(?:shared|domain-contracts)/dist/' },
    exclude: { path: '^frontend/src/styleguide/dist/|\\.(?:test|spec)\\.[cm]?[jt]sx?$|/test-setup\\.ts$|\\.d\\.ts$' },
  },
}

module.exports = configuration
