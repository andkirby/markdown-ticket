import { afterEach, describe, expect, it, mock, spyOn } from 'bun:test'
import * as transport from '../auth/authFetch'
import { applyConfig } from './configApiClient'

afterEach(() => mock.restore())

describe('Configuration mutation project context', () => {
  it('binds an explicit project reference through the existing validated query without changing the body', async () => {
    const fetch = spyOn(transport, 'authFetch').mockResolvedValue(Response.json({ selector: 'project.document.maxDepth', effective: 7, filePath: 'config.toml' }))
    const result = await applyConfig('project.document.maxDepth', 7, 'project with spaces')
    expect(fetch.mock.calls[0][0]).toBe('/api/config?projectId=project%20with%20spaces')
    expect(fetch.mock.calls[0][1]?.ownerIntent).toBe(true)
    expect(JSON.parse(String(fetch.mock.calls[0][1]?.body))).toEqual({ selector: 'project.document.maxDepth', value: 7 })
    expect(result).toEqual({ ok: true, selector: 'project.document.maxDepth', effective: 7, filePath: 'config.toml' })
  })

  it('retains the existing unqualified request for global and user callers', async () => {
    const fetch = spyOn(transport, 'authFetch').mockResolvedValue(Response.json({ selector: 'links.enableAutoLinking', effective: false, filePath: 'config.toml' }))
    await applyConfig('links.enableAutoLinking', false)
    expect(fetch.mock.calls[0][0]).toBe('/api/config')
  })
})
