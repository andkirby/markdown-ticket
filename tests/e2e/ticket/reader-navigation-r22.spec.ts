import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, test } from '../fixtures/test-fixtures.js'
import { buildScenario } from '../setup/index.js'
import { openTicketDetail, openTicketDocument, waitForBoardReady } from '../utils/helpers.js'
import { mainPaneSelectors as main, readerNavigationSelectors as nav, sidePaneSelectors as reference, ticketSelectors } from '../utils/selectors.js'

const pins = ['requirements.md', 'bdd.md', 'architecture.md', 'uat.md', 'tasks.md'].map(path => ({ path }))

async function prepare(page: Parameters<typeof openTicketDetail>[0], factory: Parameters<typeof buildScenario>[0]) {
  const scenario = await buildScenario(factory, 'simple')
  const code = scenario.crCodes[0]
  const entries = {
    ...Object.fromEntries(pins.map(pin => [pin.path, `# ${pin.path}\n\n[${scenario.crCodes[1]}](/prj/${scenario.projectCode}/ticket/${scenario.crCodes[1]})\n\n${'Readable content.\n\n'.repeat(60)}`])),
    'requirements.trace.md': '# Trace\n\nRequirements evidence.',
    'bdd.trace.md': '# Trace\n\nBDD evidence.',
    'architecture.trace.md': '# Trace\n\nArchitecture evidence.',
    'tasks.trace.md': '# Trace\n\nTask evidence.',
    'notes/one.md': '# Review one',
    'notes/two.md': '# Review two',
    'notes/three.md': '# Review three',
    'notes/an-extremely-long-review-document-for-narrow-reader-layouts.md': '# Long review',
    'snapshots/only.md': '# Singleton evidence',
  }
  for (const [name, content] of Object.entries(entries)) {
    const path = join(scenario.projectDir, 'docs/CRs', code, name)
    mkdirSync(dirname(path), { recursive: true })
    writeFileSync(path, content)
  }
  await page.request.patch('/api/config', { headers: { 'X-MDT-Owner-Intent': '1' }, data: { selector: 'ui.reader.pinnedDocuments', value: pins } })
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto(`/prj/${scenario.projectCode}`)
  await waitForBoardReady(page)
  await openTicketDetail(page, code)
  return { ...scenario, code, detail: page.locator(ticketSelectors.detailPanel) }
}

test('reader_recent_tabs_supplement_pins without displacing or reordering configured shortcuts', async ({ page, e2eContext }, testInfo) => {
  const { detail } = await prepare(page, e2eContext.projectFactory)
  const rail = page.locator(nav.mainShortcuts)
  const paths = () => rail.locator('[data-shortcut-path]').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-shortcut-path')))
  const fixed = ['main', 'requirements.main', 'bdd.main', 'architecture.main', 'uat', 'tasks.main']
  await expect.poll(paths).toEqual(fixed)
  for (const name of ['one', 'two', 'three']) await openTicketDocument(detail, name, { path: `notes/${name}` })
  const expected = [...fixed, 'notes/three', 'notes/two']
  await expect.poll(paths).toEqual(expected)
  for (const path of ['notes/two', 'notes/three']) {
    const tab = rail.locator(`[data-shortcut-path="${path}"]`)
    const before = (await tab.boundingBox())!
    await tab.click()
    await expect(tab).toHaveAttribute('aria-current', 'page')
    await expect.poll(paths).toEqual(expected)
    expect((await tab.boundingBox())!.x).toBeCloseTo(before.x, 0)
  }
  await rail.locator('[data-shortcut-path="main"]').click()
  await expect.poll(paths).toEqual(expected)
  await page.setViewportSize({ width: 560, height: 800 })
  await expect.poll(async () => (await paths()).filter(path => path?.startsWith('notes/'))).toEqual([])
  const prefix = await paths()
  expect(prefix).toEqual(fixed.slice(0, prefix.length))
  await page.setViewportSize({ width: 1600, height: 1000 })
  await expect.poll(paths).toEqual(expected)
  await page.locator(main.toolbar).screenshot({ path: testInfo.outputPath('r22-stable-pins-and-recents.png') })
  const saved = await page.request.get('/api/config/selector')
  expect((await saved.json()).readerOptions.pinnedDocuments).toEqual(pins)
})

