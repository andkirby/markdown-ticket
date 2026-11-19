/**
 * Sub-Document Navigation E2E Tests
 *
 * UAT r12 (TASK-13): the folder-depth tab rows were replaced by the
 * searchable ticket-document picker anchored to the main-pane toolbar.
 * The journeys are unchanged; the interaction surface is the picker:
 *   1. Main-only tickets have static identity and no navigator
 *   2. Picker lists Main first, then sub-documents in default order
 *   3. Document content loads when a row is selected
 *   4. URL path updates on selection and encodes nested paths
 *   5. Deep link restores the targeted document on page load
 *   6. Invalid deep link falls back to main
 *   7. Collapsed folders hide children; expanding reveals them
 *   8. Toolbar stays pinned while scrolling
 *   9. Picker updates when files change via SSE
 *  10. Error displayed when document content fails to load
 */

import * as fs from 'node:fs'
import * as path from 'node:path'

import { expect, test } from '../fixtures/test-fixtures.js'
import { buildScenario } from '../setup/index.js'
import { waitForBoardReady, openTicketDetail } from '../utils/helpers.js'
import { mainPaneSelectors, subdocSelectors, ticketSelectors } from '../utils/selectors.js'

const TICKETS_PATH = 'docs/CRs'

/** Create sub-document files in the ticket's sub-document directory */
function createSubDocFiles(
  projectDir: string,
  ticketCode: string,
  files: Record<string, string>,
): void {
  const subdocDir = path.join(projectDir, TICKETS_PATH, ticketCode)
  fs.mkdirSync(subdocDir, { recursive: true })
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(subdocDir, name), content, 'utf8')
  }
}

/** Create a sub-document folder with files inside the ticket directory */
function createSubDocFolder(
  projectDir: string,
  ticketCode: string,
  folderName: string,
  files: Record<string, string>,
): void {
  const folderDir = path.join(projectDir, TICKETS_PATH, ticketCode, folderName)
  fs.mkdirSync(folderDir, { recursive: true })
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(folderDir, name), content, 'utf8')
  }
}

/** Open the picker and return its row list locator (panel stays open). */
async function openPicker(
  detailPanel: ReturnType<Page['locator']>,
  filter = '',
): Promise<ReturnType<Page['locator']>> {
  await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
  const search = detailPanel.page().locator(mainPaneSelectors.pickerSearch)
  await expect(search).toBeVisible()
  if (filter) {
    await search.fill(filter)
  }
  return detailPanel.page().locator(mainPaneSelectors.pickerRow)
}

/** Row paths currently visible in the open picker, in order. */
async function rowPaths(rows: ReturnType<Page['locator']>): Promise<string[]> {
  return rows.evaluateAll(els => els.map(el => el.getAttribute('data-doc-path') ?? ''))
}

