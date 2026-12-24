import type { Page } from '@playwright/test'
import { mkdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, test } from '../fixtures/test-fixtures.js'
import { buildScenario } from '../setup/index.js'
import { openTicketDetail, waitForBoardReady } from '../utils/helpers.js'
import { mainPaneSelectors as main, readerNavigationSelectors as nav, sidePaneSelectors as reference, ticketSelectors } from '../utils/selectors.js'

async function savePins(page: Page, value: { path: string, label?: string }[]) {
  const response = await page.request.patch('/api/config', { headers: { 'X-MDT-Owner-Intent': '1' }, data: { selector: 'ui.reader.pinnedDocuments', value } })
  expect(response.status()).toBe(200)
}

async function prepare(page: Page, factory: Parameters<typeof buildScenario>[0], watcher?: Parameters<typeof buildScenario>[2]) {
  const scenario = await buildScenario(factory, 'simple', watcher)
  const code = scenario.crCodes[0]
  for (const [path, body] of Object.entries({
    'architecture.md': '# Architecture\n\nRoot architecture.',
    'architecture.trace.md': '# Architecture trace\n\nTrace evidence.',
    'architecture/notes.md': '# Architecture notes\n\nPhysical folder notes.',
    'architecture/view.html': '<h1>Architecture diagram</h1>',
    'architecture-notes.md': '# Unrelated prefix',
    'architecture2.md': '# Another unrelated prefix',
    'only.md': '# One file',
    'decision.trace.md': '# No primary root',
    'decision.review.md': '# Review without root',
  })) {
    const file = join(scenario.projectDir, 'docs/CRs', code, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, body)
  }
  await page.setViewportSize({ width: 1800, height: 1000 })
  return { ...scenario, code }
}

async function open(page: Page, project: string, code: string) {
  await page.goto(`/prj/${project}`)
  await waitForBoardReady(page)
  await openTicketDetail(page, code)
}

test('reader_family_pin_menu combines canonical namespaces and directories with counts and opposite delivery', async ({ page, e2eContext }, testInfo) => {
  const { projectCode, code } = await prepare(page, e2eContext.projectFactory)
  await savePins(page, [{ path: 'architecture*', label: 'Arch' }])
  await open(page, projectCode, code)
  const tab = page.locator(nav.mainShortcuts).getByRole('button', { name: /Architecture documents/ })
  await expect(tab).toHaveAttribute('aria-haspopup', 'dialog')
  await tab.click()
  const panel = page.locator(nav.familyPanel)
  await expect(panel.locator('.reader-family-menu__count')).toHaveText('4')
  await expect(panel.locator('[data-doc-path="main"]')).toHaveCount(0)
  await expect(panel.locator(nav.familyFile)).toHaveCount(4)
  await expect(panel).not.toContainText('Unrelated prefix')
  await panel.screenshot({ path: testInfo.outputPath('r24-family-menu.png') })
  const trace = panel.locator(`${nav.familyFile}[title="${code}/architecture.trace.md"]`)
  await trace.click()
  await expect(page.locator(main.path)).toContainText('architecture.trace.md')
  await expect(tab).toHaveAttribute('aria-current', 'page')
  const url = page.url()
  await tab.click()
  await panel.locator(`${nav.familyFile}[title="${code}/architecture.trace.md"]`).click()
  await expect(page).toHaveURL(url)
  await expect(page.locator('[data-testid="subdoc-loading"]')).toHaveCount(0)
  await tab.click()
  await page.keyboard.press('Escape')
  await expect(tab).toBeFocused()
  await expect(page.locator(main.pickerTrigger).locator('.ticket-doc-picker__count')).toHaveText('10')
  await expect(page).toHaveURL(url)
  await tab.click()
  await panel.locator('li').filter({ hasText: 'Notes' }).locator(nav.familyBeside).click()
  await expect(page.locator(reference.path)).toContainText('architecture/notes.md')
  const rightTab = page.locator(nav.referenceShortcuts).getByRole('button', { name: /Architecture documents/ })
  await rightTab.click()
  await panel.locator('li').filter({ hasText: 'Trace' }).locator(nav.familyBeside).click()
  await expect(page.locator(main.path)).toContainText('architecture.trace.md')
  await expect(page.locator(reference.path)).toContainText('architecture/notes.md')
})

