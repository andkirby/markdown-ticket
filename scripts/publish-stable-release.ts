/** Explicit stable release publication; default execution only prepares a local receipt. */
import { Buffer } from 'node:buffer'
import { closeSync, constants, fstatSync, openSync, readSync } from 'node:fs'
import process from 'node:process'
import { TextDecoder } from 'node:util'
import { createGitHubProvider, createGitSource } from './releases/adapters'
import { PublicationError, publishStableRelease } from './releases/publication'

function readNotes(path: string) {
  const descriptor = openSync(path, constants.O_RDONLY | constants.O_NONBLOCK)
  try {
    const stat = fstatSync(descriptor)
    if (!stat.isFile() || stat.size > 131072)
      throw new PublicationError('invalid-input')
    const bytes = Buffer.alloc(131073)
    let length = 0
    while (length < bytes.length) {
      const count = readSync(descriptor, bytes, length, bytes.length - length, null)
      if (count === 0)
        break
      length += count
    }
    if (length > 131072)
      throw new PublicationError('invalid-input')
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes.subarray(0, length))
  }
  finally {
    closeSync(descriptor)
  }
}

async function main(args: string[]) {
  if (args.length === 1 && args[0] === '--help') {
    console.log('bun run release:stable --tag vX.Y.Z --commit FULL_SHA --notes FILE [--repository OWNER/REPO] [--publish]\nDefault: local preparation. --publish creates/verifies a stable release for an existing tag through github.com using gh authentication.')
    return
  }
  let publish = false
  const values = new Map<string, string>()
  for (let i = 0; i < args.length; i++) {
    const key = args[i]
    if (key === '--publish' && !publish) {
      publish = true
      continue
    }
    if (!['--tag', '--commit', '--notes', '--repository'].includes(key) || values.has(key) || !args[i + 1] || args[i + 1].startsWith('--'))
      throw new PublicationError('invalid-input')
    values.set(key, args[++i])
  }
  const tag = values.get('--tag')
  const commit = values.get('--commit')
  const notesPath = values.get('--notes')
  if (!tag || !commit || !notesPath)
    throw new PublicationError('invalid-input')
  let notes: string
  try {
    notes = readNotes(notesPath)
  }
  catch {
    throw new PublicationError('invalid-input')
  }
  const repository = values.get('--repository') ?? 'andkirby/markdown-ticket'
  const ports = { source: createGitSource(process.cwd()), provider: createGitHubProvider(repository) }
  console.log(JSON.stringify(await publishStableRelease({ repository, tag, commit, notes }, ports, publish)))
}
if (import.meta.main) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(JSON.stringify({ error: error instanceof PublicationError ? error.code : 'publication-failed' }))
    process.exitCode = 1
  })
}
