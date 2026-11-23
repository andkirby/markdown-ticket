import type { Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { expect, test } from '../fixtures/test-fixtures.js'
import { buildScenario } from '../setup/index.js'
import { openTicketDetail, openTicketDocument, waitForBoardReady } from '../utils/helpers.js'
import { mainPaneSelectors, readerNavigationSelectors as nav, sharingSelectors, sidePaneSelectors, subdocSelectors, ticketSelectors } from '../utils/selectors.js'

const defaults = [{ path: 'requirements.md' }, { path: 'tasks.md' }, { path: 'uat.md' }]
const filler = Array.from({ length: 40 }, (_, index) => `Paragraph ${index + 1}. Reading position must survive navigation and Settings.`).join('\n\n')

function files(projectDir: string, code: string, entries: Record<string, string>) {
  for (const [name, body] of Object.entries(entries)) {
    const file = join(projectDir, 'docs/CRs', code, name)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, body)
  }
}

async function setupReader(page: Page, factory: Parameters<typeof buildScenario>[0], otherFiles?: Record<string, string>) {
  const scenario = await buildScenario(factory, 'simple')
  const code = scenario.crCodes[0]
  files(scenario.projectDir, code, {
    'requirements.md': `# Requirements\n\nSibling: [${scenario.crCodes[1]}](../${scenario.crCodes[1]}.md)\n\n${filler}`,
    'tasks.md': `# Tasks\n\n${filler}`,
    'uat.md': `# UAT\n\n${filler}`,
    ...Object.fromEntries(Array.from({ length: 15 }, (_, index) => [`notes/review-${String(index).padStart(2, '0')}.md`, `# Review ${index}\n\n${filler}`])),
  })
  if (otherFiles) files(scenario.projectDir, scenario.crCodes[1], otherFiles)
  await page.goto(`/prj/${scenario.projectCode}`)
  await waitForBoardReady(page)
  await openTicketDetail(page, code)
  return { ...scenario, code, detail: page.locator(ticketSelectors.detailPanel) }
}

test.beforeEach(async ({ page }) => {
  const response = await page.request.patch('/api/config', { headers: { 'X-MDT-Owner-Intent': '1' }, data: { selector: 'ui.reader.pinnedDocuments', value: defaults } })
  expect(response.status()).toBe(200)
})

test('reader_current_shortcut_is_idempotent in both panes and the navigator', async ({ page, e2eContext }) => {
  const scenario = await setupReader(page, e2eContext.projectFactory)
  await openTicketDocument(scenario.detail, 'requirements')
  await openTicketDocument(scenario.detail, 'tasks', { beside: true })
  const main = scenario.detail.locator('.ticket-viewer-content')
  const left = main.locator(subdocSelectors.content)
  const right = page.locator(sidePaneSelectors.scroll)
  await expect(main.getByTestId('subdoc-loading')).toHaveCount(0)
  await expect(right).toContainText('Paragraph 30')
  await expect.poll(() => left.evaluate(node => { node.scrollTop = 160; return node.scrollTop })).toBe(160)
  await expect.poll(() => right.evaluate(node => { node.scrollTop = 120; return node.scrollTop })).toBe(120)
  const url = page.url()
  const source = await page.locator(sidePaneSelectors.path).textContent()
  let reads = 0
  page.on('request', request => { if (request.url().includes(`/crs/${scenario.code}/subdocuments/`)) reads++ })
  for (let index = 0; index < 3; index++) {
    await page.locator(nav.mainShortcuts).locator('[aria-current="page"]').click()
    await expect(main.getByTestId('subdoc-loading')).toHaveCount(0)
    await page.locator(nav.referenceShortcuts).locator('[aria-current="page"]').click()
  }
  await page.locator(mainPaneSelectors.pickerTrigger).click()
  await page.locator(`${mainPaneSelectors.pickerRow}[data-selected="true"]`).locator('button').first().click()
  await expect(main.getByTestId('subdoc-loading')).toHaveCount(0)
  await expect(main.locator('.ticket-content--pending')).toHaveCount(0)
  await expect(page).toHaveURL(url)
  await expect(page.locator(sidePaneSelectors.path)).toHaveText(source ?? '')
  await expect.poll(() => left.evaluate(node => node.scrollTop)).toBe(160)
  await expect.poll(() => right.evaluate(node => node.scrollTop)).toBe(120)
  expect(reads).toBe(0)
})

