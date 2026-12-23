// Bun test preload: isolate CONFIG_DIR before any test module loads (MDT-299 F-R1).
// Bun.spawn() without `env` uses the startup environment, not this one; tests
// that spawn the CLI with Bun.spawn must pass `env: process.env` explicitly.
import process from 'node:process'
import { createIsolatedConfigDir, removeIsolatedConfigDir } from './isolated-config-dir.mjs'

createIsolatedConfigDir()
process.on('exit', removeIsolatedConfigDir)
