import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, test } from '../fixtures/test-fixtures.js'
import { buildScenario } from '../setup/index.js'
import { waitForBoardReady } from '../utils/helpers.js'
import { boardSelectors } from '../utils/selectors.js'

/** Storage-unavailable release discovery must never prevent ordinary offline board use. */
test('MDT-271 board remains usable with disabled and unavailable discovery', async ({ page, request, e2eContext }) => {
  const token = 'mdt-271-isolated-browser-owner'
  const headers = { Authorization: `Bearer ${token}` }
  const updates = join(e2eContext.testEnv.getConfigDirectory(), 'updates')
  await e2eContext.setRuntimeConfigOverride({ API_SECURITY_AUTH: 'true', API_AUTH_TOKEN: token, API_LOCAL_HOST_BYPASS: 'false' })
  await page.setExtraHTTPHeaders(headers)
  try {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const disabled = await request.get(`${e2eContext.backendUrl}/api/system/releases`, { headers })
    expect(disabled.status()).toBe(200)
    expect((await disabled.json()).state).toBe('disabled')
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await expect(page.locator(boardSelectors.ticketCard)).toHaveCount(3)

    // A corrupt budget fails closed before any GitHub request. Only the wrapper's temp CONFIG_DIR is touched.
    await mkdir(updates, { recursive: true, mode: 0o700 })
    await writeFile(join(updates, 'control.json'), '{}', { mode: 0o600 })
    const enabled = await request.put(`${e2eContext.backendUrl}/api/system/releases/settings`, { headers, data: { enabled: true } })
    expect(enabled.status()).toBe(200)
    const failed = await request.post(`${e2eContext.backendUrl}/api/system/releases/check`, { headers, data: {} })
    expect(failed.status()).toBe(200)
    expect(await failed.json()).toMatchObject({ state: 'unavailable', error: 'storage' })
    await page.reload()
    await waitForBoardReady(page)
    await expect(page.locator(boardSelectors.ticketCard)).toHaveCount(3)
    await page.locator(boardSelectors.ticketCard).first().click()
    await expect(page).toHaveURL(new RegExp(scenario.projectCode + '-\\d+'))
  }
  finally {
    await request.put(`${e2eContext.backendUrl}/api/system/releases/settings`, { headers, data: { enabled: false } })
    await rm(updates, { recursive: true, force: true })
    await e2eContext.clearRuntimeConfigOverride()
  }
})
