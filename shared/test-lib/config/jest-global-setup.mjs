// Jest globalSetup: workers inherit the isolated CONFIG_DIR (MDT-299 F-R1).
import { createIsolatedConfigDir } from './isolated-config-dir.mjs'

export default function globalSetup() {
  createIsolatedConfigDir()
}