test.describe('Sub-Document Navigation', () => {
  // Scenario: subdoc_navigation_hidden_when_absent (BR-1.5)
  test('Main-only tickets have static identity without a navigator', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticketCode)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    await expect(detailPanel.locator(mainPaneSelectors.pickerTrigger)).toHaveCount(0)
    await expect(detailPanel.locator('[data-testid="main-doc-navigation"] [aria-current="page"]')).toHaveText('Main')
  })

  // Scenario: subdoc_navigation_shows_ordered_tabs (BR-1.1, BR-1.2, BR-2.1)
  test('picker lists main first, then sub-documents in default order', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    // Create sub-documents in non-default filesystem order
    createSubDocFiles(scenario.projectDir, ticketCode, {
      'tasks.md': '# Tasks',
      'requirements.md': '# Requirements',
      'architecture.md': '# Architecture',
    })

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticketCode)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    const rows = await openPicker(detailPanel)

    // Default order: main, requirements, architecture, tasks (domain order)
    await expect.poll(() => rowPaths(rows)).toEqual(['main', 'requirements', 'architecture', 'tasks'])
  })

  // Scenario: subdoc_unordered_entries_appended (BR-1.4)
  test('unknown sub-document names are appended alphabetically after ordered entries', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFiles(scenario.projectDir, ticketCode, {
      'requirements.md': '# Requirements',
      'zebra.md': '# Zebra',
      'alpha.md': '# Alpha',
    })

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticketCode)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    const rows = await openPicker(detailPanel)
    // Wait for SSE/file-watcher propagation, then assert order
    await expect.poll(() => rowPaths(rows), { timeout: 10000 }).toEqual([
      'main',
      'requirements',
      'alpha',
      'zebra',
    ])
  })

  // Scenario: document_selection_loads_content (BR-3.1, BR-3.2)
  test('selecting a picker row loads and displays the corresponding content', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFiles(scenario.projectDir, ticketCode, {
      'requirements.md': '# Requirements\n\nThis is the requirements document.',
    })

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticketCode)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await detailPanel.page().locator(mainPaneSelectors.pickerSearch).fill('requirements')
    await detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="requirements"] button.ticket-doc-picker__file`).first().click()

    // Content loads (may be too fast to catch the loading state)
    await expect(detailPanel.locator(subdocSelectors.content)).toBeVisible()
    await expect(detailPanel.locator(subdocSelectors.content)).toContainText('Requirements')
  })

  // Scenario: subdoc_tab_selection (MDT-093: BR-3.1)
  test('selecting a sub-document marks the trigger and displays the content', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFiles(scenario.projectDir, ticketCode, {
      'architecture.md': '# Architecture\n\nSystem design details.',
    })

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticketCode)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await detailPanel.page().locator(mainPaneSelectors.pickerSearch).fill('architecture')
    await detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="architecture"] button.ticket-doc-picker__file`).first().click()

    // Trigger reflects the selection; row is marked selected in the picker
    await expect(detailPanel.locator('[data-testid="main-doc-navigation"] [aria-current="page"]')).toContainText('Architecture')
    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="architecture"] button.ticket-doc-picker__file`)).toHaveAttribute('aria-selected', 'true')
    await page.keyboard.press('Escape')

    // Content should be displayed
    await expect(detailPanel.locator(subdocSelectors.content)).toContainText('System design details')
  })

  // Scenario: deep_link_restores_target_document (MDT-094: BR-4.3)
  test('page load with valid sub-document path opens the referenced document', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFiles(scenario.projectDir, ticketCode, {
      'tasks.md': '# Tasks\n\nTask list here.',
    })

    // MDT-094: Navigate directly with the deep-link path already set
    await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}/tasks.md`)
    await waitForBoardReady(page)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    await expect(detailPanel.locator('[data-testid="main-doc-navigation"] [aria-current="page"]')).toContainText('Tasks')
    await expect(detailPanel.locator(subdocSelectors.content)).toContainText('Task list here')
  })

  // Scenario: deep_link_invalid_path_falls_back_to_main (MDT-094: BR-4.4)
  test('page load with invalid sub-document path falls back to main', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFiles(scenario.projectDir, ticketCode, {
      'requirements.md': '# Requirements',
    })

    // MDT-094: Try to access a non-existent sub-document
    await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}/nonexistent-doc.md`)
    await waitForBoardReady(page)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    await expect(detailPanel.locator('[data-testid="main-doc-navigation"] [aria-current="page"]')).toContainText('Main')
  })

  // Scenario: folder_tab_reveals_child_row (BR-2.2, BR-2.3, BR-2.5)
  test('expanding a folder reveals its children; collapsing hides them', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFolder(scenario.projectDir, ticketCode, 'poc', {
      'spike.md': '# Spike',
      'results.md': '# Results',
    })

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticketCode)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    const rows = await openPicker(detailPanel)

    // Before expanding: the folder row is visible, its children are hidden
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="poc"]`)).toHaveCount(1)
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="poc/spike"]`)).toHaveCount(0)

    // Expand the folder: children appear in the same list
    await detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="poc"] button.ticket-doc-picker__folder`).click()
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="poc/spike"]`)).toBeVisible()
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="poc/results"]`)).toBeVisible()

    // Collapse: children hide again
    await detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="poc"] button.ticket-doc-picker__folder`).click()
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="poc/spike"]`)).toHaveCount(0)
  })

  // Scenario: navigation_remains_visible_while_scrolling (BR-3.3, BR-3.4)
  test('toolbar stays visible when scrolling through long document content', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    const longContent = Array.from({ length: 100 }, (_, i) => `Paragraph ${i + 1}: content here.`).join('\n\n')
    createSubDocFiles(scenario.projectDir, ticketCode, {
      'requirements.md': `# Requirements\n\n${longContent}`,
    })

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticketCode)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await detailPanel.page().locator(mainPaneSelectors.pickerSearch).fill('requirements')
    await detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="requirements"] button.ticket-doc-picker__file`).first().click()
    await expect(detailPanel.locator(subdocSelectors.content)).toBeVisible()

    // Scroll to bottom of content
    await detailPanel.locator(subdocSelectors.content).evaluate((el) => el.scrollTo(0, el.scrollHeight))

    // Toolbar and trigger must still be visible after scrolling (pinned chrome)
    await expect(detailPanel.locator(mainPaneSelectors.toolbar)).toBeVisible()
    await expect(detailPanel.locator(mainPaneSelectors.pickerTrigger)).toBeVisible()
  })

  // Scenario: grouped_folders_preserve_hierarchy (BR-2.4)
  test('singleton folders expose canonical files with their ancestry', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFolder(scenario.projectDir, ticketCode, 'poc', { 'spike.md': '# Spike' })
    createSubDocFolder(scenario.projectDir, ticketCode, 'prep', { 'notes.md': '# Notes' })

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticketCode)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    const rows = await openPicker(detailPanel)

    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="poc"]`)).toHaveCount(0)
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="prep"]`)).toHaveCount(0)
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="poc/spike"]`)).toContainText('poc/spike.md')
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="prep/notes"]`)).toContainText('prep/notes.md')
  })

  // Scenario: navigation_updates_on_structure_change (BR-5.1, BR-5.2)
  test('picker updates when sub-document files are added or removed', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple', e2eContext.fileWatcher)
    const ticketCode = scenario.crCodes[0]

    // Navigate first with no subdoc files, then create them to test SSE-driven updates
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticketCode)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    await expect(detailPanel.locator(mainPaneSelectors.pickerTrigger)).toHaveCount(0)

    // Create subdoc files — SSE should trigger the picker list update
    const taskFile = path.join(scenario.projectDir, TICKETS_PATH, ticketCode, 'tasks.md')
    createSubDocFiles(scenario.projectDir, ticketCode, {
      'requirements.md': '# Requirements',
      'tasks.md': '# Tasks',
    })

    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="requirements"]`)).toBeVisible({ timeout: 10000 })
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="tasks"]`)).toBeVisible()

    // Select tasks so it becomes the active document
    await detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="tasks"] button.ticket-doc-picker__file`).click()
    await expect(detailPanel.locator(subdocSelectors.content)).toContainText('Tasks')

    // Remove tasks.md from disk — SSE should update the picker list
    fs.unlinkSync(taskFile)

    // After SSE update: inspect the live collection and Main fallback.
    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="tasks"]`)).toHaveCount(0, { timeout: 10000 })
    await expect(detailPanel.locator('[data-testid="main-doc-navigation"] [aria-current="page"]')).toContainText('Main')
  })

  // Scenario: error_displayed_when_document_fails (BR-5.3)
  test('error shown in content area when a sub-document fails to load', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFiles(scenario.projectDir, ticketCode, {
      'requirements.md': '# Requirements',
    })

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticketCode)

    const detailPanel = page.locator(ticketSelectors.detailPanel)

    // Intercept the sub-document fetch to simulate a load failure
    await page.route('**/subdocuments/requirements', (route) => route.abort())

    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await detailPanel.page().locator(mainPaneSelectors.pickerSearch).fill('requirements')
    await detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="requirements"] button.ticket-doc-picker__file`).first().click()

    // Error message appears in content area
    await expect(detailPanel.locator(subdocSelectors.error)).toBeVisible()

    // Navigation remains available despite the error
    await expect(detailPanel.locator(mainPaneSelectors.toolbar)).toBeVisible()
  })

  // MDT-094: Test path-based routing with nested folders
  test('path-based routing supports nested folder structures', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    // Create nested folder structure
    createSubDocFolder(scenario.projectDir, ticketCode, 'part-1', {
      'chapter-1.md': '# Chapter 1\n\nContent for chapter 1',
    })

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)

    // Navigate to nested file via path
    await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}/part-1/chapter-1.md`)
    await waitForBoardReady(page)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    await expect(detailPanel.locator(subdocSelectors.content)).toContainText('Content for chapter 1')
  })

  // MDT-094: Test path-based URLs work correctly (primary navigation method)
  test('path-based URLs load the correct sub-document', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFiles(scenario.projectDir, ticketCode, {
      'prep.md': '# Preparation\n\nPrep content',
    })

    // Navigate directly with path-based URL
    await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}/prep.md`)
    await waitForBoardReady(page)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    await expect(detailPanel.locator('[data-testid="main-doc-navigation"] [aria-current="page"]')).toContainText('Prep')
    await expect(detailPanel.locator(subdocSelectors.content)).toContainText('Prep content')
  })

  // MDT-094: Security - reject path traversal attempts
  test.skip('security: path traversal attempts are handled gracefully', async ({ page, e2eContext }) => {
    // TODO: The app currently crashes on path traversal URLs
    // This needs to be fixed at the routing level to gracefully handle invalid paths
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFiles(scenario.projectDir, ticketCode, {
      'safe.md': '# Safe Content',
    })

    // Navigate to a path traversal URL
    // The app should handle this gracefully without crashing
    await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}/../safe.md`)

    // The app should still load and be functional
    await page.waitForTimeout(1000)

    // Verify the page is still responsive
    const body = page.locator('body')
    await expect(body).toBeVisible()

    // The URL may or may not have changed, but the app should not be broken
    const currentUrl = page.url()
    expect(currentUrl).toBeTruthy()
  })

  // MDT-094: Security - reject URLs without .md extension
  test('security: URLs without .md extension are rejected', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFiles(scenario.projectDir, ticketCode, {
      'requirements.md': '# Requirements',
    })

    // Try to access without .md extension
    await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}/requirements`)
    await waitForBoardReady(page)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    // Should fall back to main
    await expect(detailPanel.locator('[data-testid="main-doc-navigation"] [aria-current="page"]')).toContainText('Main')
  })

  // MDT-094: Security - reject absolute paths
  test('security: absolute paths are rejected', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFiles(scenario.projectDir, ticketCode, {
      'requirements.md': '# Requirements',
    })

    // Try to access with absolute path
    await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}/absolute/path.md`)
    await waitForBoardReady(page)

    const detailPanel = page.locator(ticketSelectors.detailPanel)
    // Should fall back to main
    await expect(detailPanel.locator('[data-testid="main-doc-navigation"] [aria-current="page"]')).toContainText('Main')
  })

  // MDT-094: Direct ticket access with sub-document path
  test('direct ticket access URL supports sub-document paths', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    createSubDocFiles(scenario.projectDir, ticketCode, {
      'architecture.md': '# Architecture\n\nSystem architecture details',
    })

    // Use direct ticket access URL with sub-document path
    await page.goto(`/ticket/${ticketCode}/architecture.md`)
    await expect(page.getByText('System architecture details')).toBeVisible({ timeout: 10000 })

    // Should redirect to project path and load the sub-document
    const url = page.url()
    expect(url).toContain(`/prj/${scenario.projectCode}/ticket/${ticketCode}/architecture.md`)

    await expect(page.locator(ticketSelectors.detailPanel).locator('[data-testid="main-doc-navigation"] [aria-current="page"]')).toContainText('Architecture')
  })
})
