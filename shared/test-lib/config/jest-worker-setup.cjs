/**
 * Jest setupFiles: give each worker its own directory under the run-scoped
 * CONFIG_DIR, before any test module loads (MDT-299 F-R1).
 *
 * Processes that share a CONFIG_DIR race on the `.write-test` probe in
 * shared/utils/constants.ts, and the loser falls back to ~/.config.
 *
 * CommonJS: Jest loads setupFiles without ESM support in the CJS packages.
 */
const { mkdirSync } = require('node:fs')
const { join } = require('node:path')
const process = require('node:process')

const root = process.env.MDT_TEST_ISOLATED_CONFIG_DIR
if (!root)
  throw new Error('jest-worker-setup.cjs needs jest-global-setup.mjs as globalSetup')

const workerDir = join(root, `worker-${process.env.JEST_WORKER_ID}`)
mkdirSync(workerDir, { recursive: true })
process.env.CONFIG_DIR = workerDir
