import type {
  ReadTokenInviteResponse,
  ReadTokenInviteSessionResponse,
  ReadTokenListResponse,
} from '@mdt/domain-contracts'
import type { Request, Response } from 'express'
import type { IncomingHttpHeaders } from 'node:http'
import type { RuntimeConfig } from '../../config/runtimeConfig.js'
import type { TokenResolution } from '../../security/readTokenStore.js'
import { InviteInputSchema, ReadTokenCreateInputSchema } from '@mdt/domain-contracts'
import { Router } from 'express'
import { getRuntimeConfig } from '../../config/runtimeConfig.js'
import { parseRequest } from '../../http/parseRequest.js'
import { trackRequest } from '../../http/requestWork.js'
import { InviteCodeParamsSchema, TokenIdParamsSchema } from '../../http/sessionSchemas.js'
import { getRequestAccess } from '../../security/apiAuth.js'
import { shouldUseSecureSessionCookie } from '../../security/apiSession.js'
import { resolvePublicLinkOriginOptions } from '../../security/publicLinkOrigins.js'
import { publicTokenExchangeRateLimit } from '../../security/publicRateLimit.js'
import { appendMergedReadSessionCookie } from '../../security/readSession.js'
import { createReadTokenStore, ReadTokenRejectedError } from '../../security/readTokenStore.js'

const ephemeralInvites = new Map<string, TokenResolution>()

export function createPublicReadTokensRouter(): Router {
  const router = Router()

  router.post('/invites/:code/session', trackRequest(publicTokenExchangeRateLimit), trackRequest(async (req: Request, res: Response) => {
    const params = parseRequest(InviteCodeParamsSchema, req.params, res, 'params')
    if (!params.success)
      return
    const { code } = params.data
    const runtimeConfig = getRuntimeConfig(req.app)
    const secret = runtimeConfig.readSessions.secret
    if (!code || !secret) {
      res.status(401).json({ error: 'Invite was not accepted' })
      return
    }

    try {
      const token = await consumeInviteFromCandidateStores(req.app, code)
      appendMergedReadSessionCookie({
        req,
        res,
        secret,
        projectRefs: token.projectRefs,
        tokenIds: [token.tokenId],
        expiresAt: token.expiresAt ? new Date(token.expiresAt) : undefined,
        secure: shouldUseSecureSessionCookie(req.secure, req.headers, runtimeConfig.nodeEnv),
      })

      const response: ReadTokenInviteSessionResponse = {
        authenticated: true,
        projectRefs: token.projectRefs,
      }
      res.json(response)
    }
    catch {
      res.status(401).json({ error: 'Invite was not accepted' })
    }
  }))

  return router
}

export function createReadTokensRouter(): Router {
  const router = Router()

  router.get('/', trackRequest(async (req: Request, res: Response) => {
    if (!getRequestAccess(req).canWrite) {
      res.status(403).json({ error: 'Forbidden' })
      return
    }

    const response: ReadTokenListResponse = {
      tokens: await getReadTokenStore(getRuntimeConfig(req.app).configDir).listTokens(),
      linkOrigins: getPublicLinkOriginOptions(req.headers, getRuntimeConfig(req.app)),
    }
    res.json(response)
  }))

  router.post('/', trackRequest(async (req: Request, res: Response) => {
    if (!getRequestAccess(req).canWrite) {
      res.status(403).json({ error: 'Forbidden' })
      return
    }

    try {
      const body = parseRequest(ReadTokenCreateInputSchema, req.body, res, 'body')
      if (!body.success)
        return
      const token = await getReadTokenStore(getRuntimeConfig(req.app).configDir).createToken(body.data)

      res.status(201).json(token)
    }
    catch (error) {
      sendRejected(error, res)
    }
  }))

  router.post('/:tokenId/invites', trackRequest(async (req: Request, res: Response) => {
    if (!getRequestAccess(req).canWrite) {
      res.status(403).json({ error: 'Forbidden' })
      return
    }

    const params = parseRequest(TokenIdParamsSchema, req.params, res, 'params')
    if (!params.success)
      return

    try {
      const body = parseRequest(InviteInputSchema, req.body, res, 'body')
      if (!body.success)
        return
      const origin = resolveInviteOrigin(body.data.origin, getRuntimeConfig(req.app), getRequestOrigin(req.headers))
      if (!origin) {
        res.status(400).json({ error: 'No allowed public origin is available for invite links' })
        return
      }

      const runtimeConfig = getRuntimeConfig(req.app)
      const invite = await getReadTokenStore(runtimeConfig.configDir).createInvite(params.data.tokenId)
      if (allowsEphemeralInviteFallback(runtimeConfig)) {
        ephemeralInvites.set(invite.code, await getReadTokenStore(runtimeConfig.configDir).resolveTokenById(params.data.tokenId))
      }
      const response: ReadTokenInviteResponse = {
        expiresAt: invite.expiresAt,
        inviteUrl: `${origin}/invite/${encodeURIComponent(invite.code)}`,
      }
      res.status(201).json(response)
    }
    catch (error) {
      sendRejected(error, res)
    }
  }))

  router.post('/:tokenId/revoke', trackRequest(async (req: Request, res: Response) => {
    if (!getRequestAccess(req).canWrite) {
      res.status(403).json({ error: 'Forbidden' })
      return
    }

    const params = parseRequest(TokenIdParamsSchema, req.params, res, 'params')
    if (!params.success)
      return

    try {
      const revokedToken = await getReadTokenStore(getRuntimeConfig(req.app).configDir).revokeToken(params.data.tokenId)
      for (const [code, invite] of ephemeralInvites) {
        if (invite.tokenId === params.data.tokenId) {
          ephemeralInvites.delete(code)
        }
      }
      res.json(revokedToken)
    }
    catch (error) {
      sendRejected(error, res)
    }
  }))

  return router
}

