/**
 * E2E Tests: Dot-Notation Namespace System (MDT-138)
 *
 * Tests for sub-document namespace tabs using dot-notation filenames.
 * Covers: single tabs, namespace grouping, sorting, URL routing, SSE updates, coexistence.
 */

import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures/test-fixtures.js'
import { buildScenario } from '../setup/index.js'
import { waitForBoardReady } from '../utils/helpers.js'
import { subdocSelectors } from '../utils/selectors.js'
import * as fs from 'node:fs'
import * as path from 'node:path'

const TICKETS_PATH = 'docs/CRs'

/**
 * Create dot-notation sub-document files in ticket directory
 */
function createDotNotationFiles(
  projectDir: string,
  ticketCode: string,
  files: Record<string, string>
): void {
  const ticketDir = path.join(projectDir, TICKETS_PATH, ticketCode)
  fs.mkdirSync(ticketDir, { recursive: true })
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(ticketDir, name), content, 'utf-8')
  }
}

/** Open the main-pane document picker (panel stays open) once its tree is known. */
async function openPicker(page: Page): Promise<ReturnType<Page['locator']>> {
  const detail = page.locator('[data-testid="ticket-detail"]')
  await detail.locator('[data-testid="main-doc-picker-trigger"]').click()
  await expect(detail.page().locator('[data-testid="main-doc-picker-panel"]')).toBeVisible()
  const rows = detail.page().locator('[data-testid="main-doc-picker-row"]')
  await expect(rows.first()).toBeVisible()
  return rows
}

/** Expand a folder (or document-family disclosure) by its row's selection
 * path (retries: the subdoc stream can re-render rows between locate and
 * click). MDT-248 UAT r22: a family with a primary file renders that file's
 * row (`{namespace}.main`) with a separate disclosure; a subtree with one
 * readable file renders that file once, with no folder row to expand. */