test('reader_pinned_documents_drag_reorder previews while held and cancels without changing the draft', async ({ page, e2eContext }, testInfo) => {
  const scenario = await setupReader(page, e2eContext.projectFactory)
  await openTicketDocument(scenario.detail, 'requirements')
  await expect(scenario.detail.locator('.ticket-viewer-content')).toContainText('Paragraph 40.')
  await expect(scenario.detail.getByTestId('subdoc-loading')).toHaveCount(0)
  await page.locator(mainPaneSelectors.pickerTrigger).click()
  await page.locator(nav.mainConfigure).click()
  const editor = page.locator(nav.settings)
  const hold = async () => {
    // Raw mouse coordinates do not auto-scroll like Locator.dragTo does.
    await editor.locator(nav.settingRow).last().scrollIntoViewIfNeeded()
    const handle = await editor.getByRole('button', { name: 'Drag document 1 to reorder' }).boundingBox()
    const target = await editor.locator(nav.settingRow).nth(2).boundingBox()
    await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height / 2)
    await page.mouse.down()
    await page.mouse.move(handle!.x + handle!.width / 2, handle!.y + handle!.height, { steps: 4 })
    await page.mouse.move(target!.x + 20, target!.y + target!.height - 4, { steps: 10 })
    await page.mouse.move(target!.x + 20, target!.y + target!.height - 4)
  }
  await hold()
  await expect(editor.getByLabel('Document 3 path', { exact: true })).toHaveValue('requirements.md')
  await expect(editor.getByPlaceholder('Document path')).toHaveCount(3)
  await expect(editor.locator('[data-dragging="true"]')).toHaveCSS('opacity', '0.35')
  await expect(editor.getByRole('button', { name: 'Apply' })).toBeDisabled()
  await page.screenshot({ path: testInfo.outputPath('pin-drag-held.png') })
  await page.mouse.up()
  await expect(editor.getByRole('button', { name: 'Apply' })).toBeEnabled()
  await expect(editor.getByLabel('Document 3 path', { exact: true })).toHaveValue('requirements.md')
  await editor.getByRole('button', { name: 'Cancel' }).click()
  await expect(editor).toHaveCount(0)
  await page.locator(mainPaneSelectors.pickerTrigger).click()
  await page.locator(nav.mainConfigure).click()
  await expect(editor.getByLabel('Document 1 path', { exact: true })).toHaveValue('requirements.md')
  await hold()
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await expect(editor).toBeVisible()
  await expect(editor.getByLabel('Document 1 path', { exact: true })).toHaveValue('requirements.md')
  await expect(editor.getByRole('button', { name: 'Apply' })).toBeDisabled()
  const saved = await page.request.get('/api/config/selector')
  expect((await saved.json()).readerOptions.pinnedDocuments).toEqual(defaults)
})

test('reader_pinned_documents_settings and reader_pinned_settings_returns_to_reader', async ({ page, e2eContext }) => {
  const scenario = await setupReader(page, e2eContext.projectFactory)
  await openTicketDocument(scenario.detail, 'requirements')
  await openTicketDocument(scenario.detail, 'tasks', { beside: true })
  const left = scenario.detail.locator(`.ticket-viewer-content > ${subdocSelectors.content}`)
  await expect(left).toContainText('Paragraph 40.')
  await expect(page.locator(sidePaneSelectors.scroll)).toContainText('Paragraph 40.')
  await expect.poll(() => left.evaluate(element => { element.scrollTop = 180; return element.scrollTop })).toBe(180)
  const url = page.url()
  const rightPath = await page.locator(sidePaneSelectors.path).textContent()
  await page.locator(mainPaneSelectors.pickerTrigger).click()
  await page.locator(nav.mainConfigure).click()
  await expect(page.locator(sharingSelectors.settingsModal)).toBeVisible()
  await expect(page.locator(mainPaneSelectors.pickerPanel)).toHaveCount(0)
  const editor = page.locator(nav.settings)
  await expect(editor.getByLabel('Document 1 path', { exact: true })).toHaveValue('requirements.md')
  await editor.getByRole('button', { name: 'Drag document 1 to reorder' }).dragTo(editor.locator(nav.settingRow).nth(1))
  await expect(editor.getByLabel('Document 1 path', { exact: true })).toHaveValue('tasks.md')
  await editor.getByLabel('Document 1 short label', { exact: true }).fill('Work')
  await editor.getByLabel('Document 2 short label', { exact: true }).fill('Reqs')
  await editor.getByRole('button', { name: 'Apply' }).click()
  await expect(editor).toHaveCount(0)
  await expect(page.locator(sharingSelectors.settingsModal)).toHaveCount(0)
  await expect(page.locator(mainPaneSelectors.pickerTrigger)).toBeFocused()
  await expect(page).toHaveURL(url)
  await expect(page.locator(sidePaneSelectors.path)).toHaveText(rightPath ?? '')
  await expect.poll(() => left.evaluate(element => element.scrollTop)).toBe(180)
  await expect(page.locator(nav.mainShortcuts)).toContainText('Reqs')
  const saved = await page.request.get('/api/config/selector')
  expect((await saved.json()).readerOptions.pinnedDocuments).toEqual([{ path: 'tasks.md', label: 'Work' }, { path: 'requirements.md', label: 'Reqs' }, { path: 'uat.md' }])
  await page.reload()
  await expect(page.locator(nav.mainShortcuts)).toContainText('Reqs')
})