test('reader_family_pin_edges keeps overlap precedence, boundaries, zero/single and missing roots', async ({ page, e2eContext }) => {
  const { projectCode, code } = await prepare(page, e2eContext.projectFactory)
  await savePins(page, [{ path: 'architecture.trace.md', label: 'Trace' }, { path: 'architecture*.md', label: 'Plans' }, { path: 'only*', label: 'Only' }, { path: 'missing*' }, { path: 'decision*', label: 'Decisions' }])
  await open(page, projectCode, code)
  const rail = page.locator(nav.mainShortcuts)
  await expect(rail).not.toContainText('Missing')
  await rail.getByRole('button', { name: /Architecture documents/ }).click()
  const family = page.locator(nav.familyPanel)
  await expect(family.locator('.reader-family-menu__count')).toHaveText('2')
  const titles = await family.locator(nav.familyFile).evaluateAll(nodes => nodes.map(node => node.getAttribute('title')))
  expect(titles).toEqual([`${code}/architecture.md`, `${code}/architecture/notes.md`])
  await page.keyboard.press('Escape')
  await page.locator(main.pickerTrigger).click()
  await page.locator(main.pickerSearch).fill('Plans')
  const panel = page.locator(main.pickerPanel)
  await expect(panel.locator('.ticket-doc-picker__file')).toHaveCount(2)
  await page.keyboard.press('Escape')
  const only = rail.getByRole('button', { name: /Open Only/ })
  await expect(only).not.toHaveAttribute('aria-haspopup', 'dialog')
  await only.click()
  await expect(page.locator(main.path)).toContainText('only.md')
  await rail.getByRole('button', { name: /Decision documents/ }).click()
  await expect(family.locator('.reader-family-menu__count')).toHaveText('2')
  await family.locator(nav.familyFile).filter({ hasText: 'Review' }).click()
  await expect(page.locator(main.path)).toContainText('decision.review.md')
  await expect(rail.getByRole('button', { name: /Decision documents/ })).toHaveAttribute('aria-current', 'page')
  await page.setViewportSize({ width: 420, height: 800 })
  await expect(page.locator(main.pickerTrigger)).toBeVisible()
  await expect.poll(() => rail.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true)
})

test('reader_main_path_metadata copies Main beside its date outside the navigation toolbar', async ({ page, e2eContext }, testInfo) => {
  const { projectCode, code } = await prepare(page, e2eContext.projectFactory)
  await savePins(page, [])
  await open(page, projectCode, code)
  const source = page.locator(main.path)
  const metadata = page.locator('[data-testid="document-metadata"]').filter({ has: source })
  await expect(metadata).toBeVisible()
  await expect(page.locator(main.toolbar).locator(main.path)).toHaveCount(0)
  await expect(source).toContainText(code)
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await source.click()
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(await source.textContent())
  await expect(metadata.locator('.relative-timestamp')).toBeVisible()
  await page.locator(ticketSelectors.detailPanel).screenshot({ path: testInfo.outputPath('r23-main-path-and-date.png') })
})

test('reader_family_pin_settings applies bounded selectors and rejects unsafe wildcard writes', async ({ page, e2eContext }) => {
  const { projectCode, code } = await prepare(page, e2eContext.projectFactory)
  await savePins(page, [{ path: 'architecture.md' }])
  await open(page, projectCode, code)
  await page.locator(main.pickerTrigger).click()
  await page.locator(nav.mainConfigure).click()
  const editor = page.locator(nav.settings)
  await editor.getByLabel('Document 1 path', { exact: true }).fill('architecture*.md')
  await editor.getByLabel('Document 1 short label', { exact: true }).fill('Arch')
  await editor.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(editor).toHaveCount(0)
  const saved = await page.request.get('/api/config/selector')
  expect((await saved.json()).readerOptions.pinnedDocuments).toEqual([{ path: 'architecture*.md', label: 'Arch' }])
  await expect(page.locator(nav.mainShortcuts).getByRole('button', { name: /Architecture documents/ })).toBeVisible()
  for (const path of ['*', '**/*.md', '../architecture*', 'architecture?.md', 'a/*/b.md', 'architecture**', 'https://example.com/a*']) {
    const result = await page.request.patch('/api/config', { headers: { 'X-MDT-Owner-Intent': '1' }, data: { selector: 'ui.reader.pinnedDocuments', value: [{ path }] } })
    expect(result.status(), path).toBe(400)
  }
  const after = await page.request.get('/api/config/selector')
  expect((await after.json()).readerOptions.pinnedDocuments).toEqual([{ path: 'architecture*.md', label: 'Arch' }])
})

