/**
 * Root `postinstall`: install the lefthook git hooks when lefthook is on PATH.
 *
 * lefthook is a system tool, not a package dependency, so a fresh clone or a
 * CI runner may not have it. Without it, `bun install` still succeeds and
 * prints how to install the hooks later. When lefthook exists, a failing
 * `lefthook install` still fails the install.
 */
import process from 'node:process'

const lefthook = Bun.which('lefthook')

if (!lefthook) {
  console.log('lefthook not found on PATH: git hooks were not installed. Install lefthook, then run `lefthook install`.')
}
else {
  const result = Bun.spawnSync([lefthook, 'install'], { stdout: 'inherit', stderr: 'inherit' })
  process.exitCode = result.exitCode
}
