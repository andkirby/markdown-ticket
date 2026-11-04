/** Maintainer-only stable publication policy; runtime discovery does not import this module. */
import { Buffer } from 'node:buffer'
import { createHash } from 'node:crypto'
import { StableReleaseVersionSchema } from '@mdt/domain-contracts'
import { z } from 'zod'

const RepositorySchema = z.string().regex(/^[a-z\d](?:[a-z\d-]*[a-z\d])?\/[a-z\d][\w.-]*$/i).refine(value => !value.split('/').some(part => part === '.' || part === '..')).transform(value => value.toLowerCase())
const CommitSchema = z.string().regex(/^[a-f\d]{40}$/)
const InputSchema = z.strictObject({
  repository: RepositorySchema,
  tag: z.string().max(100).refine(value => StableReleaseVersionSchema.safeParse(value.replace(/^v/, '')).success),
  commit: CommitSchema,
  notes: z.string().min(1).max(131072).refine(value => value.trim().length > 0 && Buffer.byteLength(value) <= 131072),
})
const ReleaseSchema = z.object({
  id: z.number().int().positive().safe(),
  tag_name: z.string(),
  name: z.string(),
  body: z.string(),
  draft: z.boolean(),
  prerelease: z.boolean(),
  html_url: z.string(),
})
export type PublicationInput = Readonly<z.infer<typeof InputSchema>>
export interface PublicationPorts {
  source: { verify: (input: PublicationInput) => Promise<void> }
  provider: {
    resolveTag: (tag: string) => Promise<string>
    findRelease: (tag: string) => Promise<unknown | null>
    readRelease: (id: number) => Promise<unknown>
    createRelease: (payload: { tag_name: string, target_commitish: string, name: string, body: string, draft: false, prerelease: false }) => Promise<unknown>
  }
}
type FailureCode = 'invalid-input' | 'source-mismatch' | 'provider-failed' | 'release-conflict' | 'publication-uncertain'
export class PublicationError extends Error {
  constructor(readonly code: FailureCode) {
    super(code)
    this.name = 'PublicationError'
  }
}
async function providerCall<T>(operation: () => Promise<T>): Promise<T> {
  try {
    return await operation()
  }
  catch {
    throw new PublicationError('provider-failed')
  }
}
function acceptedRelease(value: unknown, input: PublicationInput) {
  const decoded = ReleaseSchema.safeParse(value)
  const expectedUrl = `https://github.com/${input.repository}/releases/tag/${input.tag}`
  if (!decoded.success)
    throw new PublicationError('release-conflict')
  const release = decoded.data
  if (release.tag_name !== input.tag || release.name !== input.tag || release.body !== input.notes || release.draft || release.prerelease || release.html_url.toLowerCase() !== expectedUrl.toLowerCase())
    throw new PublicationError('release-conflict')
  return release
}
async function localSource(input: PublicationInput, ports: PublicationPorts) {
  try {
    await ports.source.verify(input)
  }
  catch {
    throw new PublicationError('source-mismatch')
  }
}
async function remoteSource(input: PublicationInput, ports: PublicationPorts) {
  const commit = await providerCall(() => ports.provider.resolveTag(input.tag))
  if (commit !== input.commit)
    throw new PublicationError('source-mismatch')
}
async function persistedRelease(value: unknown, input: PublicationInput, ports: PublicationPorts) {
  const found = acceptedRelease(value, input)
  const persisted = acceptedRelease(await providerCall(() => ports.provider.readRelease(found.id)), input)
  if (persisted.id !== found.id)
    throw new PublicationError('release-conflict')
  await remoteSource(input, ports)
  return persisted
}

export async function publishStableRelease(raw: PublicationInput, ports: PublicationPorts, publish: boolean) {
  const decoded = InputSchema.safeParse(raw)
  if (!decoded.success)
    throw new PublicationError('invalid-input')
  const input = decoded.data
  const receipt = { repository: input.repository, tag: input.tag, commit: input.commit, version: input.tag.replace(/^v/, ''), notesSha256: createHash('sha256').update(input.notes).digest('hex') }
  await localSource(input, ports)
  if (!publish)
    return { status: 'prepared' as const, ...receipt }
  await remoteSource(input, ports)
  const existing = await providerCall(() => ports.provider.findRelease(input.tag))
  if (existing !== null) {
    const release = await persistedRelease(existing, input, ports)
    return { status: 'replayed' as const, ...receipt, releaseId: release.id, url: release.html_url }
  }
  await localSource(input, ports)
  await remoteSource(input, ports)
  let acknowledged = false
  try {
    await ports.provider.createRelease({ tag_name: input.tag, target_commitish: input.commit, name: input.tag, body: input.notes, draft: false, prerelease: false })
    acknowledged = true
  }
  catch {
    // A failed response may hide a persisted creation. Never issue an automatic second POST.
  }
  try {
    const found = await providerCall(() => ports.provider.findRelease(input.tag))
    if (found === null)
      throw new PublicationError('publication-uncertain')
    const release = await persistedRelease(found, input, ports)
    return { status: acknowledged ? 'published' as const : 'reconciled' as const, ...receipt, releaseId: release.id, url: release.html_url }
  }
  catch (error) {
    if (!acknowledged && error instanceof PublicationError && error.code === 'release-conflict')
      throw error
    throw new PublicationError('publication-uncertain')
  }
}
