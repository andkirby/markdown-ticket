/** @type {import('jest').Config} */
export default {
  resolver: '<rootDir>/jest-resolver.cjs',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests'],
  testMatch: [
    '**/tests/**/*.test.ts',
    '**/tests/**/*.spec.ts',
  ],
  collectCoverageFrom: [
    'app.ts',
    'bootstrap/**/*.ts',
    'modules/**/*.ts',
    '**/services/**/*.ts',
    '!**/node_modules/**',
    '!**/dist/**',
    '!**/*.d.ts',
    '!**/tests/**',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov', 'html'],
  // Run-scoped temp CONFIG_DIR: no test reaches ~/.config (MDT-299 F-R1).
  globalSetup: '<rootDir>/../shared/test-lib/config/jest-global-setup.mjs',
  globalTeardown: '<rootDir>/../shared/test-lib/config/jest-global-teardown.mjs',
  setupFiles: ['<rootDir>/../shared/test-lib/config/jest-worker-setup.cjs'],
  setupFilesAfterEnv: [
    '<rootDir>/tests/utils/setupTests.ts',
  ],
  moduleNameMapper: {
    '^@mdt/shared/services/release-discovery/(.*)\\.js$': '<rootDir>/../shared/services/release-discovery/$1',
    '^@mdt/shared/utils/(workGroup|shutdown\\.node)\\.js$': '<rootDir>/../shared/utils/$1.ts',
    '^@mdt/shared/utils/buildIdentity(\\.node)?\\.js$': '<rootDir>/../shared/utils/buildIdentity$1.ts',
    '^@mdt/shared/services/TicketService\\.js$': '<rootDir>/../shared/services/TicketService.ts',
    '^@mdt/shared/services/project/ProjectConfigService\\.js$': '<rootDir>/../shared/services/project/ProjectConfigService.ts',
    '^@mdt/shared/services/search/(.*)\\.js$': '<rootDir>/../shared/services/search/$1',
    '^@mdt/shared/services/cloud-sync/(.*)\\.js$': '<rootDir>/../shared/services/cloud-sync/$1',
    '^@/(.*)$': '<rootDir>/$1',
    // Add domain-contracts mapping
    '^@mdt/domain-contracts$': '<rootDir>/../domain-contracts/src/index.ts',
    '^@mdt/domain-contracts/(.*)$': '<rootDir>/../domain-contracts/src/$1',
    '^@mdt/shared/services/WorktreeService\\.js$': '<rootDir>/../shared/services/WorktreeService.ts',
    // MDT-226: use real cloud-sync stream/read-model source during server tests
    '^@mdt/shared/services/cloud-sync/CloudProjectionReadModel\\.js$': '<rootDir>/../shared/services/cloud-sync/CloudProjectionReadModel.ts',
    '^@mdt/shared/services/cloud-sync/CloudProjectionStreamClient\\.js$': '<rootDir>/../shared/services/cloud-sync/CloudProjectionStreamClient.ts',
    // MDT-226 incident recovery: real session client + activation state store
    '^@mdt/shared/services/cloud-sync/CloudProjectionSessionClient\\.js$': '<rootDir>/../shared/services/cloud-sync/CloudProjectionSessionClient.ts',
    '^@mdt/shared/services/cloud-sync/projection-stream-state-store\\.js$': '<rootDir>/../shared/services/cloud-sync/projection-stream-state-store.ts',
    // Use real shared ticket-subdocument services during server tests
    '^@mdt/shared/services/ticket/(.*)\\.js$': '<rootDir>/../shared/services/ticket/$1',
    '^@mdt/shared/services/ticket/(.*)$': '<rootDir>/../shared/services/ticket/$1',
    // Map shared modules to mocks, but exclude test-lib (uses real implementation from TypeScript source)
    '^@mdt/shared/test-lib$': '<rootDir>/../shared/test-lib/index.ts',
    '^@mdt/shared/test-lib/(.*)$': '<rootDir>/../shared/test-lib/$1',
    // Exclude toml and Ticket from mocks (their mock files re-export the real implementation)
    '^@mdt/shared/utils/toml$': '<rootDir>/../shared/utils/toml.ts',
    '^@mdt/shared/utils/toml\\.js$': '<rootDir>/../shared/utils/toml.ts',
    '^@mdt/shared/models/Ticket$': '<rootDir>/../shared/models/Ticket.ts',
    '^@mdt/shared/models/Ticket\\.js$': '<rootDir>/../shared/models/Ticket.ts',
    // Use real keyNormalizer (not mock) for search normalization
    '^@mdt/shared/utils/keyNormalizer\\.js$': '<rootDir>/../shared/utils/keyNormalizer.ts',
    '^@mdt/shared/utils/keyNormalizer$': '<rootDir>/../shared/utils/keyNormalizer.ts',
    // Map shared modules to mocks, removing .js extension
    '^@mdt/shared/(.*)\\.js$': '<rootDir>/tests/mocks/shared/$1',
    '^@mdt/shared/(.*)$': '<rootDir>/tests/mocks/shared/$1',
  },
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        tsconfig: 'tsconfig.json',
      },
    ],
  },
  transformIgnorePatterns: [
    'node_modules/(?!(.*\\.mjs$|@mdt/shared/dist|@mdt/domain-contracts/dist))',
  ],
  testTimeout: 10000,
}