function resolveInviteOrigin(requestedOrigin: string | null | undefined, runtimeConfig: RuntimeConfig, currentOrigin?: string): string | null {
  const options = resolvePublicLinkOriginOptions({
    allowedOrigins: runtimeConfig.origins.allowedOrigins,
    currentOrigin,
    publicOrigin: runtimeConfig.origins.publicOrigin,
    selectedOrigin: requestedOrigin ?? undefined,
  })
  if (requestedOrigin && options.selectedOrigin !== requestedOrigin.replace(/\/+$/u, '')) {
    return null
  }
  return options.selectedOrigin ?? null
}

function getPublicLinkOriginOptions(headers: IncomingHttpHeaders, runtimeConfig: RuntimeConfig, selectedOrigin?: string) {
  return resolvePublicLinkOriginOptions({
    allowedOrigins: runtimeConfig.origins.allowedOrigins,
    currentOrigin: getRequestOrigin(headers),
    publicOrigin: runtimeConfig.origins.publicOrigin,
    selectedOrigin,
  })
}

function getRequestOrigin(headers: Request['headers']): string | undefined {
  if (headers.origin) {
    return headers.origin
  }

  const referer = headers.referer
  if (!referer) {
    return undefined
  }

  try {
    return new URL(referer).origin
  }
  catch {
    return undefined
  }
}

function getReadTokenStore(configDir: string) {
  return createReadTokenStore({ configDir })
}

async function consumeInviteFromCandidateStores(app: Parameters<typeof getRuntimeConfig>[0], code: string) {
  let lastError: unknown
  const runtimeConfig = getRuntimeConfig(app)
  for (const configDir of getCandidateConfigDirs(runtimeConfig)) {
    try {
      const token = await createReadTokenStore({ configDir }).consumeInvite(code)
      ephemeralInvites.delete(code)
      return token
    }
    catch (error) {
      lastError = error
    }
  }

  const ephemeralInvite = allowsEphemeralInviteFallback(runtimeConfig) ? ephemeralInvites.get(code) : undefined
  if (ephemeralInvite) {
    ephemeralInvites.delete(code)
    return ephemeralInvite
  }

  throw lastError
}

function getCandidateConfigDirs(runtimeConfig: RuntimeConfig): string[] {
  return Array.from(new Set([
    runtimeConfig.configDir,
  ]))
}

function allowsEphemeralInviteFallback(runtimeConfig: RuntimeConfig): boolean {
  return runtimeConfig.readSessions.allowLocalFallback
}

function sendRejected(error: unknown, res: Response): void {
  const status = error instanceof ReadTokenRejectedError ? 400 : 500
  res.status(status).json({ error: 'Read access token request was not accepted' })
}