test('reader_navigator_document_families open directly with separate disclosure, singleton rows and bulk controls', async ({ page, e2eContext }, testInfo) => {
  const { detail, code } = await prepare(page, e2eContext.projectFactory)
  await page.locator(main.pickerTrigger).click()
  const panel = page.locator(main.pickerPanel)
  const family = panel.locator(`${main.pickerRow}[data-doc-path="requirements.main"]`)
  await expect(family.locator('.ticket-doc-picker__count')).toHaveText('2')
  await expect(panel.locator('[data-doc-path="requirements.trace"]')).toHaveCount(0)
  await family.getByRole('button', { name: 'Expand Requirements', exact: true }).click()
  await expect(panel.locator('[data-doc-path="requirements.trace"]')).toBeVisible()
  await panel.getByRole('button', { name: 'Collapse all folders', exact: true }).click()
  await expect(panel.locator('[data-doc-path="requirements.trace"]')).toHaveCount(0)
  await expect(panel.locator('[data-doc-path="snapshots"]')).toHaveCount(0)
  await expect(panel.locator('[data-doc-path="snapshots/only"]')).toBeVisible()
  await panel.getByRole('button', { name: 'Expand all folders', exact: true }).click()
  await expect(panel.locator('[data-doc-path="requirements.trace"]')).toBeVisible()
  await panel.screenshot({ path: testInfo.outputPath('r22-direct-families-and-tree-controls.png') })
  await family.locator('.ticket-doc-picker__file').click()
  await expect(detail.locator(subdocContent)).toContainText('Readable content.')
  await expect(page).toHaveURL(new RegExp(`/requirements\\.md$`))
  await page.locator(main.pickerTrigger).click()
  await page.locator(main.pickerSearch).fill('only')
  await expect(panel.getByRole('button', { name: 'Expand all folders', exact: true })).toBeDisabled()
  await panel.locator('[data-doc-path="snapshots/only"]').locator(main.pickerBeside).click()
  await expect(page.locator(reference.path)).toContainText(`${code}/snapshots/only.md`)
  await page.locator(reference.pickerTrigger).click()
  await page.locator(reference.pickerSearch).fill('requirements.trace')
  await page.locator(`${reference.pickerRow}[data-doc-path="requirements.trace"]`).locator(reference.pickerOpposite).click()
  await expect(page.locator(main.path)).toContainText(`${code}/requirements.trace.md`)
  await expect(page.locator(reference.path)).toContainText('snapshots/only.md')
})

const subdocContent = '[data-testid="subdoc-content"]'

