/**
 * One Jest project per tsconfig.
 *
 * ts-jest caches a single compiler per Jest config in each worker, so several
 * ts-jest transforms with different tsconfigs in one config share whichever
 * tsconfig loads first: suites then pass or fail by scheduling order. Separate
 * projects keep the compilers apart.
 */

const MIGRATION_SUITE = '<rootDir>/src/__tests__/zod-migration.test.ts'
const TYPE_SUITE = '<rootDir>/src/__tests__/contract-types.test.ts'

// Run by `bun run test:bun`; Jest cannot load the bun:test module.
const BUN_SUITES = [
  '<rootDir>/src/project/__tests__/phase23-input\\.test\\.ts$',
  '<rootDir>/src/ticket/__tests__/patterns\\.test\\.ts$',
  '<rootDir>/src/search/__tests__/search\\.test\\.ts$',
]

function project(displayName, tsconfig, overrides) {
  return {
    displayName,
    testEnvironment: 'node',
    roots: ['<rootDir>/src'],
    moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx', 'json', 'node'],
    moduleNameMapper: { '^(\\.{1,2}/.*)\\.js$': '$1' },
    transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig }] },
    ...overrides,
  }
}

export default {
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.d.ts',
    '!src/**/*.test.ts',
    '!src/**/*.spec.ts',
  ],
  projects: [
    project('unit', 'tsconfig.test.json', {
      testMatch: ['**/__tests__/**/*.ts', '**/?(*.)+(spec|test).ts'],
      testPathIgnorePatterns: ['/node_modules/', ...BUN_SUITES, `${MIGRATION_SUITE}$`, `${TYPE_SUITE}$`],
    }),
    project('zod-migration', 'tsconfig.migration-tests.json', { testMatch: [MIGRATION_SUITE] }),
    project('contract-types', 'tsconfig.type-tests.json', { testMatch: [TYPE_SUITE] }),
  ],
}