test('reader_pinned_documents_save_failure keeps draft and live pins until retry succeeds', async ({ page, e2eContext }) => {
  await setupReader(page, e2eContext.projectFactory)
  await page.locator(mainPaneSelectors.pickerTrigger).click()
  await page.locator(nav.mainConfigure).click()
  const editor = page.locator(nav.settings)
  await editor.getByLabel('Document 1 short label', { exact: true }).fill('My requirements')
  let failures = 1
  await page.route('**/api/config', async (route) => {
    if (route.request().method() === 'PATCH' && failures-- > 0) await route.fulfill({ status: 500, json: { message: 'Temporary write failure' } })
    else await route.continue()
  })
  await editor.getByRole('button', { name: 'Apply' }).click()
  await expect(editor.getByRole('alert')).toBeVisible()
  await expect(editor.getByLabel('Document 1 short label', { exact: true })).toHaveValue('My requirements')
  const before = await page.request.get('/api/config/selector')
  expect((await before.json()).readerOptions.pinnedDocuments).toEqual(defaults)
  await editor.getByRole('button', { name: 'Apply' }).click()
  await expect(editor).toHaveCount(0)
  await expect(page.locator(sharingSelectors.settingsModal)).toHaveCount(0)
  await expect(page.locator(ticketSelectors.detailPanel)).toBeVisible()
})

test('reader_navigator_preserves_pane_scope with another ticket and bilateral comparison', async ({ page, e2eContext }, testInfo) => {
  const scenario = await setupReader(page, e2eContext.projectFactory, { 'tasks.md': '# Other tasks\n\nOther owner.', 'notes/review.md': '# Other review\n\nAnother source.' })
  const other = scenario.crCodes[1]
  await openTicketDocument(scenario.detail, 'requirements')
  const link = scenario.detail.locator(`a.smart-link[data-link-type="ticket"]`).filter({ hasText: other }).first()
  await link.hover()
  await scenario.detail.locator(mainPaneSelectors.ticketReferenceBeside).first().click()
  await expect(page.locator(sidePaneSelectors.path)).toContainText(other)
  const original = page.url()
  await page.locator(sidePaneSelectors.pickerTrigger).click()
  await expect(page.locator(nav.navigator)).toHaveAccessibleName(new RegExp(`${other}.*Right pane`))
  await page.locator(nav.navigator).screenshot({ path: testInfo.outputPath('r20-document-navigator.png') })
  await page.locator(sidePaneSelectors.pickerSearch).fill('tasks')
  const task = page.locator(`${sidePaneSelectors.pickerRow}[data-doc-path="tasks"]`)
  await task.locator('button.ticket-doc-picker__file').click()
  await expect(page.locator(sidePaneSelectors.path)).toContainText(`${other}/tasks.md`)
  await expect(page).toHaveURL(original)
  await page.locator(sidePaneSelectors.pickerTrigger).click()
  await page.locator(sidePaneSelectors.pickerSearch).fill('review')
  await page.locator(`${sidePaneSelectors.pickerRow}[data-doc-path="notes/review"]`).locator(sidePaneSelectors.pickerOpposite).click()
  await expect(page.locator(mainPaneSelectors.path)).toContainText(`${other}/notes/review.md`)
  await expect(page.locator(sidePaneSelectors.path)).toContainText(`${other}/tasks.md`)
  await expect(page.locator(mainPaneSelectors.back)).toBeEnabled()
})

