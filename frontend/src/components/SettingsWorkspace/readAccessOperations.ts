import type {
  ListedReadToken,
  ReadTokenCreationResponse,
  ReadTokenInviteResponse,
  ReadTokenListResponse,
} from '@mdt/domain-contracts'
import { authFetch } from '../../auth/authFetch'

export async function fetchReadAccess(): Promise<ReadTokenListResponse> {
  const response = await authFetch('/api/read-tokens')
  if (!response.ok)
    throw new Error(`Read access could not be loaded (${response.status}).`)
  return response.json()
}
export async function createReadAccess(
  name: string,
  expiryDays: string,
  projectRefs: string[],
): Promise<ReadTokenCreationResponse> {
  const days = Number(expiryDays)
  const expiresAt
    = Number.isFinite(days) && days > 0
      ? new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString()
      : null
  const response = await authFetch('/api/read-tokens', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    ownerIntent: true,
    body: JSON.stringify({ name, projectRefs, expiresAt }),
  })
  if (!response.ok)
    throw new Error('Read access was not created')
  return response.json()
}
export async function generateReadInvite(
  id: string,
  origin: string,
): Promise<ReadTokenInviteResponse> {
  const response = await authFetch(
    `/api/read-tokens/${encodeURIComponent(id)}/invites`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      ownerIntent: true,
      body: JSON.stringify({ origin }),
    },
  )
  if (!response.ok)
    throw new Error('Invite was not generated.')
  return response.json()
}
export async function revokeReadAccess(id: string): Promise<ListedReadToken> {
  const response = await authFetch(
    `/api/read-tokens/${encodeURIComponent(id)}/revoke`,
    { method: 'POST', ownerIntent: true },
  )
  if (!response.ok)
    throw new Error('Revoke failed')
  return response.json()
}
