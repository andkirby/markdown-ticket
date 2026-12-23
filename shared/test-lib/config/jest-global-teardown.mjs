// Jest globalTeardown: remove the run-scoped CONFIG_DIR (MDT-299 F-R1).
import { removeIsolatedConfigDir } from './isolated-config-dir.mjs'

export default function globalTeardown() {
  removeIsolatedConfigDir()
}