test('reader_single_document_has_no_switcher and keeps explicit comparison', async ({ page, e2eContext }) => {
  const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
  await page.goto(`/prj/${scenario.projectCode}`)
  await waitForBoardReady(page)
  await openTicketDetail(page, scenario.crCodes[0])
  await expect(page.locator(mainPaneSelectors.pickerTrigger)).toHaveCount(0)
  await expect(page.locator(nav.mainShortcuts)).toHaveCount(0)
  await page.locator(nav.mainCurrentBeside).click()
  await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()
  await expect(page.locator(sidePaneSelectors.pickerTrigger)).toHaveCount(0)
  await expect(page.locator(nav.referenceCurrentBeside)).toBeVisible()
})

test('toolbar_styleguide_cases expose hybrid navigation and a static Main-only case', async ({ page }) => {
  await page.goto('/src/styleguide.html#reader-toolbar-cases')
  const matrix = page.locator('[data-reader-toolbar-cases]')
  await expect(matrix.locator('[data-toolbar-case]')).toHaveCount(7)
  const only = matrix.locator('[data-toolbar-case="main-only"]')
  await expect(only.locator('.ticket-doc-picker__trigger')).toHaveCount(0)
  await expect(only.getByRole('button', { name: /Open ABC-001 Main in right pane/ })).toBeVisible()
  const same = matrix.locator('[data-toolbar-case="same-ticket"]')
  const readerTab = matrix.locator('[data-toolbar-case="single"] [data-shortcut-path][aria-current="page"]')
  const filenameTab = page.locator('[data-filename-tab-demo]').getByRole('tab', { name: 'mockups', exact: true })
  await expect(readerTab).toBeVisible()
  await expect(filenameTab).toBeVisible()
  const tabAppearance = (tab: typeof readerTab) => tab.evaluate((node) => {
    const { paddingInline, blockSize, borderBlockEnd, borderRadius, fontSize, fontWeight, backgroundColor, color } = getComputedStyle(node)
    return { paddingInline, blockSize, borderBlockEnd, borderRadius, fontSize, fontWeight, backgroundColor, color, gap: getComputedStyle(node.parentElement!).columnGap }
  })
  expect(await tabAppearance(readerTab)).toEqual(await tabAppearance(filenameTab))
  const { tabBottom, toolbarDivider } = await readerTab.evaluate(node => ({
    tabBottom: node.getBoundingClientRect().bottom,
    toolbarDivider: node.closest('.reader-pane-toolbar')!.getBoundingClientRect().bottom - 1,
  }))
  expect(tabBottom).toBeCloseTo(toolbarDivider, 0)
  await same.locator('[data-case-pane="main"] .ticket-doc-picker__trigger').click()
  await expect(page.locator(nav.navigator)).toHaveAccessibleName(/ABC-003.*Left pane/)
  await expect(page.locator(nav.navigator).getByRole('tree')).toContainText('Requirements')
  const folder = page.locator(nav.navigator).getByRole('button', { name: 'Expand Requirements', exact: true })
  await expect(folder.locator('svg')).toHaveCSS('width', '16px')
  await expect(folder.locator('svg')).toHaveCSS('height', '16px')
  await page.keyboard.press('Escape')
  await expect(same.locator('[data-case-pane="main"] .ticket-doc-picker__trigger')).toBeFocused()
})

