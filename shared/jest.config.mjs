/** @type {import('jest').Config} */
export default {
  testEnvironment: 'node',
  preset: 'ts-jest/presets/default-esm',
  extensionsToTreatAsEsm: ['.ts'],
  roots: ['<rootDir>'],
  testMatch: [
    '**/__tests__/**/*.test.ts',
    '**/__tests__/**/*.spec.ts',
    '**/tests/**/*.test.ts',
    '**/tests/**/*.spec.ts',
  ],
  // bun:test suites run through `bun run test:bun`, not Jest (MDT-299 F-T1).
  testPathIgnorePatterns: [
    '/node_modules/',
    '<rootDir>/tests/services/release-discovery/',
  ],
  // Run-scoped temp CONFIG_DIR: no test reaches ~/.config (MDT-299 F-R1).
  globalSetup: '<rootDir>/test-lib/config/jest-global-setup.mjs',
  globalTeardown: '<rootDir>/test-lib/config/jest-global-teardown.mjs',
  setupFiles: ['<rootDir>/test-lib/config/jest-worker-setup.cjs'],
  forceExit: true,
  collectCoverageFrom: [
    '**/test-lib/**/*.ts',
    '**/tools/**/*.ts',
    '**/services/**/*.ts',
    '**/models/**/*.ts',
    '!**/node_modules/**',
    '!**/dist/**',
    '!**/*.d.ts',
    '!**/__tests__/**',
    '!**/tests/**',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  moduleNameMapper: {
    '^(\\.{1,2}/.*)\\.js$': '$1',
    '^@mdt/domain-contracts$': '<rootDir>/../domain-contracts/src/index.ts',
    '^@mdt/domain-contracts/(.*)$': '<rootDir>/../domain-contracts/src/$1',
  },
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        useESM: true,
        tsconfig: {
          allowSyntheticDefaultImports: true,
          esModuleInterop: true,
        },
      },
    ],
  },
  testTimeout: 30000,
  verbose: true,
}