test('reader_reference_recents_survive_hide but reset on owner changes and viewer reopen', async ({ page, e2eContext }) => {
  const { detail, code, crCodes } = await prepare(page, e2eContext.projectFactory)
  await page.setViewportSize({ width: 2200, height: 1000 })
  await openTicketDocument(detail, 'one', { path: 'notes/one', beside: true })
  const divider = page.locator(reference.divider)
  for (let step = 0; step < 4; step++) await divider.press('ArrowLeft')
  const rail = page.locator(nav.referenceShortcuts)
  const recentPaths = () => rail.locator('[data-shortcut-path^="notes/"]').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-shortcut-path')))
  const selectReference = async (path: string) => {
    await page.locator(reference.pickerTrigger).click()
    await page.locator(reference.pickerSearch).fill(path)
    await page.locator(`${reference.pickerRow}[data-doc-path="${path}"]`).locator('.ticket-doc-picker__file').click()
  }
  await selectReference('notes/two')
  await selectReference('requirements.main')
  await expect.poll(recentPaths).toEqual(['notes/one', 'notes/two'])
  const url = page.url()
  await page.keyboard.press('Escape')
  await expect(page.locator(reference.pane)).toHaveCount(0)
  await page.locator(reference.pill).click()
  await expect.poll(recentPaths).toEqual(['notes/one', 'notes/two'])
  await expect(page).toHaveURL(url)
  await expect(page.locator(reference.path)).toContainText(`${code}/requirements.md`)

  await page.locator(reference.pane).getByRole('link', { name: crCodes[1], exact: true }).click()
  await expect(page.locator(reference.path)).toContainText(crCodes[1])
  await page.locator(reference.back).click()
  await expect(page.locator(reference.path)).toContainText(`${code}/requirements.md`)
  await expect(rail).toBeVisible()
  await expect.poll(recentPaths).toEqual([])

  await selectReference('notes/one')
  await selectReference('notes/two')
  await selectReference('requirements.main')
  await expect.poll(recentPaths).toEqual(['notes/one', 'notes/two'])
  await page.keyboard.press('Escape')
  await expect(page.locator(reference.pill)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(detail).toHaveCount(0)
  await openTicketDetail(page, code)
  await page.locator(reference.pill).click()
  await expect(page.locator(reference.path)).toContainText(`${code}/requirements.md`)
  await expect(rail).toBeVisible()
  await expect.poll(recentPaths).toEqual([])
  const saved = await page.request.get('/api/config/selector')
  expect((await saved.json()).readerOptions.pinnedDocuments).toEqual(pins)
})

test('reader_single_pane_metadata_row shares path and date, copies the full source and restores split identity', async ({ page, e2eContext }, testInfo) => {
  const { detail, code } = await prepare(page, e2eContext.projectFactory)
  await openTicketDocument(detail, 'an-extremely-long-review-document-for-narrow-reader-layouts', { path: 'notes/an-extremely-long-review-document-for-narrow-reader-layouts' })
  await expect(page.locator(main.path)).toContainText('an-extremely-long-review-document')
  await page.setViewportSize({ width: 420, height: 800 })
  await expect.poll(() => detail.locator('.document-metadata').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
  await page.setViewportSize({ width: 1600, height: 1000 })
  await openTicketDocument(detail, 'requirements', { path: 'requirements.main' })
  const source = page.locator(main.path)
  const metadata = detail.locator('.document-metadata').filter({ has: source })
  await expect(metadata).toBeVisible()
  await expect(page.locator(main.toolbar).locator(main.path)).toHaveCount(0)
  await expect(source).toHaveText(`docs/CRs/${code}/requirements.md`)
  const date = metadata.locator('.relative-timestamp')
  const dateBox = await date.boundingBox()
  const pathBox = await source.boundingBox()
  expect(Math.abs((dateBox!.y + dateBox!.height / 2) - (pathBox!.y + pathBox!.height / 2))).toBeLessThan(3)
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const copy = source.locator('..')
  const appearance = () => copy.evaluate((node) => {
    const { backgroundColor, color } = getComputedStyle(node)
    return { backgroundColor, color }
  })
  const idle = await appearance()
  await expect(copy.locator('[title]')).toHaveCount(0)
  expect(await copy.getAttribute('title')).toBeNull()
  expect((await copy.boundingBox())!.width).toBeLessThan((await metadata.boundingBox())!.width)
  await copy.hover()
  await expect.poll(appearance).toEqual(idle)
  await source.click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`docs/CRs/${code}/requirements.md`)
  await expect(source.locator('..')).toHaveAttribute('data-copied', '')
  await detail.screenshot({ path: testInfo.outputPath('r22-single-pane-path-date.png') })
  await openTicketDocument(detail, 'uat', { beside: true })
  await expect(page.locator(main.toolbar).locator(main.path)).toHaveText(`docs/CRs/${code}/requirements.md`)
  await expect(page.locator(reference.header).locator(reference.path)).toContainText(`${code}/uat.md`)
  await page.locator(reference.close).click()
  await expect(metadata).toBeVisible()
})
