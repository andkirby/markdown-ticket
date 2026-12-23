import antfu from '@antfu/eslint-config'

export default antfu(
  {
    typescript: true,
    test: true,
    // antfu's default excludes contain '**/output' (meant for build output), which
    // also matched the source directories src/output and tests/*/output (MDT-300 AC-17).
    ignores: defaults => [
      ...defaults.filter(glob => glob !== '**/output'),
      'dist',
      'node_modules',
      'coverage',
      '**/*.md',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    rules: {
      'ts/no-explicit-any': 'off',
      'jsdoc/check-param-names': 'off',
      'no-console': 'off',
    },
  },
  {
    files: ['**/*.test.ts', '**/*.test.tsx', '**/*.spec.ts', '**/*.spec.tsx'],
    rules: {
      'no-console': 'off',
      'test/prefer-lowercase-title': 'off',
    },
  },
)