async function toggleFolder(page: Page, path: string): Promise<void> {
  const btn = page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="${path}"] button.ticket-doc-picker__folder`)
  await expect(async () => {
    if ((await btn.getAttribute('aria-expanded')) !== 'true') {
      await btn.click()
    }
    await expect(btn).toHaveAttribute('aria-expanded', 'true')
  }).toPass({ timeout: 15000 })
}

/** Row paths currently visible in the open picker, in order. */
function rowPaths(rows: ReturnType<Page['locator']>): string[] {
  return rows.evaluateAll(els => els.map(el => el.getAttribute('data-doc-path') ?? ''))
}

test.describe('MDT-138: Dot-Notation Namespace Picker', () => {
  test.describe('Tab Display Journey', () => {
    test('single_tab_display - Single tab for root document without dotvariants', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with only 'architecture.md' file (no dot-variants)
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'architecture.md': '# Architecture\n\nContent here',
      })

      // When: I view the ticket detail page
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)

      // Then: the picker lists the architecture row (no namespace expansion)
      const rows = await openPicker(page)
      await expect(rows.filter({ has: page.locator('[data-doc-name="architecture"]') })).toHaveCount(1)
    })

    test('no_main_tab_without_root - No main tab when no root document exists', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with 'tests.one.md' and 'tests.two.md' but no 'tests.md'
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'tests.one.md': '# Tests One\n\nContent one',
        'tests.two.md': '# Tests Two\n\nContent two',
      })

      // When: I view the ticket detail page
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)

      // Then: the 'tests' namespace folder expands to exactly its two children
      // (the top-level Main row represents ticket.content and stays top-level)
      const rows = await openPicker(page)
      await toggleFolder(page, 'tests')
      await expect(page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="tests.one"]`)).toBeVisible()
      await expect(page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="tests.two"]`)).toBeVisible()
      const paths = await rows.evaluateAll(els => els.map(el => el.getAttribute('data-doc-path') ?? ''))
      expect(paths).toEqual(['main', 'tests', 'tests.one', 'tests.two'])
    })

    test('multi_dot_preservation - Multi-dot preservation in sub-key', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with 'a.b.c.md' file
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'a.b.c.md': '# A.B.C\n\nMulti-dot content',
      })

      // When: I view the ticket detail page
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)

      // Then: the singleton 'a' namespace renders its only file once, keeping
      // the multi-dot sub-key 'b.c' and its 'a' ancestry (MDT-248 UAT r22)
      await openPicker(page)
      const row = page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="a.b.c"]`)
      await expect(row).toHaveAttribute('data-doc-name', 'b.c')
      await expect(row.locator('button.ticket-doc-picker__file')).toContainText('A / B / C')
      await expect(page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="a"]`)).toHaveCount(0)
    })
  })

  test.describe('Namespace Grouping Journey', () => {
    test('namespace_grouping_with_sorting - Namespace grouping with alphanumerical sorting', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with 'architecture.md', 'architecture.alpha.md', and 'architecture.beta.md'
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'architecture.md': '# Architecture\n\nMain content',
        'architecture.alpha.md': '# Alpha\n\nAlpha content',
        'architecture.beta.md': '# Beta\n\nBeta content',
      })

      // When: I view the ticket detail page
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)

      // Then: the 'architecture' family is led by its root file and its
      // disclosure reveals alpha and beta, sorted alphanumerically
      const rows = await openPicker(page)
      await toggleFolder(page, 'architecture.main')
      await expect(page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="architecture.alpha"]`)).toBeVisible()
      const paths = await rows.evaluateAll(els => els.map(el => el.getAttribute('data-doc-path') ?? ''))
      // The namespace root file (architecture.md) groups in as 'architecture.main'
      // and, per MDT-248 UAT r22, is the family's actionable row
      expect(paths).toEqual(['main', 'architecture.main', 'architecture.alpha', 'architecture.beta'])
    })

    test('namespace_selection_shows_first - Namespace selection shows first sub-document', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with 'bdd.scenario-1.md' and 'bdd.scenario-2.md'
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'bdd.scenario-1.md': '# Scenario 1\n\nFirst scenario content',
        'bdd.scenario-2.md': '# Scenario 2\n\nSecond scenario content',
      })

      // When: I expand the folder and select the first child (first
      // sub-document alphanumerically)
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)
      await openPicker(page)
      await toggleFolder(page, 'bdd')
      await page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="bdd.scenario-1"] button.ticket-doc-picker__file`).click()

      // Then: expanding the folder and selecting the first child shows its
      // content (first sub-document alphanumerically)
      const rows = await openPicker(page)
      await toggleFolder(page, 'bdd')
      const folderRow = page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="bdd"]`)
      console.log('NS-DBG folder aria-expanded =', await folderRow.locator('button.ticket-doc-picker__folder').getAttribute('aria-expanded'), 'rows now =', await rowPaths(rows))
      await expect.poll(async () => rowPaths(rows), { timeout: 10000 }).toContain('bdd.scenario-1')
      await page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="bdd.scenario-1"] button.ticket-doc-picker__file`).click()
      await expect(page.locator(subdocSelectors.content)).toContainText('First scenario content')
    })
  })

  test.describe('Navigation Journey', () => {
    test('url_routing_namespace_path - URL routing with namespace path', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with 'requirements.scope.md'
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'requirements.scope.md': '# Scope\n\nScope content',
      })

      // When: I navigate to view 'requirements.scope.md' sub-document
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)
      // (a singleton namespace renders its only file directly — MDT-248 UAT r22)
      await openPicker(page)
      await page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="requirements.scope"] button.ticket-doc-picker__file`).click()

      // Then: the URL shows the dot-notation path format for virtual folders '/prj/{project}/ticket/{ticket}/requirements.scope.md'
      expect(page.url()).toContain(`/prj/${scenario.projectCode}/ticket/${ticketCode}/requirements.scope.md`)
    })

    test('root_document_url_routing - Root document URL displays single tab', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with 'architecture.md' file only
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'architecture.md': '# Architecture\n\nContent',
      })

      // When: user navigates directly to the architecture.md URL
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}/architecture.md`)
      await waitForBoardReady(page)

      // Then: the system displays the architecture row
      const rows = await openPicker(page)
      await expect(rows.filter({ has: page.locator('[data-doc-name="architecture"]') })).toHaveCount(1)
    })

    test('dot_notation_url_routing - Dot-notation URL displays namespace subtab', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with 'architecture.approve-it.md' file
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'architecture.approve-it.md': '# Approve It\n\nContent',
      })

      // When: user navigates directly to the URL (backward compatibility: slash-separated format)
      // Note: Frontend now generates dot-notation URLs, but slash-separated URLs still work for backward compatibility
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}/architecture/approve-it.md`)
      await waitForBoardReady(page)

      // Then: the architecture folder is auto-expanded to the selection with
      // the 'approve-it' child visible
      const rows = await openPicker(page)
      await expect(page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="architecture.approve-it"]`)).toBeVisible()
      await expect(rows.filter({ has: page.locator('[data-doc-name="approve-it"]') })).toHaveCount(1)
    })

    test('folder_subfile_url_routing - Folder subfile URL displays gray slash subtab', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with 'bdd/legacy.md' file in folder
      const ticketDir = path.join(scenario.projectDir, TICKETS_PATH, ticketCode)
      fs.mkdirSync(path.join(ticketDir, 'bdd'), { recursive: true })
      fs.writeFileSync(path.join(ticketDir, 'bdd', 'legacy.md'), '# Legacy\n\nContent', 'utf-8')

      // When: user navigates directly to the folder-based URL
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}/bdd/legacy.md`)
      await waitForBoardReady(page)

      // Then: the picker shows the 'bdd' folder expanded with the 'legacy' child
      const rows = await openPicker(page)
      await expect(page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="bdd/legacy"]`)).toBeVisible()
      await expect(rows.filter({ has: page.locator('[data-doc-name="legacy"]') })).toHaveCount(1)
    })
  })

  test.describe('Coexistence Journey', () => {
    test('folder_dot_coexistence - Folder and dot-notation coexistence', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with 'bdd.scenario-1.md' and 'bdd/legacy.md'
      const ticketDir = path.join(scenario.projectDir, TICKETS_PATH, ticketCode)
      fs.mkdirSync(path.join(ticketDir, 'bdd'), { recursive: true })
      fs.writeFileSync(path.join(ticketDir, 'bdd.scenario-1.md'), '# Scenario 1\n\nContent', 'utf-8')
      fs.writeFileSync(path.join(ticketDir, 'bdd', 'legacy.md'), '# Legacy\n\nLegacy content', 'utf-8')

      // When: I view the ticket detail page
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)
      const rows = await openPicker(page)
      await toggleFolder(page, 'bdd')

      // Then: I see both 'scenario-1' (dot-notation) and 'legacy' (physical
      // folder child); the distinction lives in data-doc-path (dot vs slash)
      await expect.poll(async () => rowPaths(rows), { timeout: 10000 }).toContain('bdd/scenario-1')
      await expect.poll(async () => rowPaths(rows)).toContain('bdd/legacy')
    })

    test('special_characters_preserved - Special characters preserved in semantic part', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with 'tests.e2e-smoke.md'
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'tests.e2e-smoke.md': '# E2E Smoke\n\nSmoke test content',
      })

      // When: I view the ticket detail page
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)
      await openPicker(page)

      // Then: the singleton 'tests' namespace renders its child 'e2e-smoke'
      // directly (hyphen preserved; MDT-248 UAT r22 singleton flattening)
      await expect(page.locator(`[data-testid="main-doc-picker-row"][data-doc-name="e2e-smoke"]`)).toBeVisible()
      await expect(page.locator(`[data-testid="main-doc-picker-row"][data-doc-name="e2e-smoke"]`)).toHaveAttribute('data-doc-path', 'tests.e2e-smoke')
    })
  })

  test.describe('Bug Fix Specifications (from MISSING_SPECS.md)', () => {
    test('BR-MAIN - Main tab always visible as first tab', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with dot-notation files
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'bdd.scenario-1.md': '# Scenario 1',
        'tests.trace.md': '# Tests',
      })

      // When: I view the ticket detail page
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)

      // Then: the Main row is the picker's first row (for ticket.content)
      const rows = await openPicker(page)
      const paths = await rows.evaluateAll(els => els.map(el => el.getAttribute('data-doc-path') ?? ''))
      expect(paths[0]).toBe('main')
    })

    test('BR-NO-DUPLICATES - Dot-notation files only in virtual folders', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with dot-notation file
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'bdd.trace.md': '# BDD Trace',
      })

      // When: I view the ticket detail page
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)

      // Then: 'trace' does NOT appear as a bare top-level row; the file appears
      // exactly once under its 'bdd' namespace path. MDT-248 UAT r22 renders a
      // one-file subtree as that file with its ancestry instead of a folder row.
      const rows = await openPicker(page)
      await expect(page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="trace"]`)).toHaveCount(0)
      await expect(page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="bdd"]`)).toHaveCount(0)
      await expect(page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="bdd.trace"]`)).toHaveCount(1)
      await expect(page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="bdd.trace"]`)).toContainText('BDD / Trace')
      expect(await rowPaths(rows)).toEqual(['main', 'bdd.trace'])
    })

    test('BR-CLICK-FORWARD - Virtual folder click navigates to root file', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with 'bdd.md' root file and dot-notation children
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'bdd.md': '# BDD Root\n\nRoot content',
        'bdd.trace.md': '# Trace',
      })

      // When: I click the '[bdd >]' namespace tab
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)
      // When: I activate the 'bdd' family's name (the namespace groups bdd.md
      // in as 'bdd.main'; MDT-248 UAT r22 makes the primary file the family's
      // actionable name, separate from its disclosure)
      await openPicker(page)
      await page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="bdd.main"] button.ticket-doc-picker__file`).click()
      await expect(page).toHaveURL(/\/bdd\.md$/)
      await expect(page).not.toHaveURL(/\/bdd\.main\.md$/)

      // And content is from root file
      await expect(page.locator(subdocSelectors.content)).toContainText('Root content')
    })

    test('BR-MAIN-PATH - Main child path equals namespace path', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with virtual folder containing [main] child
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'tests.md': '# Tests Root\n\nRoot content',
        'tests.e2e.md': '# E2E Tests',
      })

      // When: I click the namespace tab (which should navigate to root file)
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)
      // When: I select the namespace's root-file row (MDT-248 UAT r22: the
      // family's actionable name; companions sit behind its disclosure)
      await openPicker(page)

      // Then: selecting the namespace's root-file child lands on tests.md,
      // NOT dot-notation (tests.main.md)
      await page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="tests.main"] button.ticket-doc-picker__file`).click()
      await expect(page).toHaveURL(new RegExp(`/${ticketCode}/tests\\.md$`))
    })

    test('C-URL-FORMAT - Virtual folders use dot notation in URLs', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with dot-notation file
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'requirements.scope.md': '# Scope',
      })

      // When: I navigate to the subdocument
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)
      // (a singleton namespace renders its only file directly — MDT-248 UAT r22)
      await openPicker(page)
      await page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="requirements.scope"] button.ticket-doc-picker__file`).click()

      // Then: URL uses dot notation (requirements.scope.md), NOT slash encoding
      // The URL should contain the dot-notation path
      await expect(page.url()).toContain('requirements.scope.md')

      // Verify no slash encoding (%2F) in URL
      await expect(page.url()).not.toContain('%2F')

      // Verify it's NOT using slash notation (requirements/scope.md)
      await expect(page.url()).not.toContain('requirements/scope.md')
    })

    test('C-URL-FORMAT - Physical folders use slash notation in URLs', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with folder-based subdocument
      const ticketDir = path.join(scenario.projectDir, TICKETS_PATH, ticketCode)
      fs.mkdirSync(path.join(ticketDir, 'bdd'), { recursive: true })
      fs.writeFileSync(path.join(ticketDir, 'bdd', 'legacy.md'), '# Legacy\n\nContent', 'utf-8')

      // When: I navigate to the subdocument
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)
      // (a singleton folder renders its only file directly — MDT-248 UAT r22)
      await openPicker(page)
      await page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="bdd/legacy"] button.ticket-doc-picker__file`).click()

      // Then: URL uses slash notation (bdd/legacy.md)
      const expectedUrl = `${page.url().split('/prj/')[0]}/prj/${scenario.projectCode}/ticket/${ticketCode}/bdd/legacy.md`
      await expect(page).toHaveURL(expectedUrl)
    })

    test('BR-DOT-IN-PATH - Physical child with dot in filename navigates correctly', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with the same structure as MDT-138:
      // - bdd.md (root file)
      // - bdd.trace.md (virtual child)
      // - bdd/another.trace.md (physical child with dot in name)
      const ticketDir = path.join(scenario.projectDir, TICKETS_PATH, ticketCode)
      fs.mkdirSync(path.join(ticketDir, 'bdd'), { recursive: true })
      fs.writeFileSync(path.join(ticketDir, 'bdd.md'), '# BDD Root\n\nRoot content', 'utf-8')
      fs.writeFileSync(path.join(ticketDir, 'bdd.trace.md'), '# Virtual Trace\n\nVirtual trace content', 'utf-8')
      fs.writeFileSync(path.join(ticketDir, 'bdd', 'another.trace.md'), '# Another Trace\n\nanother.trace content', 'utf-8')

      // When: I navigate to the ticket, expand the bdd namespace, and select
      // the physical child (data-doc-path uses the slash form for physical
      // files — the source of truth for navigation)
      await page.goto(`/prj/${scenario.projectCode}/ticket/${ticketCode}`)
      await waitForBoardReady(page)
      const rows = await openPicker(page)
      await toggleFolder(page, 'bdd')

      // The physical another.trace row is present (the virtual trace's row
      // may use the dot or slash form depending on tree grouping)
      const physicalRow = page.locator(`[data-testid="main-doc-picker-row"][data-doc-path="bdd/another.trace"]`)
      await expect(physicalRow).toBeVisible({ timeout: 10000 })

      // Click the physical child row
      await physicalRow.locator('button.ticket-doc-picker__file').click()

      // Then: URL should be bdd/another.trace.md (NOT main.md)
      await expect(page).toHaveURL(new RegExp(`/${ticketCode}/bdd/another\\.trace\\.md$`))

      // And content should be from the correct file (physical trace, not virtual trace)
      await expect(page.locator(subdocSelectors.content)).toContainText('another.trace')
      void rows
    })

    test('C-FILEPATH - API response includes filePath for all nodes', async ({ page, e2eContext }) => {
      const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
      const ticketCode = scenario.crCodes[0]

      // Given: a ticket with mixed subdocument types
      createDotNotationFiles(scenario.projectDir, ticketCode, {
        'architecture.md': '# Architecture',
        'architecture.approve-it.md': '# Approve It',
        'tests.trace.md': '# Tests',
      })

      // When: I fetch the CR endpoint (which includes subdocuments)
      const response = await page.request.get(
        `/api/projects/${scenario.projectCode}/crs/${ticketCode}`
      )
      const data = await response.json()
      const subdocuments = data.subdocuments as any[]

      // Then: all nodes have filePath property
      function assertHasFilePath(node: any, basePath: string = ticketCode): void {
        expect(node).toHaveProperty('filePath')

        // Verify filePath format based on node type
        if (node.isVirtual && node.kind === 'folder') {
          // Virtual folder: {ticketCode}/{namespace}.md
          expect(node.filePath).toMatch(new RegExp(`^${basePath}/[^/]+\\.md$`))
        } else if (node.kind === 'folder' && !node.isVirtual) {
          // Physical folder: {ticketCode}/{namespace}/
          expect(node.filePath).toMatch(new RegExp(`^${basePath}/[^/]+/$`))
        } else if (node.kind === 'file') {
          // File nodes should have proper path
          expect(node.filePath).toBeDefined()
          expect(node.filePath).toMatch(/\.md$/)
        }

        // Recursively check children
        if (node.children && node.children.length > 0) {
          const childBasePath = node.isVirtual ? basePath : `${basePath}/`
          node.children.forEach((child: any) => assertHasFilePath(child, childBasePath))
        }
      }

      // Verify all top-level nodes
      expect(Array.isArray(subdocuments)).toBe(true)
      subdocuments.forEach((node: any) => assertHasFilePath(node))
    })
  })
})
