/**
 * Registry leak probe (MDT-299 F-R1).
 *
 * Product code falls back to ~/.config/markdown-ticket when CONFIG_DIR does not
 * reach it. A test that spawns the CLI or server can call this after the run to
 * prove nothing registered its temp project in the user's default registry.
 * Read-only: it never writes to or cleans the default registry.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

/** The registry directory product code uses when CONFIG_DIR is unset. */
export function defaultRegistryDirectory(): string {
  return join(homedir(), '.config', 'markdown-ticket', 'projects')
}

/** Default-registry entry files whose content mentions `needle` (e.g. a test temp dir). */
export function defaultRegistryEntriesReferencing(needle: string): string[] {
  const directory = defaultRegistryDirectory()
  if (!existsSync(directory))
    return []
  return readdirSync(directory)
    .filter(name => name.endsWith('.toml'))
    .filter(name => readFileSync(join(directory, name), 'utf8').includes(needle))
}