test('reader_family_pin_edges refreshes counts and dismisses a family whose last file disappears', async ({ page, e2eContext }) => {
  const { projectCode, projectDir, code } = await prepare(page, e2eContext.projectFactory, e2eContext.fileWatcher)
  await savePins(page, [{ path: 'decision*' }])
  await open(page, projectCode, code)
  const tab = page.locator(nav.mainShortcuts).getByRole('button', { name: /Decision documents/ })
  await tab.click()
  await expect(page.locator(nav.familyPanel).locator('.reader-family-menu__count')).toHaveText('2')
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 360, height: 760 })
  await expect(tab).toHaveCount(0)
  await page.locator(main.pickerTrigger).click()
  const panel = page.locator(main.pickerPanel)
  await panel.getByRole('button', { name: /Decision documents/ }).click()
  await expect(page.locator(main.pickerSearch)).toBeFocused()
  unlinkSync(join(projectDir, 'docs/CRs', code, 'decision.review.md'))
  await expect(panel.locator('.ticket-doc-picker__file')).toHaveCount(1, { timeout: 10000 })
  unlinkSync(join(projectDir, 'docs/CRs', code, 'decision.trace.md'))
  await expect(panel).toHaveCount(0, { timeout: 10000 })
  await expect(tab).toHaveCount(0)
  await expect(page.locator(main.pickerTrigger)).toBeFocused()
  await expect(page).toHaveURL(new RegExp(`/ticket/${code}$`))
})

test('reader_family_pin_menu works in the executable styleguide with one dialog per case', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await page.goto('/src/styleguide.html#reader-toolbar-cases')
  await page.getByRole('button', { name: 'Family pins', exact: true }).click()
  const sample = page.locator('[data-toolbar-case="same-ticket"]')
  await sample.locator('[data-case-pane="main"] .ticket-doc-picker__trigger').click()
  const navigator = page.locator(nav.navigator)
  await navigator.getByRole('region', { name: 'Pinned documents' }).getByRole('button', { name: /^Requirements documents in left pane/ }).click()
  await expect(navigator).toHaveAccessibleName(/Requirements documents.*Left pane/)
  await expect(navigator.getByRole('button', { name: 'All documents', exact: true })).toBeVisible()
  await navigator.locator('[data-doc-path="requirements.main"] .ticket-doc-picker__file').click()
  await sample.getByRole('button', { name: /^Requirements documents in left pane/ }).click()
  await expect(page.locator('[role="dialog"]')).toHaveCount(1)
  await expect(page.locator(nav.familyPanel).locator('.reader-family-menu__count')).toHaveText('2')
  await page.keyboard.press('Escape')
  await sample.getByRole('button', { name: /^Requirements documents in right pane/ }).click()
  await expect(page.locator('[role="dialog"]')).toHaveCount(1)
  await expect(page.locator(nav.familyPanel).locator('.reader-family-menu__count')).toHaveText('2')
  await expect(page.locator(nav.familyPanel)).toHaveAttribute('data-pane', 'reference')
})

test('reader_family_pin_edges returns safe focus when deletion leaves a Main-only ticket', async ({ page, e2eContext }) => {
  test.setTimeout(60000)
  const scenario = await buildScenario(e2eContext.projectFactory, 'simple', e2eContext.fileWatcher)
  const code = scenario.crCodes[0]
  const dir = join(scenario.projectDir, 'docs/CRs', code)
  mkdirSync(dir, { recursive: true })
  for (const file of ['architecture.md', 'architecture.trace.md']) writeFileSync(join(dir, file), '# Architecture')
  await savePins(page, [{ path: 'architecture*' }])
  await open(page, scenario.projectCode, code)
  await page.locator(nav.mainShortcuts).getByRole('button', { name: /Architecture documents/ }).click()
  await expect(page.locator(nav.familyPanel).locator('.reader-family-menu__count')).toHaveText('2')
  // File watching starts with the first connection and misses earlier changes,
  // so add documents until one shows up live before deleting them all.
  const files = ['architecture.md', 'architecture.trace.md']
  await expect(async () => {
    const probe = `architecture.probe${files.length}.md`
    writeFileSync(join(dir, probe), '# Architecture')
    files.push(probe)
    await expect(page.locator(nav.familyPanel).locator('.reader-family-menu__count')).not.toHaveText('2', { timeout: 2000 })
  }).toPass({ timeout: 25000 })
  for (const file of files) unlinkSync(join(dir, file))
  await expect(page.locator(nav.familyPanel)).toHaveCount(0, { timeout: 10000 })
  await expect(page.locator(main.pickerTrigger)).toHaveCount(0)
  await expect(page.getByRole('group', { name: 'Ticket document navigation', exact: true })).toBeFocused()
})
