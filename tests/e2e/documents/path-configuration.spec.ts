import { expect, test } from '../fixtures/test-fixtures.js'
import { buildScenario } from '../setup/index.js'
import { pathSelectorSelectors } from '../utils/selectors.js'

test('document field saves use the captured project and preserve another project configuration', async ({ page, e2eContext }) => {
  const first = await buildScenario(e2eContext.projectFactory, 'simple')
  const second = await buildScenario(e2eContext.projectFactory, 'simple')
  const otherBefore = await (await page.request.get(`/api/projects/${second.projectCode}/config`)).json()
  await page.goto(`/prj/${first.projectCode}/documents`)
  await page.locator(pathSelectorSelectors.configureButton).click()
  await page.locator(pathSelectorSelectors.maxDepthInput).fill('7')
  await page.locator(pathSelectorSelectors.excludeFoldersInput).fill('dist, build')
  await page.locator(pathSelectorSelectors.saveButton).click()
  await expect(page.locator(pathSelectorSelectors.pathSelector)).not.toBeVisible()

  const saved = await (await page.request.get(`/api/projects/${first.projectCode}/config`)).json()
  expect(saved.config.project.document.maxDepth).toBe(7)
  expect(saved.config.project.document.excludeFolders).toEqual(['dist', 'build'])
  const otherAfter = await (await page.request.get(`/api/projects/${second.projectCode}/config`)).json()
  expect(otherAfter.config).toEqual(otherBefore.config)

  await page.locator(pathSelectorSelectors.configureButton).click()
  await expect(page.locator(pathSelectorSelectors.maxDepthInput)).toHaveValue('7')
  await expect(page.locator(pathSelectorSelectors.excludeFoldersInput)).toHaveValue('dist, build')
})
