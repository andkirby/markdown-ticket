import { expect, test } from '../fixtures/test-fixtures.js'
import { buildScenario } from '../setup/index.js'
import { waitForBoardReady } from '../utils/helpers.js'
import { projectSelectors, settingsWorkspaceSelectors, sharingSelectors } from '../utils/selectors.js'

test('owner can inspect distinct frontend and backend build snapshots', async ({ page, e2eContext }) => {
  const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
  await page.goto(`/prj/${scenario.projectCode}`)
  await waitForBoardReady(page)
  await page.locator(projectSelectors.hamburgerMenu).click()
  await page.locator(sharingSelectors.settingsButton).click()
  await page.locator(settingsWorkspaceSelectors.category('system')).click()
  const diagnostics = page.getByRole('group', { name: 'Build identity', exact: true })
  await expect(diagnostics).toBeVisible()
  await expect(diagnostics.getByLabel('Frontend build', { exact: true })).toContainText('frontend')
  await expect(diagnostics.getByLabel('Frontend build', { exact: true })).toContainText('buildId')
  await expect(diagnostics.getByLabel('Backend build', { exact: true })).toContainText('backend')
})

test('read-only browser never mounts or fetches owner build diagnostics', async ({ page, e2eContext }) => {
  const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
  await page.route('**/api/auth/session', route => route.fulfill({ json: { authEnabled: true, authenticated: false, readAuthenticated: true, localExempt: false } }))
  let buildRequests = 0
  page.on('request', req => { if (new URL(req.url()).pathname === '/api/system/build') buildRequests++ })
  await page.goto(`/prj/${scenario.projectCode}`)
  await waitForBoardReady(page)
  await page.locator(projectSelectors.hamburgerMenu).click()
  await expect(page.locator(sharingSelectors.settingsButton)).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Build identity', exact: true })).toHaveCount(0)
  expect(buildRequests).toBe(0)
})