test('reader_shortcuts_keep_order_on_overflow and navigator adapts to actual available space', async ({ page, e2eContext }) => {
  await page.setViewportSize({ width: 1500, height: 900 })
  const scenario = await setupReader(page, e2eContext.projectFactory)
  const rail = page.locator(nav.mainShortcuts)
  const paths = () => rail.locator('[data-shortcut-path]').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-shortcut-path')))
  await expect.poll(paths).toEqual(['main', 'requirements', 'tasks', 'uat'])
  const mainTrigger = page.locator(mainPaneSelectors.pickerTrigger)
  const dialog = page.locator(nav.navigator)
  const pins = dialog.getByRole('region', { name: 'Pinned documents', exact: true })
  const openingAnchor = (await mainTrigger.boundingBox())!
  await mainTrigger.click()
  await expect(dialog).toBeVisible()
  const anchored = (await dialog.boundingBox())!
  expect(anchored.y - openingAnchor.y - openingAnchor.height).toBeCloseTo(4, 0)
  expect(anchored.x + anchored.width).toBeGreaterThanOrEqual(openingAnchor.x + openingAnchor.width - 1)
  await expect(dialog.getByRole('heading')).toHaveCount(0)
  await expect(pins).toHaveCount(0)
  await page.keyboard.press('Escape')
  await expect(mainTrigger).toBeFocused()
  await openTicketDocument(scenario.detail, 'review-14', { path: 'notes/review-14' })
  await page.setViewportSize({ width: 740, height: 720 })
  await openTicketDocument(scenario.detail, 'tasks', { beside: true })
  await expect(rail.locator('[aria-current]')).toContainText('Review')
  await expect(page.locator(mainPaneSelectors.pickerTrigger)).toBeVisible()
  await expect.poll(() => scenario.detail.locator('.reader-pane-toolbar').evaluateAll(nodes => nodes.every(node => node.scrollWidth <= node.clientWidth))).toBe(true)
  const narrowPaths = await paths()
  const optional = narrowPaths.filter(path => path !== 'notes/review-14')
  expect(['main', 'requirements', 'tasks', 'uat'].slice(0, optional.length)).toEqual(optional)
  await page.locator(mainPaneSelectors.pickerTrigger).click()
  const hiddenPins = ['requirements', 'tasks', 'uat'].filter(path => !narrowPaths.includes(path))
  await expect(pins.locator('[data-shortcut-path]')).toHaveCount(hiddenPins.length)
  expect(await pins.locator('[data-shortcut-path]').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-shortcut-path')))).toEqual(hiddenPins)
  const rectangle = await dialog.boundingBox()
  expect(rectangle!.width).toBeGreaterThanOrEqual(560)
  const selected = page.locator(`${mainPaneSelectors.pickerRow}[data-selected="true"]`)
  const selectedBox = await selected.boundingBox()
  const searchBox = await page.locator(mainPaneSelectors.pickerSearch).boundingBox()
  expect(selectedBox!.y).toBeGreaterThan(searchBox!.y + searchBox!.height)
  const footer = (await dialog.locator('footer').boundingBox())!
  expect(selectedBox!.y + selectedBox!.height).toBeLessThanOrEqual(footer.y + 1)
  await expect(scenario.detail).toHaveAttribute('inert', '')
  await page.keyboard.press('Escape')
  await expect(scenario.detail).not.toHaveAttribute('inert', '')
  await expect(page.locator(mainPaneSelectors.pickerTrigger)).toBeFocused()
  await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()
  await page.setViewportSize({ width: 1500, height: 900 })
  const divider = page.locator(sidePaneSelectors.divider)
  for (let step = 0; step < 4; step++) await divider.press('ArrowRight')
  await expect.poll(paths).toEqual(['main', 'requirements', 'tasks', 'uat', 'notes/review-14'])

  await page.setViewportSize({ width: 560, height: 440 })
  // Compact mode keeps the active pane, so use its own navigator.
  const trigger = page.locator('.ticket-doc-picker__trigger:visible').first()
  await trigger.click()
  await expect(dialog).toHaveAttribute('data-sheet', 'true')
  const sheet = await dialog.boundingBox()
  expect(sheet!.y + sheet!.height).toBeLessThanOrEqual(440)
  await expect(dialog.getByRole('button', { name: 'Close documents' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Close documents' }).click()
  await expect(scenario.detail).toBeVisible()
})

test('reader_navigator search aliases, no-match recovery and outside dismissal preserve context', async ({ page, e2eContext }) => {
  await page.request.patch('/api/config', { headers: { 'X-MDT-Owner-Intent': '1' }, data: { selector: 'ui.reader.pinnedDocuments', value: [{ path: 'requirements.md', label: 'Needs' }, { path: 'missing.md' }] } })
  const scenario = await setupReader(page, e2eContext.projectFactory)
  await openTicketDocument(scenario.detail, 'requirements')
  const url = page.url()
  await page.locator(mainPaneSelectors.pickerTrigger).click()
  const search = page.locator(mainPaneSelectors.pickerSearch)
  await search.fill('Needs')
  await expect(page.locator(`${mainPaneSelectors.pickerRow}[data-doc-path="requirements"]`)).toBeVisible()
  await search.fill('no-such-document')
  await expect(page.getByText('No matching documents', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Clear search' }).click()
  await expect(search).toHaveValue('')
  await expect(page.locator(`${mainPaneSelectors.pickerRow}[data-selected="true"]`)).toBeVisible()
  await page.mouse.click(2, 2)
  await expect(page.locator(nav.navigator)).toHaveCount(0)
  await expect(page.locator(mainPaneSelectors.pickerTrigger)).toBeFocused()
  await expect(page).toHaveURL(url)
  await expect(scenario.detail).toBeVisible()
  expect(await page.evaluate(() => document.body.style.overflow)).toBe('hidden')
})

test('toolbar_styleguide editor exercises empty, error and long-label states without owner config requests', async ({ page }) => {
  const configReads: string[] = []
  page.on('request', request => { if (request.url().includes('/api/config')) configReads.push(request.url()) })
  await page.goto('/src/styleguide.html#reader-toolbar-cases')
  const editor = page.getByRole('region', { name: 'Preview pinned document editor' })
  for (let index = 0; index < 3; index++) await editor.getByRole('button', { name: 'Remove document 1', exact: true }).click()
  await editor.getByRole('button', { name: 'Save pins', exact: true }).click()
  const main = page.locator('[data-toolbar-case="same-ticket"] [data-case-pane="main"]')
  await main.locator('.ticket-doc-picker__trigger').click()
  await expect(page.getByRole('region', { name: 'Pinned documents', exact: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await editor.getByRole('button', { name: 'Restore defaults' }).click()
  await editor.getByLabel('Document 1 short label', { exact: true }).fill('Acceptance requirements')
  await editor.getByRole('checkbox', { name: 'Simulate next Save failure' }).check()
  await editor.getByRole('button', { name: 'Save pins', exact: true }).click()
  await expect(editor.getByRole('alert')).toContainText('draft is kept')
  await editor.getByRole('button', { name: 'Save pins', exact: true }).click()
  await expect(editor.getByRole('status')).toContainText('Saved to this preview only')
  const narrow = page.locator('[data-toolbar-case="narrow"] .reader-pane-toolbar:visible')
  for (const zoom of [0.8, 1.25]) {
    await page.evaluate(value => { document.body.style.zoom = String(value); document.documentElement.classList.toggle('dark') }, zoom)
    expect(await narrow.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true)
    await expect(narrow.locator('.ticket-doc-picker__trigger')).toBeVisible()
    await expect(narrow.getByRole('button', { name: 'Close right pane', exact: true })).toBeVisible()
    await expect(narrow.locator('[data-shortcut-path]').first()).toHaveCSS('font-size', '14px')
  }
  expect(configReads).toEqual([])
})

test('reference body, disclosure and focus survive pending same-project main metadata', async ({ page, e2eContext }) => {
  const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
  const [a, b] = scenario.crCodes
  files(scenario.projectDir, a, {
    'requirements.md': `# Requirements\n\nContinue to [${b}](/prj/${scenario.projectCode}/ticket/${b}).`,
    'reference.md': `---\nstatus: draft\n---\n# Reference\n\n${filler}`,
  })
  await page.goto(`/prj/${scenario.projectCode}`)
  await waitForBoardReady(page)
  await openTicketDetail(page, a)
  const detail = page.locator(ticketSelectors.detailPanel)
  await openTicketDocument(detail, 'requirements')
  await openTicketDocument(detail, 'reference', { beside: true })
  const disclosure = page.locator(nav.referenceFrontmatter)
  const summary = disclosure.locator('summary')
  await summary.click()
  await expect(disclosure).toHaveAttribute('open', '')
  await summary.focus()
  const body = await page.locator(sidePaneSelectors.scroll).elementHandle()
  expect(body).not.toBeNull()
  let release!: () => void
  let started!: () => void
  const gate = new Promise<void>((resolve) => { release = resolve })
  const requestStarted = new Promise<void>((resolve) => { started = resolve })
  await page.route(`**/api/projects/${scenario.projectCode}/crs/${b}`, async (route) => {
    started()
    await gate
    await route.continue()
  })
  try {
    await detail.locator(`.ticket-viewer-content a.smart-link[data-link-type="ticket"]`).filter({ hasText: b }).first().evaluate(element => (element as HTMLElement).click())
    await requestStarted
    expect(await body!.evaluate(element => element.isConnected)).toBe(true)
    await expect(disclosure).toHaveAttribute('open', '')
    await expect(summary).toBeFocused()
  }
  finally { release() }
  await expect(detail.locator('[data-testid="ticket-title"]')).toContainText(b)
  await expect(disclosure).toHaveAttribute('open', '')
})
