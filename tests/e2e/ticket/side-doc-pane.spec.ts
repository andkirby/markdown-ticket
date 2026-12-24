/**
 * MDT-248: Ticket Side Reading Pane E2E Tests
 *
 * BDD Scenarios (docs/CRs/MDT-248/bdd.trace.md):
 *   doc_link_opens_pane_beside_ticket (BR-1.1)
 *   pane_follow_link_stays_in_pane (BR-1.2)
 *   pane_back_forward_restores_scroll (BR-1.3)
 *   escape_hides_pane_pill_reveals (BR-1.4, BR-1.5)
 *   pane_close_discards_session (BR-1.6)
 *   ticket_link_swaps_column_pane_survives (BR-1.7)
 *   handoff_opens_documents_view (BR-1.8)
 *   narrow_viewport_pane_overlays (BR-1.9)
 *   escape_with_pane_hidden_closes_modal (BR-1.10)
 *   project_switch_restores_own_reference_history (BR-1.7, BR-1.19, UAT r12)
 *   legacy_history_is_ignored_and_capped (BR-1.19, UAT r12)
 *
 * Written RED against the planned DOM contract (sidePaneSelectors).
 *
 * @tags MDT-248
 */

import * as fs from 'node:fs'
import * as path from 'node:path'

import { expect, test } from '../fixtures/test-fixtures.js'
import { buildScenario } from '../setup/index.js'
import { waitForBoardReady, openTicketDetail, openTicketDocument } from '../utils/helpers.js'
import { documentMetadataSelectors, mainPaneSelectors, readerOutlineSelectors, quickSearchSelectors, sidePaneSelectors, subdocSelectors, ticketSelectors } from '../utils/selectors.js'

const TICKETS_PATH = 'docs/CRs'

/** Long filler so the pane actually scrolls (scroll-memory assertions). */
function filler(count: number): string {
  return Array.from(
    { length: count },
    (_, i) => `Paragraph ${i + 1}. Filler prose so the reading pane scrolls and scroll positions are observable during back and forward navigation.`,
  ).join('\n\n')
}

/** Create sub-document files in the ticket's sub-document directory. */
function createSubDocFiles(
  projectDir: string,
  ticketCode: string,
  files: Record<string, string>,
): void {
  const subdocDir = path.join(projectDir, TICKETS_PATH, ticketCode)
  fs.mkdirSync(subdocDir, { recursive: true })
  for (const [name, content] of Object.entries(files)) {
    // nested relative names (e.g. 'notes/meeting.md') create their folders
    fs.mkdirSync(path.join(subdocDir, path.dirname(name)), { recursive: true })
    fs.writeFileSync(path.join(subdocDir, name), content, 'utf8')
  }
}

/** Create chained repo documents under project docs/ for the pane to open. */
function createProjectDocs(
  projectDir: string,
  files: Record<string, string>,
): void {
  const docsDir = path.join(projectDir, 'docs')
  fs.mkdirSync(docsDir, { recursive: true })
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(docsDir, name), content, 'utf8')
  }
}

async function setupChainedDocs(
  e2eContext: { projectFactory: unknown },
  siblingCode: string,
): Promise<{ projectCode: string, projectDir: string, ticketCode: string }> {
  const scenario = await buildScenario(
    e2eContext.projectFactory as Parameters<typeof buildScenario>[0],
    'simple',
  )
  const ticketCode = scenario.crCodes[0]

  // Repo documents: guide → deep-dive (chained), plus a long doc for scroll memory
  createProjectDocs(scenario.projectDir, {
    'side-doc-guide.md': '# Guide\n\nSee the [deep dive](deep-dive.md) for details.',
    'deep-dive.md': `# Deep dive\n\nBack to the [guide](side-doc-guide.md).\n\n${filler(30)}`,
  })

  // Subdoc hosting the links (relative from docs/CRs/{code}/ → ../../docs/)
  createSubDocFiles(scenario.projectDir, ticketCode, {
    'architecture.md': [
      '# Architecture',
      '',
      'Start from the [guide](../../side-doc-guide.md).',
      '',
      `Sibling ticket: [${siblingCode}](../${siblingCode}.md)`,
      '',
    ].join('\n'),
  })

  return {
    projectCode: scenario.projectCode,
    projectDir: scenario.projectDir,
    ticketCode,
  }
}

async function openSubdocWithGuideLink(
  page: import('@playwright/test').Page,
  projectCode: string,
  ticketCode: string,
): Promise<import('@playwright/test').Locator> {
  await page.goto(`/prj/${projectCode}`)
  await waitForBoardReady(page)
  await openTicketDetail(page, ticketCode)
  const detailPanel = page.locator(ticketSelectors.detailPanel)
  await openTicketDocument(detailPanel, 'architecture')
  await expect(page.locator(subdocSelectors.content)).toBeVisible()
  return detailPanel
}

/** Cmd/Ctrl+K — the global ticket-search entry (the sanctioned project switch). */
async function pressQuickSearch(page: import('@playwright/test').Page): Promise<void> {
  const modifier = process.platform === 'darwin' ? 'Meta' : 'Control'
  await page.keyboard.press(`${modifier}+k`)
  await expect(page.locator(quickSearchSelectors.modal)).toBeVisible()
}

async function switchProjectViaSearch(
  page: import('@playwright/test').Page,
  targetTicketCode: string,
  targetProjectCode: string,
): Promise<void> {
  // Fresh test projects trigger a watcher scan whose ticket:updated SSE burst
  // invalidates any in-flight cross-project search (results are dropped, the
  // answer never renders). Let the burst settle before searching; then the
  // result may still take a moment (debounce + backend scan).
  await page.waitForTimeout(3000)
  await pressQuickSearch(page)
  await page.locator(quickSearchSelectors.input).fill(targetTicketCode)
  const crossResult = page.locator('[data-testid="quick-search-cross-project-result-item"]').first()
  await expect(crossResult).toBeVisible({ timeout: 15000 })
  // The row div spans project label + select button; the button is the select
  // affordance (the label area routes to the project instead).
  await crossResult.locator('button.search-result__select').click()
  await expect(page).toHaveURL(new RegExp(`/prj/${targetProjectCode}/ticket/${targetTicketCode}`))
}

/**
 * Scroll as a reader would: a pane that has just appeared restores its saved
 * position on the next frame, and the reader records a position only when the
 * scroll event fires. Repeat until the position holds for two frames.
 */
async function scrollAndSettle(scroller: import('@playwright/test').Locator, top: number): Promise<void> {
  await expect.poll(() => scroller.evaluate((el, value) => new Promise<number>((resolve) => {
    el.scrollTop = value
    requestAnimationFrame(() => requestAnimationFrame(() => resolve(el.scrollTop)))
  }), top)).toBe(top)
}

test.describe('MDT-248: ticket side reading pane', () => {
  test.beforeEach(async ({ page }) => {
    const response = await page.request.patch('/api/config', { headers: { 'X-MDT-Owner-Intent': '1' }, data: { selector: 'ui.reader.pinnedDocuments', value: [{ path: 'requirements.md' }, { path: 'tasks.md' }, { path: 'uat.md' }] } })
    expect(response.status()).toBe(200)
  })
  test('@MDT-248 doc_link_opens_pane_beside_ticket (BR-1.1)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]
    createProjectDocs(scenario.projectDir, { 'side-doc-guide.md': '# Guide\n\nGuide body.' })
    createSubDocFiles(scenario.projectDir, ticketCode, {
      'architecture.md': `# Architecture\n\nSee the [guide](../../side-doc-guide.md).\n\n${filler(40)}`,
    })

    const detailPanel = await openSubdocWithGuideLink(page, scenario.projectCode, ticketCode)

    // Scroll the main document, then open
    // the pane via JS click so the manual offset survives to be transferred.
    // The set is polled until it HOLDS: under load the assignment can run
    // before the modal content is tall enough to scroll and silently clamp
    // to 0 (there would then be nothing to transfer).
    const overlayScroll = detailPanel.locator(subdocSelectors.content)
    await expect.poll(() => overlayScroll.evaluate((el) => {
      el.scrollTop = 150
      return el.scrollTop
    })).toBe(150)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').evaluate(el => (el as HTMLElement).click())

    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')
    await expect(page.locator(sidePaneSelectors.path)).toContainText('side-doc-guide.md')
    // Ticket column: still the architecture subdoc, still selected
    await expect(detailPanel.locator('[data-testid=\"main-doc-shortcuts\"] [aria-current=\"page\"]')).toContainText('Architecture')
    await expect(detailPanel).toBeVisible()

    // C2: the pre-split scroll offset transferred into the content scroller.
    // Polled, not read once: under load the transfer effect can land a frame
    // after the pane becomes visible.
    const subdocScroll = page.locator(subdocSelectors.content)
    await expect.poll(() => subdocScroll.evaluate(el => el.scrollTop)).toBeGreaterThan(100)

    // UAT r1/r12 — pinned chrome: deep scroll the content; the reader header
    // title and the main toolbar stay visible and the modal × stays in the
    // header band above the toolbar, never over scrolling prose.
    await subdocScroll.evaluate(el => { el.scrollTop = 100000 })
    await expect(page.locator('[data-testid="ticket-title"]')).toBeVisible()
    await expect(page.locator(mainPaneSelectors.toolbar)).toBeVisible()
    const closeBox = await page.locator('[data-testid="close-detail"]').boundingBox()
    const toolbarBox = await page.locator(mainPaneSelectors.toolbar).boundingBox()
    expect(closeBox).not.toBeNull()
    expect(toolbarBox).not.toBeNull()
    expect(closeBox!.y).toBeLessThan(toolbarBox!.y)
  })

  test('@MDT-248 pane_follow_link_stays_in_pane (BR-1.2)', async ({ page, e2eContext }) => {
    const ctx = await setupChainedDocs(e2eContext, 'MDT-001')
    const detailPanel = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)

    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()

    // Follow the link inside the pane document
    await pane.locator('a.smart-link[data-link-type="document"]').first().click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Deep dive')

    // Ticket column unchanged: same subdoc, modal still open
    await expect(detailPanel.locator('[data-testid=\"main-doc-shortcuts\"] [aria-current=\"page\"]')).toContainText('Architecture')
    await expect(detailPanel).toBeVisible()
  })

  test('@MDT-248 pane_back_forward_restores_scroll (BR-1.3)', async ({ page, e2eContext }) => {
    const ctx = await setupChainedDocs(e2eContext, 'MDT-001')
    const detailPanel = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)

    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    const paneScroll = page.locator(sidePaneSelectors.scroll)

    // JS click avoids Playwright's actionability scroll clobbering the offset
    await pane.locator('a.smart-link[data-link-type="document"]').first().evaluate(el => (el as HTMLElement).click())
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Deep dive')

    // The pane restores scroll one frame after the entry paints (rAF). Let that
    // pending frame fire before driving the offset, or it resets 480 back to 0.
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
    await paneScroll.evaluate(el => { (el as HTMLElement).scrollTop = 480 })
    // Back: returns to Guide; then forward: returns to Deep dive at 480
    await page.locator(sidePaneSelectors.back).click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')
    // Restore also applies a frame after the title paints — poll for it
    await expect.poll(() => paneScroll.evaluate(el => (el as HTMLElement).scrollTop)).toBeLessThan(60)

    await page.locator(sidePaneSelectors.forward).click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Deep dive')
    await expect.poll(() => paneScroll.evaluate(el => (el as HTMLElement).scrollTop)).toBeGreaterThan(400)
  })

  test('@MDT-248 escape_hides_pane_pill_reveals (BR-1.4, BR-1.5)', async ({ page, e2eContext }) => {
    const ctx = await setupChainedDocs(e2eContext, 'MDT-001')
    const detailPanel = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()

    await page.keyboard.press('Escape')

    // Pane hidden, modal open, pill visible naming the document
    await expect(page.locator(sidePaneSelectors.pane)).toBeHidden()
    await expect(page.locator(ticketSelectors.detailPanel)).toBeVisible()
    const pill = page.locator(sidePaneSelectors.pill)
    await expect(pill).toBeVisible()
    await expect(pill).toContainText('Guide')

    await pill.click()

    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')
  })

  test('@MDT-248 pane_close_discards_session (BR-1.6)', async ({ page, e2eContext }) => {
    const ctx = await setupChainedDocs(e2eContext, 'MDT-001')
    const detailPanel = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()

    await page.locator(sidePaneSelectors.close).click()

    await expect(page.locator(sidePaneSelectors.pane)).toBeHidden()
    await expect(page.locator(sidePaneSelectors.pill)).toBeHidden()
    await expect(page.locator(ticketSelectors.detailPanel)).toBeVisible()
  })

  test('@MDT-248 ticket_link_swaps_column_pane_survives (BR-1.7)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]
    const siblingCode = scenario.crCodes[1]
    createProjectDocs(scenario.projectDir, { 'side-doc-guide.md': '# Guide\n\nGuide body.' })
    createSubDocFiles(scenario.projectDir, ticketCode, {
      'architecture.md': `# Architecture\n\nSee the [guide](../../side-doc-guide.md) and [sibling](../${siblingCode}.md).`,
    })

    const detailPanel = await openSubdocWithGuideLink(page, scenario.projectCode, ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()

    await detailPanel.locator(`a.smart-link[data-link-type="ticket"]`).first().click()

    // Ticket column swapped to the sibling; pane still shows the guide
    await expect(page).toHaveURL(new RegExp(`/ticket/${siblingCode}`))
    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')
    await expect(page.locator(ticketSelectors.detailPanel)).toBeVisible()
  })

  test('@MDT-248 handoff_opens_documents_view (BR-1.8)', async ({ page, e2eContext }) => {
    const ctx = await setupChainedDocs(e2eContext, 'MDT-001')
    const detailPanel = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()

    await page.locator(sidePaneSelectors.openDocuments).click()

    await expect(page).toHaveURL(new RegExp(`/prj/${ctx.projectCode}/documents\\?file=.*side-doc-guide\\.md`))
    await expect(page.locator(ticketSelectors.detailPanel)).toBeHidden()
  })

  test('@MDT-248 narrow_viewport_pane_overlays (BR-1.9)', async ({ page, e2eContext }) => {
    const ctx = await setupChainedDocs(e2eContext, 'MDT-001')
    const detailPanel = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()

    // Two 340px columns and their divider still fit at 900px.
    await page.setViewportSize({ width: 900, height: 800 })
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    await expect(detailPanel.locator(mainPaneSelectors.toolbar)).toBeVisible()
    await expect(page.locator(sidePaneSelectors.paneSwitch)).toHaveCount(0)

    await page.setViewportSize({ width: 600, height: 600 })
    await expect(page.locator(sidePaneSelectors.paneSwitch)).toBeVisible()
    await expect(pane).toBeVisible()
    await expect(detailPanel.locator(mainPaneSelectors.toolbar)).toBeHidden()
    const modalClose = page.locator('[data-testid="close-detail"]')
    await expect(modalClose).toBeVisible()
    await expect(page.locator(sidePaneSelectors.close)).toBeVisible()
    await page.locator(sidePaneSelectors.backToTicket).click()
    await expect(pane).toBeHidden()
    await expect(detailPanel.locator(mainPaneSelectors.toolbar)).toBeVisible()
    await expect(page.locator(sidePaneSelectors.pill)).toHaveCount(0)
    await page.locator(sidePaneSelectors.referenceSwitch).click()
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')
    await page.keyboard.press('Escape')
    await expect(pane).toBeHidden()
    await expect(page.locator(sidePaneSelectors.pill)).toBeVisible()
    await expect(modalClose).toBeVisible()
    await detailPanel.locator('a.smart-link[data-link-type="document"]').first().click()
    await expect(pane).toBeVisible()
  })

  test('@MDT-248 divider_resizes_columns_within_range (UAT r2)', async ({ page, e2eContext }) => {
    const ctx = await setupChainedDocs(e2eContext, 'MDT-001')
    const detailPanel = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()

    const column = page.locator('.ticket-viewer-content')
    const body = page.locator('.ticket-viewer-body--split')
    const divider = page.locator(sidePaneSelectors.divider)
    await expect(divider).toBeVisible()

    // The complete card (header + body) fits within the framed viewport.
    const cardBox = await detailPanel.boundingBox()
    const bodyBox = await body.boundingBox()
    expect(cardBox!.height).toBeGreaterThan(page.viewportSize()!.height - 48)
    expect(cardBox!.y + cardBox!.height).toBeLessThanOrEqual(page.viewportSize()!.height)
    expect(bodyBox!.height).toBeLessThan(cardBox!.height)

    // The modal width transition (xl -> split) must settle before measuring
    const stableColumnWidth = async (): Promise<number> => {
      let previous = -1
      for (let i = 0; i < 40; i++) {
        const width = Math.round((await column.boundingBox())!.width)
        if (width === previous && width > 0)
          return width
        previous = width
        await page.waitForTimeout(50)
      }
      throw new Error('column width never settled')
    }

    // Pointer drag widens the ticket column
    const w1 = await stableColumnWidth()
    const mainToolbar = await page.locator(mainPaneSelectors.toolbar).boundingBox()
    const referenceToolbar = await page.locator(sidePaneSelectors.header).boundingBox()
    const d1 = await divider.boundingBox()
    // The generous resize target overlaps both panes: only the 1px rule
    // separates their aligned toolbar borders, as in the design reference.
    expect(referenceToolbar!.x - (mainToolbar!.x + mainToolbar!.width)).toBeCloseTo(1, 1)
    expect(referenceToolbar!.y + referenceToolbar!.height).toBeCloseTo(mainToolbar!.y + mainToolbar!.height, 1)
    expect(d1!.width).toBe(9)
    expect(d1!.x + d1!.width / 2).toBeCloseTo(mainToolbar!.x + mainToolbar!.width + 0.5, 1)
    await page.mouse.move(d1!.x + d1!.width / 2, d1!.y + 60)
    await page.mouse.down()
    await page.mouse.move(d1!.x + d1!.width / 2 + 240, d1!.y + 60, { steps: 4 })
    await page.mouse.up()
    const w2 = (await column.boundingBox())!.width
    expect(w2 - w1).toBeGreaterThan(180)
    expect(w2 - w1).toBeLessThan(300)

    // Extreme drag clamps: the pane keeps its minimum (340px)
    const d2 = await divider.boundingBox()
    await page.mouse.move(d2!.x + d2!.width / 2, d2!.y + 60)
    await page.mouse.down()
    await page.mouse.move(d2!.x + d2!.width / 2 + 2000, d2!.y + 60, { steps: 4 })
    await page.mouse.up()
    const bodyWidth = (await body.boundingBox())!.width
    const w3 = (await column.boundingBox())!.width
    expect(w3).toBeLessThanOrEqual(bodyWidth - 340 - 9 + 2)

    // Double-click resets to the default measure
    await divider.dblclick()
    const w4 = await stableColumnWidth()
    expect(Math.abs(w4 - w1)).toBeLessThan(2)

    // Keyboard: ±32px per arrow press
    await divider.focus()
    await page.keyboard.press('ArrowRight')
    const w5 = (await column.boundingBox())!.width
    expect(Math.round(w5 - w4)).toBe(32)

    // Persisted (UAT r3): the wall position survives closing and reopening
    // the ticket modal, restored from localStorage as a percent of the body.
    expect(await page.evaluate(() => localStorage.getItem('mdt-settings-ticket-side-pane-split-ratio'))).not.toBeNull()
    await page.keyboard.press('Escape') // hide pane
    await page.keyboard.press('Escape') // close modal
    const reopened = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)
    await reopened.locator('a.smart-link[data-link-type="document"]').click()
    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()
    const w6 = await stableColumnWidth()
    expect(Math.abs(w6 - w5)).toBeLessThan(6)
  })

  test('@MDT-248 pane_failure_toast_and_empty_state (Edge-2, UAT r4)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]

    // deep-dive is rendered by the pane in documents mode, where ../ resolves
    // against the project root — designs/ is unindexed, so the link stays
    // clickable and the pane fetch is what fails (the dangling-link case).
    createProjectDocs(scenario.projectDir, {
      'side-doc-guide.md': '# Guide\n\nSee the [deep dive](deep-dive.md).',
      'deep-dive.md': '# Deep dive\n\nBody.\n\nA [missing doc](../designs/nope.md).',
    })
    // Ticket-prose links are pinned to the docs/ world by the resolver's
    // tickets-area escape rule, so the subdoc targets an unindexed directory
    // under docs/ — clickable, and the fetch 404s.
    createSubDocFiles(scenario.projectDir, ticketCode, {
      'architecture.md': '# Architecture\n\nStart from the [guide](../../side-doc-guide.md) or the [missing doc](../../missing-dir/nope.md).',
    })

    const detailPanel = await openSubdocWithGuideLink(page, scenario.projectCode, ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').first().click() // guide
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')

    // Retained case: navigate to deep-dive, then to the broken target —
    // toast reports it, the previous document stays, no inline alert
    await pane.locator('a.smart-link[data-link-type="document"]').first().click() // deep dive
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Deep dive')
    await pane.locator('a.smart-link[data-link-type="document"]').first().click() // missing (deep-dive's only link)
    const toast = page.locator('[data-sonner-toast]')
    await expect(toast.first()).toContainText('designs/nope.md')
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Deep dive')
    expect(await pane.locator('[role="alert"]').count()).toBe(0)

    // First-open case: discard, then open the broken target directly —
    // the pane shows the inline empty error state naming the path
    await page.locator(sidePaneSelectors.close).click()
    await detailPanel.locator('a.smart-link[data-link-type="document"]').nth(1).click() // missing
    await expect(pane).toBeVisible()
    await expect(page.getByTestId('ticket-side-pane-error-path')).toHaveText('docs/missing-dir/nope.md')
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Nope')
  })

  test('@MDT-248 pane_compact_header_history (UAT r5, nav-in-header since r12)', async ({ page, e2eContext }) => {
    const ctx = await setupChainedDocs(e2eContext, 'MDT-001')
    const detailPanel = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()

    // Single-row header: title leading, mono path + copy control trailing
    const header = pane.locator(sidePaneSelectors.header)
    await expect(header.locator(sidePaneSelectors.path)).toBeVisible()

    // UAT r12 — the reader header spans the whole card ABOVE the pane
    // toolbar; both stay pinned while content scrolls beneath. Polled until
    // the modal entry and pane reveal transitions settle (mid-animation
    // rects are fractional).
    const readerHeader = page.locator('.reader-header')
    await expect.poll(async () => {
      const [r, ph] = await Promise.all([readerHeader.boundingBox(), header.boundingBox()])
      if (!r || !ph)
        return Number.NaN
      return ph.y - (r.y + r.height)
    }).toBeGreaterThanOrEqual(-2)

    const copy = header.locator('[data-testid="copy-path-btn"]')
    await expect(copy).toBeVisible()
    expect(await copy.getAttribute('title')).toContain('side-doc-guide.md')

    // Copy puts the pane path on the clipboard
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await copy.click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('docs/side-doc-guide.md')

    // History lives IN the header row since TASK-12a (floating chip
    // superseded): grouped controls beside the title, never over the body.
    const nav = page.locator(sidePaneSelectors.nav)
    await expect(nav).toBeVisible()
    expect(await nav.getAttribute('role')).toBe('group')
    const headerBox = await header.boundingBox()
    const navBox = await nav.boundingBox()
    expect(headerBox).not.toBeNull()
    expect(navBox).not.toBeNull()
    expect(headerBox!.y).toBeLessThanOrEqual(navBox!.y)
    expect(await nav.evaluate(el => getComputedStyle(el).position)).not.toBe('absolute')

    // Back/forward still work from the chip: guide → deep dive → back
    await pane.locator('a.smart-link[data-link-type="document"]').first().click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Deep dive')
    await page.locator(sidePaneSelectors.back).click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')
  })

  test('@MDT-248 pane_history_context_menu_jumps (BR-1.11)', async ({ page, e2eContext }) => {
    const ctx = await setupChainedDocs(e2eContext, 'MDT-001')
    const detailPanel = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')

    // Two documents deep: history = [guide, deep dive]
    await pane.locator('a.smart-link[data-link-type="document"]').first().click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Deep dive')

    // Right-click back → the past stack as menu rows (title / file path)
    await page.locator(sidePaneSelectors.back).click({ button: 'right' })
    const menu = page.locator(sidePaneSelectors.menu)
    await expect(menu).toBeVisible()
    const items = menu.locator(sidePaneSelectors.menuItem)
    await expect(items).toHaveCount(1)
    await expect(items.first()).toContainText('Guide')
    await expect(items.first()).toContainText('docs/side-doc-guide.md')

    // Jumping keeps the stack intact: at guide, forward is enabled
    await items.first().click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')
    await expect(page.locator(sidePaneSelectors.forward)).toBeEnabled()
    await expect(page.locator(sidePaneSelectors.back)).toBeDisabled()

    // One Escape closes the menu only — the pane stays visible (UAT r8)
    await page.locator(sidePaneSelectors.forward).click({ button: 'right' })
    await expect(page.locator(sidePaneSelectors.menu)).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.locator(sidePaneSelectors.menu)).toBeHidden()
    await expect(pane).toBeVisible()

    // UAT r10 — clicking outside the open menu (in the document area) closes
    // ONLY the menu. Radix disables page pointer events while the menu is
    // open, so the dismissing click targets <html> — the modal must not read
    // that as an overlay click. Real input event, far right of the pane (the
    // menu anchors near the chip on the left and extends right).
    // (forward, not back: at stack index 0 back is disabled and menu-less.)
    await page.locator(sidePaneSelectors.forward).click({ button: 'right' })
    await expect(page.locator(sidePaneSelectors.menu)).toBeVisible()
    const prose = pane.locator('[data-testid="ticket-side-pane-scroll"] p').first()
    const [proseBox, paneBox] = await Promise.all([prose.boundingBox(), pane.boundingBox()])
    expect(proseBox).not.toBeNull()
    expect(paneBox).not.toBeNull()
    await page.mouse.click(paneBox!.x + paneBox!.width - 30, proseBox!.y + Math.min(proseBox!.height / 2, 8))
    // The locked contract is the FIX: the dismissing click (which targets
    // <html> under Radix's pointer-events:none page) must not close the modal.
    // Radix's own dismissal of its menu is flaky under parallel workers — if
    // the click didn't close it, the r8-locked menu-only Escape does; when the
    // click did, no Escape is sent (it would tuck the pane instead).
    await expect(page.locator(ticketSelectors.detailPanel)).toBeVisible()
    await expect(pane).toBeVisible()
    await page.waitForTimeout(300)
    if (await page.locator(sidePaneSelectors.menu).count() > 0) {
      await page.keyboard.press('Escape')
      await expect(page.locator(sidePaneSelectors.menu)).toBeHidden()
    }
    await expect(pane).toBeVisible()
  })

  test('@MDT-248 modal_close_keeps_per_ticket_reading_snapshot (Edge-5, UAT r7)', async ({ page, e2eContext }) => {
    const ctx = await setupChainedDocs(e2eContext, 'MDT-001')
    const detailPanel = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    // Two documents deep so the restored history is observable
    await pane.locator('a.smart-link[data-link-type="document"]').first().click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Deep dive')

    // Close the modal — the reading context survives as a per-ticket snapshot
    await page.locator('[data-testid="close-detail"]').click()
    await expect(detailPanel).toBeHidden()

    await openTicketDetail(page, ctx.ticketCode)
    // Restored HIDDEN: the pill names the document, the pane stays tucked
    const pill = page.locator(sidePaneSelectors.pill)
    await expect(pill).toBeVisible()
    await expect(pill).toContainText('Deep dive')
    await expect(pane).toBeHidden()
    await expect(page.locator(ticketSelectors.detailPanel)).toBeVisible()

    // Reveal: the document and its history are back
    await pill.click()
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Deep dive')
    await page.locator(sidePaneSelectors.back).click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')

    // × discards the session AND its snapshot: reopen starts clean
    await page.locator(sidePaneSelectors.close).click()
    await expect(pill).toBeHidden()
    await page.locator('[data-testid="close-detail"]').click()
    await expect(page.locator(ticketSelectors.detailPanel)).toBeHidden()
    await openTicketDetail(page, ctx.ticketCode)
    await expect(pill).toBeHidden()
    await expect(pane).toBeHidden()
  })

  test('@MDT-248 ticket_file_ref_routes_to_ticket_view (UAT r9)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]
    const siblingCode = scenario.crCodes[1]

    // A design-surface doc referencing ticket files root-style — the UAT r9
    // report: these resolved into the source dir (docs/design/docs/CRs/…),
    // opened a dead documents target in the pane, and spammed failure toasts.
    const designDir = path.join(scenario.projectDir, 'docs', 'design')
    fs.mkdirSync(designDir, { recursive: true })
    fs.writeFileSync(
      path.join(designDir, 'surface.md'),
      `# Surface\n\nRelated ticket: \`docs/CRs/${siblingCode}.md\`.`,
      'utf8',
    )
    createSubDocFiles(scenario.projectDir, ticketCode, {
      'architecture.md': `# Architecture\n\nSee [the surface doc](../../design/surface.md).`,
    })

    const detailPanel = await openSubdocWithGuideLink(page, scenario.projectCode, ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').first().click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Surface')

    // Ordinary ticket following stays in reference and joins its history.
    const originalUrl = page.url()
    const ticketRef = pane.locator('a.smart-link[data-link-type="ticket"]').first()
    await expect(ticketRef).toBeVisible()
    await ticketRef.click()
    await expect(pane.locator(sidePaneSelectors.path)).toContainText(siblingCode)
    await expect(pane.locator(sidePaneSelectors.header)).toContainText(siblingCode)
    await expect(page).toHaveURL(originalUrl)
    await expect(page.locator(ticketSelectors.title)).toContainText(ticketCode)
    await pane.locator(sidePaneSelectors.back).click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Surface')
    await pane.locator(sidePaneSelectors.forward).click()
    await expect(pane.locator(sidePaneSelectors.path)).toContainText(siblingCode)
  })

  test('@MDT-248 project_switch_restores_own_reference_history (BR-1.7, BR-1.19, UAT r12)', async ({ page, e2eContext }) => {
    const mixedSourceReads: string[] = []
    page.on('request', (request) => {
      const match = new URL(request.url()).pathname.match(/\/api\/projects\/([^/]+)\/crs\/([A-Z]+-\d+)/)
      if (match && match[1].toUpperCase() !== match[2].split('-')[0]) mixedSourceReads.push(match[0])
    })
    // Two projects with an identically named repo document but distinct content.
    // The switch driver is the global ticket search from the board (the
    // sanctioned search entry); the hook-level live-switch semantics (viewer
    // mounted, projects swapped in place) are unit-owned in reader-uat.test.tsx.
    // Known issue: quick search launched OVER an open ticket modal drops its
    // own 200 response (separate defect, not this slice).
    const projectA = await buildScenario(e2eContext.projectFactory, 'simple')
    const projectB = await buildScenario(e2eContext.projectFactory, 'simple')
    const codeA = projectA.crCodes[0]
    const codeB = projectB.crCodes[0]

    createProjectDocs(projectA.projectDir, {
      'shared-name.md': '# Shared Guide A\n\nA-side body.\n\nContinue to the [detail](alpha-detail.md).',
      'alpha-detail.md': `# Alpha Detail A\n\n${filler(20)}`,
    })
    createSubDocFiles(projectA.projectDir, codeA, {
      'architecture.md': '# Architecture A\n\nStart from the [shared guide](../../shared-name.md).',
    })
    createProjectDocs(projectB.projectDir, {
      'shared-name.md': '# Shared Guide B\n\nB-side body.',
    })
    createSubDocFiles(projectB.projectDir, codeB, {
      'architecture.md': '# Architecture B\n\nStart from the [shared guide](../../shared-name.md).',
    })

    // Project A: build a two-document reference history
    const detailA = await openSubdocWithGuideLink(page, projectA.projectCode, codeA)
    await detailA.locator('a.smart-link[data-link-type="document"]').click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Shared Guide A')
    await pane.locator('a.smart-link[data-link-type="document"]').first().click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Alpha Detail A')

    // Live switch to project B through global search over the open viewer —
    // the hook partitions sessions by project while the viewer stays mounted
    await switchProjectViaSearch(page, codeB, projectB.projectCode)

    // B has no session of its own: the pane and pill are gone entirely —
    // no A document, history or title survives into B's context
    await expect(pane).toBeHidden()
    await expect(page.locator(sidePaneSelectors.pill)).toHaveCount(0)

    // B builds its own history over the identically named document
    const detailB = page.locator(ticketSelectors.detailPanel)
    await openTicketDocument(detailB, 'architecture')
    await detailB.locator('a.smart-link[data-link-type="document"]').click()
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Shared Guide B')

    // Switch back to A: A's own session returns in place — never B's content
    await switchProjectViaSearch(page, codeA, projectA.projectCode)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Alpha Detail A')
    await expect(page.locator(sidePaneSelectors.back)).toBeEnabled()
    await page.locator(sidePaneSelectors.back).click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Shared Guide A')

    // Close/reopen the viewer: A's session restores hidden (pill affordance)
    await page.keyboard.press('Escape') // tuck pane
    await page.keyboard.press('Escape') // close viewer
    await expect(page.locator(ticketSelectors.detailPanel)).toBeHidden()
    await openTicketDetail(page, codeA)
    const pill = page.locator(sidePaneSelectors.pill)
    await expect(pill).toBeVisible()
    await expect(pill).toContainText('Shared Guide A')
    await pill.click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Shared Guide A')
    await expect(page.locator(sidePaneSelectors.forward)).toBeEnabled()
    expect(mixedSourceReads).toEqual([])
  })

  test('@MDT-248 legacy_history_is_ignored_and_capped (BR-1.19, UAT r12)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]
    createProjectDocs(scenario.projectDir, { 'fresh-doc.md': '# Fresh Doc\n\nFresh body.' })
    createSubDocFiles(scenario.projectDir, ticketCode, {
      'architecture.md': '# Architecture\n\nOpen the [fresh doc](../../fresh-doc.md).',
    })

    // Pre-seed a valid legacy r7 snapshot AND a 51-entry r12 session
    const legacySnapshots = JSON.stringify([{
      projectId: scenario.projectCode,
      ticketKey: ticketCode,
      hist: ['docs/legacy-leak.md'],
      hi: 0,
      scrolls: { 'docs/legacy-leak.md': 10 },
      titles: { 'docs/legacy-leak.md': 'Legacy Leak' },
      updatedAt: 1,
    }])
    const seededHist = Array.from({ length: 51 }, (_, i) => `docs/d-${String(i).padStart(2, '0')}.md`)
    const modernStore = JSON.stringify({
      version: 2,
      projects: { [scenario.projectCode]: { hist: seededHist, hi: 50, scrolls: {}, titles: {}, updatedAt: 1 } },
    })
    await page.addInitScript(([legacy, modern]) => {
      localStorage.setItem('mdt-settings-ticket-side-pane-sessions', legacy as string)
      localStorage.setItem('mdt-settings-side-pane-reference-sessions-v2', modern as string)
    }, [legacySnapshots, modernStore])

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticketCode)

    // The legacy snapshot is never adopted: the restored session is the
    // seeded r12 one, hidden, with no legacy path or title anywhere
    const pill = page.locator(sidePaneSelectors.pill)
    await expect(pill).toBeVisible()
    await expect(pill).not.toContainText('Legacy Leak')

    // One more reference pushes the project over the cap: save evicts oldest
    const detailPanel = page.locator(ticketSelectors.detailPanel)
    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await detailPanel.page().locator(mainPaneSelectors.pickerSearch).fill('architecture')
    await detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="architecture"] button.ticket-doc-picker__file`).first().click()
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Fresh Doc')

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('mdt-settings-side-pane-reference-sessions-v2') ?? '{}')) as {
      projects: Record<string, { hist: string[], hi: number }>
    }
    const session = stored.projects[scenario.projectCode]
    expect(session).toBeTruthy()
    expect(session.hist).toHaveLength(50)
    expect(session.hist).not.toContain('docs/legacy-leak.md')
    expect(session.hist[0]).toBe('docs/d-02.md') // two oldest evicted (51+1 -> 50)
    expect(session.hist.at(-1)).toBe('docs/fresh-doc.md')
    expect(session.hi).toBe(49)
  })

  test('@MDT-248 escape_with_pane_hidden_closes_modal (BR-1.10)', async ({ page, e2eContext }) => {
    const ctx = await setupChainedDocs(e2eContext, 'MDT-001')
    const detailPanel = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(page.locator(sidePaneSelectors.pill)).toBeVisible()

    await page.keyboard.press('Escape')

    await expect(page.locator(ticketSelectors.detailPanel)).toBeHidden()
  })

  test('@MDT-248 ticket_document_picker_opens_beside (BR-1.13, UAT r12)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]
    createProjectDocs(scenario.projectDir, { 'side-doc-guide.md': '# Guide\n\nGuide body.' })
    createSubDocFiles(scenario.projectDir, ticketCode, {
      'architecture.md': '# Architecture\n\nSee the [guide](../../side-doc-guide.md).',
      'review.md': '# Review\n\nReview body.',
      'notes/meeting.md': '# Meeting\n\nMeeting notes body.',
    })

    const detailPanel = await openSubdocWithGuideLink(page, scenario.projectCode, ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')

    // Open the picker from the main toolbar trigger (title + chevron)
    const trigger = detailPanel.locator(mainPaneSelectors.pickerTrigger)
    await expect(detailPanel.locator('[data-testid="main-doc-navigation"] [aria-current="page"]')).toContainText('Architecture')
    await trigger.click()
    const search = detailPanel.page().locator(mainPaneSelectors.pickerSearch)
    await expect(search).toBeVisible()

    // Tree shows Main + subdocs; the displayed docs are labelled by identity
    const rows = detailPanel.page().locator(mainPaneSelectors.pickerRow)
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="main"]`)).toHaveCount(1)
    const archTag = detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="architecture"] .ticket-doc-picker__tag`)
    await expect(archTag).toHaveText('Main pane')
    const guideTag = detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="review"] .ticket-doc-picker__tag`)
    // review is not displayed yet: no tag; guide is beside — but guide is a
    // repo doc, not a picker row. Only the beside-slot of the CURRENT
    // reference (none yet) would be tagged.
    await expect(guideTag).toHaveCount(0)

    // A singleton folder is directly actionable and retains its ancestry.
    const folderRow = detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-name="notes"] button`)
    await expect(folderRow).toHaveCount(0)
    const meeting = detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="notes/meeting"]`)
    await expect(meeting.locator('.ticket-doc-picker__file')).toBeVisible()
    await expect(meeting).toContainText('Notes / Meeting')

    // No-results state with a clear action
    await search.fill('zzz-nothing')
    await expect(detailPanel.page().locator(mainPaneSelectors.pickerEmpty)).toContainText('No matching documents')
    await detailPanel.page().locator(`${mainPaneSelectors.pickerEmpty} button`).click()
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="review"]`)).toHaveCount(1)

    // Open beside: review replaces the reference; main stays architecture
    await search.fill('review')
    await detailPanel.page().locator(`${mainPaneSelectors.pickerBeside}[data-doc-name="review"]`).click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Review')
    await expect(detailPanel.locator('[data-testid="main-doc-navigation"] [aria-current="page"]')).toContainText('Architecture')
    await expect(detailPanel).toBeVisible()

    // Beside tag now marks the displayed reference; pane Back returns to Guide
    await trigger.click()
    await expect(detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="review"] .ticket-doc-picker__tag`)).toHaveText('Beside')
    await page.keyboard.press('Escape') // close picker only
    await expect(detailPanel.page().locator(mainPaneSelectors.pickerPanel)).toHaveCount(0)
    await page.locator(sidePaneSelectors.back).click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')
  })

  test('@MDT-248 main_history_restores_ticket_document (BR-1.14, UAT r12)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const codeA = scenario.crCodes[0]
    const codeB = scenario.crCodes[1]
    createProjectDocs(scenario.projectDir, { 'side-doc-guide.md': '# Guide\n\nGuide body.' })
    createSubDocFiles(scenario.projectDir, codeA, {
      'requirements.md': [
        '# Requirements',
        '',
        `Sibling ticket: [${codeB}](../${codeB}.md)`,
        '',
        filler(30),
      ].join('\n'),
      'architecture.md': '# Architecture\n\nA-side architecture body.',
    })
    createSubDocFiles(scenario.projectDir, codeB, {
      'architecture.md': '# Architecture\n\nB-side architecture body.',
    })

    // Main: A/Main -> picker -> A/requirements; open a reference beside it
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, codeA)
    const detailPanel = page.locator(ticketSelectors.detailPanel)
    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await detailPanel.page().locator(mainPaneSelectors.pickerSearch).fill('requirements')
    await detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="requirements"] button.ticket-doc-picker__file`).first().click()

    // Open a reference beside (picker beside action) so the journey runs in
    // split mode with a reference that must stay untouched throughout
    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await detailPanel.page().locator(mainPaneSelectors.pickerSearch).fill('architecture')
    await detailPanel.page().locator(`${mainPaneSelectors.pickerBeside}[data-doc-name="architecture"]`).click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Architecture')

    // Scroll main (split: the column content region is the scroller). The
    // set is polled until it HOLDS — under markdown async rendering a plain
    // set can be clamped back before the next step reads it (r1 pattern).
    const scroller = page.locator(subdocSelectors.content)
    await expect.poll(() => scroller.evaluate((el) => {
      el.scrollTop = 300
      return el.scrollTop
    })).toBe(300)

    // Hop to B (same project, ticket link). Scroll + click run in ONE JS task:
    // background refreshes can clamp the scroller between steps otherwise.
    await page.evaluate(() => {
      const scrollerEl = document.querySelector<HTMLElement>('[data-testid="subdoc-content"]')
      if (scrollerEl) {
        scrollerEl.scrollTop = 300
      }
      const link = document.querySelector<HTMLAnchorElement>('a.smart-link[data-link-type="ticket"]')
      link?.click()
    })
    await expect(page).toHaveURL(new RegExp(`/ticket/${codeB}`))
    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await detailPanel.page().locator(mainPaneSelectors.pickerSearch).fill('architecture')
    await detailPanel.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="architecture"] button.ticket-doc-picker__file`).first().click()
    await expect(detailPanel.locator('[data-testid=\"main-doc-shortcuts\"] [aria-current=\"page\"]')).toContainText('Architecture')

    // Back: B/architecture -> B/Main -> A/requirements (scroll restored)
    await page.locator(mainPaneSelectors.back).click()
    await expect(detailPanel.locator('[data-testid=\"main-doc-shortcuts\"] [aria-current=\"page\"]')).toContainText('Main')
    await page.locator(mainPaneSelectors.back).click()
    await expect(detailPanel.locator('[data-testid=\"main-doc-shortcuts\"] [aria-current=\"page\"]')).toContainText('Requirements', { timeout: 15000 })
    await expect.poll(() => scroller.evaluate(el => el.scrollTop)).toBeGreaterThan(200)

    // Forward replays B/Main; the reference pane stayed untouched throughout
    await page.locator(mainPaneSelectors.forward).click()
    await expect(detailPanel.locator('[data-testid=\"main-doc-shortcuts\"] [aria-current=\"page\"]')).toContainText('Main')
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Architecture')

    // Main history belongs to this viewer-open; reference sessions persist.
    await page.keyboard.press('Escape')
    await page.keyboard.press('Escape')
    await openTicketDetail(page, codeA)
    await expect(page.locator(mainPaneSelectors.back)).toBeDisabled()
    await expect(page.locator(mainPaneSelectors.forward)).toBeDisabled()
  })

  test('@MDT-248 compact_headers_preserve_document_identity (BR-1.15, UAT r12)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const codeA = scenario.crCodes[0]
    const codeB = scenario.crCodes[1]
    createSubDocFiles(scenario.projectDir, codeA, {
      'architecture.md': `# Architecture\n\nSibling ticket: [${codeB}](../${codeB}.md)`,
    })
    createSubDocFiles(scenario.projectDir, codeB, {
      'implementation.md': '# Implementation\n\nB-side implementation body.',
    })

    // Compare A/architecture, then explicitly open B beside (left).
    // The reference remains A/architecture while main adopts B's identity.
    const detailPanel = await openSubdocWithGuideLink(page, scenario.projectCode, codeA)
    void detailPanel
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, codeA)
    const detail = page.locator(ticketSelectors.detailPanel)
    await detail.locator(mainPaneSelectors.pickerTrigger).click()
    await detail.page().locator(mainPaneSelectors.pickerSearch).fill('architecture')
    await detail.page().locator(`${mainPaneSelectors.pickerBeside}[data-doc-name="architecture"]`).click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Architecture')

    await pane.locator('a.smart-link[data-link-type="ticket"]').first().hover()
    await pane.getByRole('button', { name: `Open ${codeB} beside`, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`/ticket/${codeB}`))
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Architecture')

    // Both toolbars stay visible below the shared reader header; identity is
    // spelled out: pane provenance carries A's key, H1 carries B's identity
    await expect(detail.locator(mainPaneSelectors.toolbar)).toBeVisible()
    const paneHeader = pane.locator(sidePaneSelectors.header)
    await expect(paneHeader).toBeVisible()
    await expect(page.locator(sidePaneSelectors.path)).toContainText(codeA)
    await expect(detail.locator('[data-testid="ticket-title"]')).toContainText(codeB)

    // Copy path on BOTH panes names the actual displayed sources
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await paneHeader.locator('[data-testid="copy-path-btn"]').click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`docs/CRs/${codeA}/architecture.md`)
    await detail.locator(mainPaneSelectors.toolbar).locator('[data-testid="copy-path-btn"]').click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toMatch(new RegExp(`^docs/CRs/${codeB}\\S*\\.md$`))
  })

  test('@MDT-248 ticket_details_preference_survives_navigation (BR-1.16, UAT r12)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const codeA = scenario.crCodes[0]
    const codeB = scenario.crCodes[1]
    createSubDocFiles(scenario.projectDir, codeA, {
      'architecture.md': `# Architecture\n\nSibling ticket: [${codeB}](../${codeB}.md)`,
    })

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, codeA)
    const detail = page.locator(ticketSelectors.detailPanel)
    const toggle = detail.locator('[data-testid="reader-details-toggle"]')

    // Default collapsed: no badge row
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(detail.locator('[data-testid="reader-details-row"]')).toHaveCount(0)

    // Expand: badge row appears with the ticket's status badge
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    const detailsRow = detail.locator('[data-testid="reader-details-row"]')
    await expect(detailsRow).toBeVisible()
    await expect(detailsRow.locator('[data-testid="ticket-status"]')).toBeVisible()

    // Open the architecture subdoc (its prose links the sibling ticket)
    await detail.locator(mainPaneSelectors.pickerTrigger).click()
    await detail.page().locator(mainPaneSelectors.pickerSearch).fill('architecture')
    await detail.page().locator(`${mainPaneSelectors.pickerRow}[data-doc-path="architecture"] button.ticket-doc-picker__file`).first().click()

    // Same-project ticket hop keeps the expanded row (device-wide, not per ticket)
    await detail.locator('a.smart-link[data-link-type="ticket"]').first().click()
    await expect(page).toHaveURL(new RegExp(`/ticket/${codeB}`))
    await expect(detail.locator(ticketSelectors.title)).toContainText(codeB)
    await expect(detail.locator('[data-testid="reader-details-row"]')).toBeVisible()

    // Viewer close/reopen keeps the expanded choice
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(new RegExp(`/prj/${scenario.projectCode}$`))
    await expect(detail).toBeHidden()
    await openTicketDetail(page, codeB)
    await expect(detail.locator('[data-testid="reader-details-row"]')).toBeVisible()

    // Collapse persists the same way
    await detail.locator('[data-testid="reader-details-toggle"]').click()
    await expect(detail.locator('[data-testid="reader-details-row"]')).toHaveCount(0)
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(new RegExp(`/prj/${scenario.projectCode}$`))
    await expect(detail).toBeHidden()
    await openTicketDetail(page, codeB)
    await expect(detail.locator('[data-testid="reader-details-row"]')).toHaveCount(0)
  })

  test('@MDT-248 reader_fullscreen_restores_layout (BR-1.18, UAT r12)', async ({ page, e2eContext }) => {
    page.on('console', m => { if (m.text().includes('[ZZ-pane]')) console.log('PA-LOG:', m.text().slice(0, 110)) })
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]
    createProjectDocs(scenario.projectDir, { 'side-doc-guide.md': '# Guide\n\nGuide body.' })
    createSubDocFiles(scenario.projectDir, ticketCode, {
      'architecture.md': `# Architecture\n\nSee the [guide](../../side-doc-guide.md).\n\n${filler(30)}`,
    })

    const detailPanel = await openSubdocWithGuideLink(page, scenario.projectCode, ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')

    // Give BOTH panes the filler doc so each has real scroll range: open
    // architecture beside (replaces the short Guide on the right)
    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await detailPanel.page().locator(mainPaneSelectors.pickerSearch).fill('architecture')
    await detailPanel.page().locator(`${mainPaneSelectors.pickerBeside}[data-doc-name="architecture"]`).click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Architecture')

    // Independent reading positions: main 300, pane 200
    const scroller = page.locator(subdocSelectors.content)
    await expect.poll(() => scroller.evaluate((el) => {
      el.scrollTop = 300
      return el.scrollTop
    })).toBe(300)
    const paneScroll = page.locator(sidePaneSelectors.scroll)
    await expect.poll(() => paneScroll.evaluate((el) => {
      el.scrollTop = 200
      return el.scrollTop
    })).toBe(200)

    const modalContent = page.locator('.ticket-detail-modal')
    const vp = page.viewportSize()!
    const toggle = detailPanel.locator('[data-testid="reader-fullscreen-toggle"]')
    const expectHeaderControlsSeparated = async () => {
      await expect.poll(async () => {
        const closeBox = await page.locator('[data-testid="close-detail"]').boundingBox()
        const fullscreenBox = await toggle.boundingBox()
        return closeBox && fullscreenBox ? closeBox.x - (fullscreenBox.x + fullscreenBox.width) : -1
      }).toBeGreaterThanOrEqual(4)
    }
    await expectHeaderControlsSeparated()

    // Fullscreen: the card fills the app viewport. Scroll + toggle in ONE
    // JS task so a late prose settle cannot clamp between the two steps.
    await page.evaluate(() => {
      const paneEl = document.querySelector<HTMLElement>('[data-testid="ticket-side-pane-scroll"]')
      if (paneEl) {
        paneEl.scrollTop = 200
      }
      const toggleEl = document.querySelector<HTMLElement>('[data-testid="reader-fullscreen-toggle"]')
      toggleEl?.click()
    })
    await expect.poll(() => paneScroll.evaluate(el => el.scrollTop)).toBeGreaterThan(150)
    await expect.poll(async () => {
      const box = await modalContent.boundingBox()
      return box ? Math.round(box.width) : 0
    }).toBeGreaterThan(vp.width - 8)
    await expectHeaderControlsSeparated()

    // Restore: framed layout returns with everything intact
    await page.evaluate(() => {
      const paneEl = document.querySelector<HTMLElement>('[data-testid="ticket-side-pane-scroll"]')
      if (paneEl) {
        paneEl.scrollTop = 200
      }
      const toggleEl = document.querySelector<HTMLElement>('[data-testid="reader-fullscreen-toggle"]')
      toggleEl?.click()
    })
    await expect.poll(async () => {
      const box = await modalContent.boundingBox()
      return box ? Math.round(box.width) : 9999
    }).toBeLessThanOrEqual(1560)
    await expectHeaderControlsSeparated()
    await expect.poll(() => scroller.evaluate(el => el.scrollTop)).toBeGreaterThan(200)
    await expect.poll(() => paneScroll.evaluate(el => el.scrollTop)).toBeGreaterThan(150)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Architecture')
    await expect(page.locator(mainPaneSelectors.forward)).toBeDisabled() // main history untouched (single entry)
    await page.locator(sidePaneSelectors.back).click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide') // pane history intact
  })

  test('@MDT-248 close_main_promotes_ticket_document (BR-1.17, UAT r12)', async ({ page, e2eContext }) => {
    page.on('console', m => { if (m.text().includes('[ZZ-')) console.log('PC-LOG:', m.text().slice(0, 110)) })
    page.on('console', m => { if (m.text().includes('[ZZ-')) console.log('PB-LOG:', m.text().slice(0, 140)) })
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const codeA = scenario.crCodes[0]
    const codeB = scenario.crCodes[1]
    createSubDocFiles(scenario.projectDir, codeA, {
      'requirements.md': `# Requirements\n\nSibling ticket: [${codeB}](../${codeB}.md)`,
    })
    createSubDocFiles(scenario.projectDir, codeB, {
      'architecture.md': `# Architecture B\n\nSibling ticket: [${codeA}](../${codeA}.md)\n\n${filler(20)}`,
    })

    // Reference: B/architecture beside (picker beside keeps main as-is); give
    // it its own scroll; then hop main to A via the pane's ticket link — the
    // reference stays put
    const detailPanel = await openSubdocWithGuideLink(page, scenario.projectCode, codeB)
    const pane = page.locator(sidePaneSelectors.pane)
    await detailPanel.locator(mainPaneSelectors.pickerTrigger).click()
    await detailPanel.page().locator(mainPaneSelectors.pickerSearch).fill('architecture')
    await detailPanel.page().locator(`${mainPaneSelectors.pickerBeside}[data-doc-name="architecture"]`).click()
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Architecture')
    await pane.locator('a.smart-link[data-link-type="ticket"]').first().hover()
    await pane.getByRole('button', { name: `Open ${codeA} beside`, exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`/ticket/${codeA}`))
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Architecture')
    // scroll AFTER the hop: the link click's scroll-into-view would undo it
    const referenceScroller = page.locator(sidePaneSelectors.scroll)
    await expect(referenceScroller).toContainText('Paragraph 20.')
    await expect.poll(() => referenceScroller.evaluate(el => { el.scrollTop = 120; return el.scrollTop })).toBe(120)

    // Close left pane: B/architecture is promoted into the main area
    await detailPanel.locator(mainPaneSelectors.toolbar).locator('[data-testid="main-pane-close"]').click()

    // Identity switches to B atomically; the pane and pill are consumed
    await expect(page).toHaveURL(new RegExp(`/ticket/${codeB}/architecture`))
    await expect(detailPanel.locator('[data-testid="ticket-title"]')).toContainText(codeB)
    await expect(pane).toBeHidden()
    await expect(page.locator(sidePaneSelectors.pill)).toHaveCount(0)

    // The promoted document's reading position survived (pane consumed →
    // single mode: the same internal main scroller remains active)
    const overlayScroller = detailPanel.locator(subdocSelectors.content)
    await expect.poll(() => overlayScroller.evaluate(el => el.scrollTop)).toBeGreaterThan(80)

    // Main Back returns to the previous main location (A)
    await page.locator(mainPaneSelectors.back).click()
    await expect(page).toHaveURL(new RegExp(`/ticket/${codeA}`))
    await expect(detailPanel.locator('[data-testid=\"main-doc-shortcuts\"] [aria-current=\"page\"]')).toContainText('Main')
  })

  test('@MDT-248 close_main_promotes_repository_document (BR-1.17, UAT r12)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]
    createProjectDocs(scenario.projectDir, { 'side-doc-guide.md': '# Guide\n\nGuide body.' })
    createSubDocFiles(scenario.projectDir, ticketCode, {
      'architecture.md': '# Architecture\n\nSee the [guide](../../side-doc-guide.md).',
    })

    const detailPanel = await openSubdocWithGuideLink(page, scenario.projectCode, ticketCode)
    await detailPanel.locator('a.smart-link[data-link-type="document"]').click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Guide')

    // Close left pane: the repository document becomes main in document mode
    await detailPanel.locator(mainPaneSelectors.toolbar).locator('[data-testid="main-pane-close"]').click()

    await expect(page).toHaveURL(new RegExp(`/prj/${scenario.projectCode}/read\\?doc=`))
    await expect(pane).toBeHidden()
    await expect(page.locator(sidePaneSelectors.pill)).toHaveCount(0)
    // Document identity replaces ticket identity: doc H1, doc path, no badges
    await expect(page.locator('[data-testid="reader-doc-title"]')).toHaveText('Guide')
    await expect(page.locator('[data-testid="reader-doc-path"]')).toHaveText('docs/side-doc-guide.md')
    await expect(page.locator('[data-testid="reader-details-toggle"]')).toHaveCount(0)
    await expect(page.locator('.reader-doc-main .prose--document')).toBeVisible()

    // Copy path names the promoted source
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    await page.locator(mainPaneSelectors.toolbar).locator('[data-testid="copy-path-btn"]').click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe('docs/side-doc-guide.md')

    // Main Back returns to the prior ticket URL in-session
    await page.locator(mainPaneSelectors.back).click()
    await expect(page).toHaveURL(new RegExp(`/ticket/${ticketCode}`))
    await expect(detailPanel.locator('[data-testid="ticket-title"]')).toContainText(ticketCode)
  })

  test('@MDT-248 repository_reader_route_entry_and_exit (BR-1.20, UAT r12)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticketCode = scenario.crCodes[0]
    createProjectDocs(scenario.projectDir, { 'side-doc-guide.md': '# Guide\n\nGuide body.' })

    // Direct entry: the reader opens document mode with one main document,
    // no reference, no restored history — Back disabled
    await page.goto(`/prj/${scenario.projectCode}/read?doc=${encodeURIComponent('docs/side-doc-guide.md')}`)
    await expect(page.locator('[data-testid="reader-doc-title"]')).toHaveText('Guide')
    await expect(page.locator(sidePaneSelectors.pane)).toHaveCount(0)
    await expect(page.locator(sidePaneSelectors.pill)).toHaveCount(0)
    await expect(page.locator(mainPaneSelectors.back)).toBeDisabled()

    // Reload keeps document mode
    await page.reload()
    await expect(page.locator('[data-testid="reader-doc-title"]')).toHaveText('Guide')
    await expect(page.locator(mainPaneSelectors.back)).toBeDisabled()

    // Existing Documents URLs keep opening the workspace — never the reader
    await page.goto(`/prj/${scenario.projectCode}/documents?file=${encodeURIComponent('docs/side-doc-guide.md')}`)
    await expect(page.locator('[data-testid="reader-doc-title"]')).toHaveCount(0)
    await expect(page.locator('.documents-view__layout').first()).toBeVisible()

    // Exit via reader entry: open the reader, then Close replaces the URL
    // with the source's Documents-view URL (no Back bounce into the reader)
    await page.goto(`/prj/${scenario.projectCode}/read?doc=${encodeURIComponent('docs/side-doc-guide.md')}`)
    await expect(page.locator('[data-testid="reader-doc-title"]')).toHaveText('Guide')
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(new RegExp(`/prj/${scenario.projectCode}/documents\\?file=`))
    await expect(page.locator('[data-testid="reader-doc-title"]')).toHaveCount(0)
  })

  test('@MDT-248 ticket_reference_opens_beside (BR-1.21, UAT r13)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const [a, b, c] = scenario.crCodes
    const rootFile = fs.readdirSync(path.join(scenario.projectDir, TICKETS_PATH))
      .find(name => name.startsWith(`${b}-`) && name.endsWith('.md'))!
    createSubDocFiles(scenario.projectDir, a, {
      'architecture.md': `# Architecture\n\nCompare [${b}](/prj/${scenario.projectCode}/ticket/${b}) and [${c}](/prj/${scenario.projectCode}/ticket/${c}).\n\n${filler(30)}`,
    })
    createSubDocFiles(scenario.projectDir, b, { 'notes/plan.md': '# Referenced plan\n\nB plan content.' })
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, a)
    const detail = page.locator(ticketSelectors.detailPanel)
    await openTicketDocument(detail, 'architecture')
    const mainUrl = page.url()
    const main = detail.locator(subdocSelectors.content)
    const openB = page.locator(`${mainPaneSelectors.ticketReferenceBeside}[data-ticket-key="${b}"]`).first()
    // Establish keyboard focus first: focusing an offscreen reference may scroll
    // it into view. The reading offset at activation is the preserved value.
    await openB.focus()
    await expect(main).toContainText('Paragraph 30.')
    await expect.poll(() => main.evaluate(el => { el.scrollTop = 160; return el.scrollTop })).toBe(160)
    const scroll = await main.evaluate(el => el.scrollTop)
    await page.keyboard.press('Enter')
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane).toBeVisible()
    await expect(page.locator(sidePaneSelectors.path)).toHaveText(`${TICKETS_PATH}/${rootFile}`)
    await expect(page).toHaveURL(mainUrl)
    await expect.poll(() => main.evaluate(el => el.scrollTop)).toBe(scroll)

    await page.locator('[data-testid="ref-doc-picker-trigger"]').click()
    await page.locator('[data-testid="ref-doc-picker-search"]').fill('notes/plan.md')
    const plan = page.locator('[data-testid="ref-doc-picker-row"][data-doc-name="plan"]')
    await expect(plan).toBeVisible()
    await plan.locator('button.ticket-doc-picker__file').click()
    await expect(page.locator(sidePaneSelectors.path)).toHaveText(`${TICKETS_PATH}/${b}/notes/plan.md`)
    await expect(page.locator(sidePaneSelectors.scroll)).toContainText('B plan content.')
    await page.locator('[data-testid="ref-doc-picker-trigger"]').click()
    await expect(page.locator('[data-testid="ref-doc-picker-row"][data-doc-name="plan"] .ticket-doc-picker__tag')).toHaveText('Beside')
    await page.locator('[data-testid="ref-doc-picker-row"][data-doc-path="main"] button.ticket-doc-picker__file').click()
    await expect(page.locator(sidePaneSelectors.path)).toHaveText(`${TICKETS_PATH}/${rootFile}`)

    const linkB = main.locator(`a[data-link-type="ticket"][href*="${b}"]`).first()
    await linkB.click({ button: 'right' })
    await page.getByRole('menuitem', { name: `Open ${b} beside` }).click()
    await expect(page).toHaveURL(mainUrl)
    await page.locator(`${mainPaneSelectors.ticketReferenceBeside}[data-ticket-key="${c}"]`).first().locator('..').hover()
    await page.locator(`${mainPaneSelectors.ticketReferenceBeside}[data-ticket-key="${c}"]`).first().click()
    await expect(page.locator(sidePaneSelectors.path)).toContainText(c)
    await page.locator(sidePaneSelectors.back).click()
    await expect(page.locator(sidePaneSelectors.path)).toHaveText(`${TICKETS_PATH}/${rootFile}`)
    await detail.locator('[data-testid="main-pane-close"]').click()
    await expect(page).toHaveURL(new RegExp(`/ticket/${b}$`))
    await expect(detail.locator('[data-testid="ticket-title"]')).toContainText(b)
    await expect(pane).toBeHidden()
    await page.locator(mainPaneSelectors.back).click()
    await expect(page).toHaveURL(mainUrl)
    await linkB.click()
    await expect(page).toHaveURL(new RegExp(`/ticket/${b}`))
  })

  test('@MDT-248 document_picker_search_and_keyboard (BR-1.13, UAT r13)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const code = scenario.crCodes[0]
    createSubDocFiles(scenario.projectDir, code, {
      'notes/plan.md': '# Deep plan\n\nNested source.',
      'other/plan.md': '# Other plan\n\nDifferent source.',
    })
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, code)
    const detail = page.locator(ticketSelectors.detailPanel)
    const trigger = detail.locator(mainPaneSelectors.pickerTrigger)
    await trigger.click()
    const search = page.locator(mainPaneSelectors.pickerSearch)
    await search.fill('notes/plan.md')
    await expect(page.locator(`${mainPaneSelectors.pickerRow}[data-doc-path="notes/plan"]`)).toBeVisible()
    await expect(page.locator(`${mainPaneSelectors.pickerRow}[data-doc-path="other"]`)).toHaveCount(0)
    await search.fill('')
    await search.press('ArrowDown')
    await expect(page.getByRole('treeitem').first()).toBeFocused()
    await page.keyboard.press('End')
    await page.keyboard.press('Home')
    await expect(page.getByRole('treeitem').first()).toBeFocused()
    await page.keyboard.press('Escape')
    await expect(page.locator(mainPaneSelectors.pickerPanel)).toHaveCount(0)
    await expect(trigger).toBeFocused()
    await expect(detail).toBeVisible()
    await trigger.click()
    await page.mouse.click(2, 2)
    await expect(page.locator(mainPaneSelectors.pickerPanel)).toHaveCount(0)
    await expect(detail).toBeVisible()
  })


  test('@MDT-248 ticket_reference_opens_beside from repository main (BR-1.21, UAT r13)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const code = scenario.crCodes[0]
    createProjectDocs(scenario.projectDir, { 'reference-entry.md': `# Entry guide\n\nSee [${code}](/prj/${scenario.projectCode}/ticket/${code}).` })
    const url = `/prj/${scenario.projectCode}/read?doc=${encodeURIComponent('docs/reference-entry.md')}`
    await page.goto(url)
    await expect(page.locator('[data-testid="reader-doc-title"]')).toHaveText('Entry guide')
    await page.locator(`${mainPaneSelectors.ticketReferenceBeside}[data-ticket-key="${code}"]`).locator('..').hover()
    await page.locator(`${mainPaneSelectors.ticketReferenceBeside}[data-ticket-key="${code}"]`).click()
    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()
    await expect(page.locator(sidePaneSelectors.path)).toContainText(code)
    await expect(page.locator('[data-testid="reader-doc-title"]')).toHaveText('Entry guide')
    await expect(page).toHaveURL(new RegExp('/read\\?doc='))
    await page.keyboard.press('Escape')
    await expect(page.locator(sidePaneSelectors.pill)).toBeVisible()
    await page.locator(sidePaneSelectors.pill).click()
    await expect(page.locator(sidePaneSelectors.pane)).toBeVisible()
  })


  test('@MDT-248 ticket_reference_outside_document_paths (.tickets, UAT r13)', async ({ page, e2eContext }) => {
    const project = await e2eContext.projectFactory.createProject('empty', {
      name: 'Separate ticket and document roots',
      ticketsPath: '.tickets',
      documentPaths: ['docs/site'],
    })
    const created = await e2eContext.projectFactory.createTestCR(project.key, {
      title: 'Private ticket storage', type: 'Feature Enhancement', content: 'Root ticket content remains readable beside main.',
    })
    expect(created.success).toBe(true)
    const code = created.crCode!
    const rootPath = `.tickets/${path.basename(created.filePath!)}`
    const subPath = `.tickets/${code}/pre-flight.md`
    fs.mkdirSync(path.join(project.path, '.tickets', code), { recursive: true })
    fs.writeFileSync(path.join(project.path, subPath), '# Pre-flight\n\nSubdocument outside documentPaths.', 'utf8')

    await page.goto(`/prj/${project.key}`)
    await waitForBoardReady(page)
    // The repository-document boundary stays enforced; ticket reads use their
    // own APIs rather than broadening documentPaths or relaxing the backend.
    const denied = await page.request.get(`/api/documents/content?projectId=${project.key}&filePath=${encodeURIComponent(rootPath)}`)
    expect(denied.status()).toBe(403)
    await openTicketDetail(page, code)
    const detail = page.locator(ticketSelectors.detailPanel)
    await detail.locator(mainPaneSelectors.pickerTrigger).click()
    const search = page.locator(mainPaneSelectors.pickerSearch)
    await expect(search).toBeFocused()
    await expect(search).toHaveCSS('box-shadow', 'none')
    await expect(search).toHaveCSS('outline-width', '1px')
    const beside = page.locator(`${mainPaneSelectors.pickerBeside}[data-doc-name="Main"]`)
    await expect(beside.locator('svg')).toHaveCSS('width', '16px')
    await expect(beside.locator('svg')).toHaveCSS('height', '16px')
    const mainMarker = page.locator(`${mainPaneSelectors.pickerRow}[data-doc-path="main"] .ticket-doc-picker__tag`)
    await expect(mainMarker).toHaveCSS('border-top-width', '0px')
    await expect(mainMarker).toHaveCSS('text-transform', 'none')
    await beside.click()
    await expect(page.locator(mainPaneSelectors.pickerPanel)).toHaveCount(0)
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Main')
    await expect(page.locator(sidePaneSelectors.scroll)).toContainText('Root ticket content remains readable beside main.')
    await expect(page.locator(sidePaneSelectors.path)).toHaveText(rootPath)
    await expect(page.locator('[data-testid="ticket-side-pane-error-path"]')).toHaveCount(0)

    await page.locator('[data-testid="ref-doc-picker-trigger"]').click()
    await page.locator('[data-testid="ref-doc-picker-search"]').fill('pre-flight')
    await page.locator('[data-testid="ref-doc-picker-row"][data-doc-name="pre-flight"] button.ticket-doc-picker__file').click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Pre Flight')
    await expect(page.locator(sidePaneSelectors.scroll)).toContainText('Subdocument outside documentPaths.')
    await expect(page.locator(sidePaneSelectors.path)).toHaveText(subPath)
    await page.locator('[data-testid="ref-doc-picker-trigger"]').click()
    await page.locator('[data-testid="ref-doc-picker-row"][data-doc-path="main"] button.ticket-doc-picker__file').click()
    await expect(page.locator(sidePaneSelectors.title)).toHaveText('Main')
    await expect(page.locator(sidePaneSelectors.scroll)).toContainText('Root ticket content remains readable beside main.')
  })

  test('@MDT-248 pane_toolbar_identity_and_actions and reference_picker_opens_in_main (UAT r14)', async ({ page, e2eContext }, testInfo) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const [a, b] = scenario.crCodes
    createSubDocFiles(scenario.projectDir, a, {
      'requirements.md': `# Requirements: ${a} / JRP-95\n\nCompare [${b}](/prj/${scenario.projectCode}/ticket/${b}).`,
      'requirements.trace.md': '# Trace\n\nTrace body.',
      'review.md': '# Review body',
    })
    createSubDocFiles(scenario.projectDir, b, { 'architecture.md': '# Misleading H1 / JRP-42\n\nActual architecture.' })
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, a)
    const detail = page.locator(ticketSelectors.detailPanel)
    await openTicketDocument(detail, 'requirements', { path: 'requirements.main' })
    const startingUrl = page.url()
    const mainToolbar = detail.locator(mainPaneSelectors.toolbar)
    await expect(detail.locator(mainPaneSelectors.path)).toHaveText(`${TICKETS_PATH}/${a}/requirements.md`)
    await expect(mainToolbar.locator('[aria-current="page"]')).toHaveText('Requirements')
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
    const mainCopy = mainToolbar.getByRole('button', { name: /^Copy path to clipboard:/ })
    await expect(mainCopy).toHaveCSS('opacity', '1')
    await mainCopy.click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${TICKETS_PATH}/${a}/requirements.md`)

    // Nonselected row hover and its nested action have visibly different fills.
    await mainToolbar.locator(mainPaneSelectors.pickerTrigger).click()
    const row = page.locator(`${mainPaneSelectors.pickerRow}[data-doc-path="review"]`)
    await row.hover()
    const rowFill = await row.evaluate(el => getComputedStyle(el).backgroundColor)
    const transfer = row.locator(mainPaneSelectors.pickerBeside)
    await transfer.hover()
    await expect(transfer.locator('svg')).toHaveClass(/lucide-arrow-right-to-line/)
    await expect.poll(() => transfer.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(rowFill)
    await page.keyboard.press('Escape')

    // Same-ticket reference has a filename label and no duplicated owner key.
    await mainToolbar.locator(mainPaneSelectors.pickerTrigger).click()
    await page.locator(`${mainPaneSelectors.pickerRow}[data-doc-path="requirements.main"]`).locator(mainPaneSelectors.pickerBeside).click()
    const refToolbar = page.locator(sidePaneSelectors.header)
    await expect(refToolbar.locator(sidePaneSelectors.title)).toHaveText('Requirements')
    await expect(refToolbar.locator('.reader-pane-toolbar__owner')).toHaveCount(0)
    await expect(refToolbar.locator(sidePaneSelectors.openDocuments)).toHaveCount(0)
    const refCopy = refToolbar.getByRole('button', { name: /^Copy path to clipboard:/ })
    const idleFill = await refCopy.evaluate(el => getComputedStyle(el).backgroundColor)
    await refCopy.hover()
    await expect.poll(() => refCopy.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(idleFill)
    await refCopy.click()
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(`${TICKETS_PATH}/${a}/requirements.md`)
    const aligned = await refToolbar.evaluate(el => {
      const close = el.querySelector('[data-testid="ticket-side-pane-close"]')!.getBoundingClientRect()
      return Math.round(el.getBoundingClientRect().right - close.right)
    })
    expect(aligned).toBeLessThanOrEqual(10)
    await expect(mainToolbar.locator('[data-testid="main-pane-close"] svg')).toHaveCount(1)

    // Different-ticket ownership is a distinct key; transferring left retains right.
    await page.locator(`${mainPaneSelectors.ticketReferenceBeside}[data-ticket-key="${b}"]`).first().locator('..').hover()
    await page.locator(`${mainPaneSelectors.ticketReferenceBeside}[data-ticket-key="${b}"]`).first().click()
    await expect(refToolbar.locator('.reader-pane-toolbar__owner')).toHaveText(b)
    await expect(refToolbar.locator(sidePaneSelectors.title)).toHaveText('Main')
    await page.screenshot({ path: testInfo.outputPath('other-ticket-toolbars.png') })
    await refToolbar.locator(sidePaneSelectors.pickerTrigger).click()
    const refSearch = page.locator(sidePaneSelectors.pickerSearch)
    await refSearch.fill('architecture')
    const sendLeft = page.locator(sidePaneSelectors.pickerOpposite)
    await expect(sendLeft.locator('svg')).toHaveClass(/lucide-arrow-left-to-line/)
    await sendLeft.click()
    await expect(page).toHaveURL(new RegExp(`/ticket/${b}/architecture\\.md$`))
    await expect(mainToolbar.locator('[aria-current="page"]')).toHaveText('Architecture')
    await expect(refToolbar.locator(sidePaneSelectors.title)).toHaveText('Main')
    await expect(refToolbar.locator(sidePaneSelectors.path)).toContainText(b)
    await expect(refToolbar.locator('.reader-pane-toolbar__owner')).toHaveCount(0)
    await expect(refToolbar.locator(sidePaneSelectors.openDocuments)).toHaveCount(0)
    await page.locator(mainPaneSelectors.back).click()
    await expect(page).toHaveURL(startingUrl)
    await expect(refToolbar.locator(sidePaneSelectors.title)).toHaveText('Main')
  })

  test('@MDT-248 toolbar_styleguide_cases use production components (UAT r14)', async ({ page }, testInfo) => {
    await page.goto('/src/styleguide.html#reader-toolbar-cases')
    const matrix = page.locator('[data-reader-toolbar-cases]')
    await expect(matrix.locator('[data-toolbar-case]')).toHaveCount(7)
    const single = matrix.locator('[data-toolbar-case="single"]')
    await expect(single.locator('.reader-pane-toolbar')).toHaveCount(1)
    await expect(single.locator('.reader-pane-toolbar').getByRole('button', { name: /^Copy path to clipboard:/ })).toBeVisible()
    await expect(single.locator('.document-metadata').getByRole('button', { name: /^Copy path to clipboard:/ })).toBeVisible()
    const same = matrix.locator('[data-toolbar-case="same-ticket"]')
    await expect(same.locator('.reader-pane-toolbar__owner')).toHaveCount(0)
    const other = matrix.locator('[data-toolbar-case="other-ticket"]')
    await expect(other.locator('.reader-pane-toolbar__owner')).toHaveText('ABC-008')
    await expect(matrix.getByRole('button', { name: 'Open in Documents view' })).toHaveCount(1)
    const narrow = matrix.locator('[data-toolbar-case="narrow"]')
    const noOverflow = () => narrow.locator('.reader-pane-toolbar').evaluateAll(nodes => nodes.every(el => el.scrollWidth <= el.clientWidth))
    expect(await noOverflow()).toBe(true)
    await matrix.screenshot({ path: testInfo.outputPath('toolbar-cases-light.png') })
    await page.evaluate(() => document.documentElement.classList.add('dark'))
    expect(await noOverflow()).toBe(true)
    await matrix.screenshot({ path: testInfo.outputPath('toolbar-cases-dark.png') })
    const main = same.locator('[data-case-pane="main"]')
    await main.locator('.ticket-doc-picker__trigger').click()
    await page.locator('[data-doc-path="architecture"] button.ticket-doc-picker__file').click()
    await expect(main.locator('[aria-current="page"]')).toHaveText('Architecture')
    await main.getByRole('button', { name: 'Back', exact: true }).click()
    await expect(main.locator('[aria-current="page"]')).toHaveText('Implementation')
  })

  test('@MDT-248 reference_ticket_following_stays_in_reference; reference_ticket_link_opens_in_main with mirrored context menu (UAT r15)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const [a, b, c] = scenario.crCodes
    createSubDocFiles(scenario.projectDir, a, { 'architecture.md': `# Architecture\n\nCompare [${b}](/prj/${scenario.projectCode}/ticket/${b}/review.md) with the current design.` })
    createSubDocFiles(scenario.projectDir, b, { 'review.md': `# Review\n\nUse [${c}](/prj/${scenario.projectCode}/ticket/${c}/notes/plan.md) as the implementation reference.\n\n${filler(25)}` })
    createSubDocFiles(scenario.projectDir, c, { 'notes/plan.md': '# Plan\n\nImplementation plan.' })
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, a)
    const detail = page.locator(ticketSelectors.detailPanel)
    await openTicketDocument(detail, 'architecture')
    const startUrl = page.url()
    const mainAction = detail.locator(`${mainPaneSelectors.ticketReferenceBeside}[data-ticket-key="${b}"]`)
    await expect(mainAction.locator('svg')).toHaveClass(/lucide-arrow-right-to-line/)
    await mainAction.locator('..').hover()
    await mainAction.click()
    const pane = page.locator(sidePaneSelectors.pane)
    const refPath = `${TICKETS_PATH}/${b}/review.md`
    await expect(pane.locator(sidePaneSelectors.path)).toHaveText(refPath)
    const refScroll = pane.locator(sidePaneSelectors.scroll)
    await refScroll.evaluate(el => { el.scrollTop = 180 })
    // Position the reference link in view without changing its own document.
    const refLink = pane.locator(`a[href*="/ticket/${c}/"]`).first()
    await refLink.scrollIntoViewIfNeeded()
    const beforeScroll = await refScroll.evaluate(el => el.scrollTop)
    // Normal ticket-subdocument activation follows within reference. The
    // separately labelled action below still opens the opposite (main) pane.
    await refLink.click()
    await expect(pane.locator(sidePaneSelectors.path)).toHaveText(`${TICKETS_PATH}/${c}/notes/plan.md`)
    await expect(page).toHaveURL(startUrl)
    await pane.locator(sidePaneSelectors.back).click()
    await expect(pane.locator(sidePaneSelectors.path)).toHaveText(refPath)
    await expect.poll(() => refScroll.evaluate(el => el.scrollTop)).toBe(beforeScroll)
    const refAction = pane.locator(`${mainPaneSelectors.ticketReferenceBeside}[data-ticket-key="${c}"]`)
    await expect(refAction.locator('svg')).toHaveClass(/lucide-arrow-left-to-line/)
    await refLink.hover()
    await expect(refAction).toHaveCSS('opacity', '1')
    await refAction.click()
    await expect(page).toHaveURL(new RegExp(`/ticket/${c}/notes/plan\\.md$`))
    await expect(pane.locator(sidePaneSelectors.path)).toHaveText(refPath)
    await expect(refScroll).toContainText('implementation reference')
    await expect.poll(() => refScroll.evaluate(el => el.scrollTop)).toBe(beforeScroll)
    await page.locator(mainPaneSelectors.back).click()
    await expect(page).toHaveURL(startUrl)
    await refLink.click({ button: 'right' })
    const item = page.getByRole('menuitem', { name: `Open ${c} beside` })
    await expect(item.locator('svg')).toHaveClass(/lucide-arrow-left-to-line/)
    await item.click()
    await expect(page).toHaveURL(new RegExp(`/ticket/${c}/notes/plan\\.md$`))
    await expect(pane.locator(sidePaneSelectors.path)).toHaveText(refPath)
  })

  test('@MDT-248 ticket_reference_chip_preserves_flow in production styleguide cases (UAT r18)', async ({ page, browser }, testInfo) => {
    await page.goto('/src/styleguide.html#reader-toolbar-cases')
    const sample = page.locator('[data-toolbar-case="narrow"]')
    for (const pane of ['main', 'reference']) {
      await sample.getByRole('button', { name: pane === 'main' ? 'Show main document' : 'Show reference document' }).click()
      const surface = sample.locator(`[data-case-pane="${pane}"]`)
      const sentence = surface.locator('[data-reference-flow="sentence"]')
      const wrapper = sentence.locator('.ticket-reference')
      const chip = sentence.locator(mainPaneSelectors.ticketReferenceBeside)
      const link = wrapper.locator('a')
      const tailRects = () => sentence.locator('[data-reference-tail]').evaluate(el => {
        const parent = el.parentElement!.getBoundingClientRect()
        return Array.from(el.getClientRects(), r => [r.x - parent.x, r.y - parent.y, r.width, r.height])
      })
      await page.mouse.move(0, 0)
      await expect(chip).toHaveCSS('opacity', '0')
      const before = await tailRects()
      const linkBox = await link.boundingBox()
      const wrapperBox = await wrapper.boundingBox()
      expect(wrapperBox!.width).toBeCloseTo(linkBox!.width, 1)
      // Removing the chip entirely must not change wrapping either.
      await chip.evaluate(el => { el.style.display = 'none' })
      expect(await tailRects()).toEqual(before)
      await chip.evaluate(el => { el.style.removeProperty('display') })
      await link.hover()
      await expect(chip).toHaveCSS('opacity', '1')
      expect(await tailRects()).toEqual(before)
      await expect(chip).toHaveCSS('position', 'absolute')
      await expect(chip.locator('svg')).toHaveClass(pane === 'main' ? /lucide-arrow-right-to-line/ : /lucide-arrow-left-to-line/)
      await expect(chip).toHaveText('Open beside')
      const geometry = await chip.boundingBox()
      expect(geometry!.width).toBeGreaterThan(80)
      expect(geometry!.height).toBeGreaterThanOrEqual(24)
      expect(geometry!.y + geometry!.height).toBeLessThanOrEqual((await link.boundingBox())!.y)
      // Traverse the actual gap in pointer steps, rather than jumping to it.
      const sourceBox = await link.boundingBox()
      await page.mouse.move(sourceBox!.x + sourceBox!.width / 2, sourceBox!.y + sourceBox!.height / 2)
      await page.mouse.move(geometry!.x + geometry!.width / 2, geometry!.y + geometry!.height / 2, { steps: 8 })
      await expect(chip).toHaveCSS('opacity', '1')
      await link.focus()
      await page.keyboard.press('Tab')
      await expect(chip).toBeFocused()
      await expect(chip).toHaveCSS('opacity', '1')
      const endLink = surface.locator('[data-reference-flow="line-end"] .ticket-reference')
      await endLink.locator('a').hover()
      const endAction = endLink.locator(mainPaneSelectors.ticketReferenceBeside)
      const endBox = await endAction.boundingBox()
      const surfaceBox = await surface.locator('.reader-toolbar-cases__document').boundingBox()
      expect(endBox!.x).toBeGreaterThanOrEqual(surfaceBox!.x)
      expect(endBox!.x + endBox!.width).toBeLessThanOrEqual(surfaceBox!.x + surfaceBox!.width + 1)
      const body = surface.locator('.reader-toolbar-cases__document')
      expect(await body.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true)
    }
    await sample.screenshot({ path: testInfo.outputPath('floating-reference-chips.png') })
    await page.evaluate(() => document.documentElement.classList.add('dark'))
    await sample.screenshot({ path: testInfo.outputPath('floating-reference-chips-dark.png') })
    // No-hover input keeps an explicit action reachable without hover.
    const touch = await browser.newContext({ hasTouch: true, viewport: { width: 390, height: 844 } })
    try {
      const touchPage = await touch.newPage()
      await touchPage.goto(new URL('/src/styleguide.html#reader-toolbar-cases', page.url()).href)
      const chip = touchPage.locator('[data-toolbar-case="single"] [data-reference-flow="sentence"]').locator(mainPaneSelectors.ticketReferenceBeside)
      await expect(chip).toHaveCSS('opacity', '1')
      await expect(chip).toHaveText('Open beside')
      await chip.tap()
      await expect(touchPage.locator('[data-toolbar-case="single"] [data-case-pane="reference"] .reader-pane-toolbar__owner')).toHaveText('ABC-021')
    }
    finally { await touch.close() }
  })

  test('@MDT-248 ticket_reference_action_is_discoverable (UAT r18)', async ({ page }, testInfo) => {
    await page.goto('/src/styleguide.html#reader-toolbar-cases')
    const sample = page.locator('[data-toolbar-case="narrow"]')
    for (const theme of ['light', 'dark']) {
      await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), theme === 'dark')
      for (const pane of ['main', 'reference']) {
        await sample.getByRole('button', { name: pane === 'main' ? 'Show main document' : 'Show reference document' }).click()
        const surface = sample.locator(`[data-case-pane="${pane}"]`)
        const link = surface.locator('[data-reference-flow="sentence"] .ticket-reference > a')
        const action = surface.locator('[data-reference-flow="sentence"]').locator(mainPaneSelectors.ticketReferenceBeside)
        await link.hover()
        await expect(action).toHaveCSS('opacity', '1')
        await expect(action).toHaveText('Open beside')
        const contrast = await action.evaluate(el => {
          const style = getComputedStyle(el)
          const canvas = document.createElement('canvas')
          canvas.width = canvas.height = 1
          const context = canvas.getContext('2d')!
          const luminance = (color: string) => {
            context.fillStyle = color
            context.fillRect(0, 0, 1, 1)
            const pixel = context.getImageData(0, 0, 1, 1).data
            const rgb = Array.from(pixel).slice(0, 3).map(value => {
              const channel = value / 255
              return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
            })
            return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722
          }
          const foreground = luminance(style.color)
          const background = luminance(style.backgroundColor)
          return (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
        })
        expect(contrast).toBeGreaterThanOrEqual(4.5)
        await action.hover()
        await expect(action).toHaveCSS('opacity', '1')
        await sample.screenshot({ path: testInfo.outputPath(`open-beside-${pane}-${theme}.png`) })
        // A clipped top edge flips the same action below its link.
        const body = surface.locator('.reader-toolbar-cases__document')
        await body.evaluate(el => { el.style.height = '56px' })
        // Keep the synthetic clipping surface inside the browser viewport;
        // shrinking this long styleguide page can otherwise scroll it offscreen.
        await body.scrollIntoViewIfNeeded()
        await link.evaluate(el => {
          const body = el.closest('.reader-toolbar-cases__document')!
          body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top
        })
        await expect(link.locator('..')).toHaveAttribute('data-action-side', 'bottom')
        await link.hover()
        const box = await action.boundingBox()
        const bodyBox = await body.boundingBox()
        expect(box!.y).toBeGreaterThanOrEqual(bodyBox!.y)
        expect(box!.y + box!.height).toBeLessThanOrEqual(bodyBox!.y + bodyBox!.height + 1)
        await body.evaluate(el => { el.style.removeProperty('height'); el.scrollTop = 0 })
      }
    }
  })

  test('@MDT-248 document_metadata_follows_displayed_source (UAT r16)', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const [a, b] = scenario.crCodes
    createSubDocFiles(scenario.projectDir, a, { 'architecture.md': '# Architecture\n\nRead the [guide](../../timestamp-guide.md).' })
    createProjectDocs(scenario.projectDir, { 'timestamp-guide.md': '# Guide\n\nRepository file.' })
    const subPath = `${TICKETS_PATH}/${a}/architecture.md`
    const subDate = new Date('2026-10-28T22:19:00Z')
    const repoDate = new Date('2026-10-27T10:30:00Z')
    fs.utimesSync(path.join(scenario.projectDir, subPath), subDate, subDate)
    fs.utimesSync(path.join(scenario.projectDir, 'docs/timestamp-guide.md'), repoDate, repoDate)
    const fullDate = (value: string) => page.evaluate(date => new Date(date).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' }), value)
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, a)
    const detail = page.locator(ticketSelectors.detailPanel)
    await openTicketDocument(detail, 'architecture', { beside: true })
    const pane = page.locator(sidePaneSelectors.pane)
    const metadata = pane.locator(documentMetadataSelectors.block)
    await expect(metadata).toHaveAttribute('data-document-source', subPath)
    await metadata.getByRole('button').hover()
    await expect(page.getByRole('tooltip')).toHaveText(`Updated at ${await fullDate(subDate.toISOString())}`)
    await metadata.getByRole('button').click()
    await page.mouse.move(0, 0)
    await metadata.getByRole('button').hover()
    await expect(page.getByRole('tooltip')).toContainText('Created at ')
    await page.mouse.move(0, 0)
    // Main-ticket navigation must not change the reference file's dates.
    await page.locator(sidePaneSelectors.close).click()
    await detail.locator(mainPaneSelectors.pickerTrigger).click()
    await page.locator(`${mainPaneSelectors.pickerBeside}[data-doc-name="architecture"]`).click()
    await expect(metadata).toHaveAttribute('data-document-source', subPath)
    await pane.locator('a[data-link-type="document"]').click()
    await expect(metadata).toHaveAttribute('data-document-source', 'docs/timestamp-guide.md')
    await expect(metadata.getByRole('button')).toBeVisible()
    await metadata.getByRole('button').hover()
    await expect(page.getByRole('tooltip')).toHaveText(`Updated at ${await fullDate(repoDate.toISOString())}`)
    await page.mouse.move(0, 0)
    // Regular main navigation keeps right metadata owned by the repository file.
    await page.goto(`/prj/${scenario.projectCode}/ticket/${b}`)
    await expect(page.locator(sidePaneSelectors.pill)).toBeVisible()
    await page.locator(sidePaneSelectors.pill).click()
    await expect(pane.locator(documentMetadataSelectors.block)).toHaveAttribute('data-document-source', 'docs/timestamp-guide.md')
  })

  test('@MDT-248 compact_reader_switch_preserves_both_documents (UAT r17)', async ({ page, e2eContext }, testInfo) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const [a, b] = scenario.crCodes
    createSubDocFiles(scenario.projectDir, a, { 'architecture.md': `# Architecture\n\nCompare [${b}](/prj/${scenario.projectCode}/ticket/${b}/requirements.md).\n\n${filler(40)}` })
    createSubDocFiles(scenario.projectDir, b, { 'requirements.md': `# Requirements\n\n${filler(45)}` })
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, a)
    const detail = page.locator(ticketSelectors.detailPanel)
    await openTicketDocument(detail, 'architecture')
    const chip = detail.locator(`${mainPaneSelectors.ticketReferenceBeside}[data-ticket-key="${b}"]`)
    await chip.locator('..').hover()
    await chip.click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane.locator(sidePaneSelectors.path)).toHaveText(`${TICKETS_PATH}/${b}/requirements.md`)
    await page.setViewportSize({ width: 600, height: 560 })
    const switches = page.locator(sidePaneSelectors.paneSwitch)
    await expect(switches).toBeVisible()
    await expect(switches.getByRole('button', { name: 'Show reference document' })).toHaveAttribute('aria-pressed', 'true')
    await switches.getByRole('button', { name: 'Show main document' }).click()
    const mainScroll = detail.locator(subdocSelectors.content)
    await scrollAndSettle(mainScroll, 240)
    await switches.getByRole('button', { name: 'Show reference document' }).click()
    const refScroll = pane.locator(sidePaneSelectors.scroll)
    await scrollAndSettle(refScroll, 180)
    await switches.getByRole('button', { name: 'Show main document' }).click()
    await expect.poll(() => mainScroll.evaluate(el => el.scrollTop)).toBe(240)
    await switches.getByRole('button', { name: 'Show reference document' }).click()
    await expect.poll(() => refScroll.evaluate(el => el.scrollTop)).toBe(180)
    await page.screenshot({ path: testInfo.outputPath('compact-reference-active.png') })
    await page.setViewportSize({ width: 1200, height: 700 })
    await expect(switches).toHaveCount(0)
    await expect(pane).toBeVisible()
    await expect(detail.locator(mainPaneSelectors.toolbar)).toBeVisible()
    const widths = await page.evaluate(() => [document.querySelector('.ticket-viewer-content')!.getBoundingClientRect().width, document.querySelector('[data-testid="ticket-side-pane"]')!.getBoundingClientRect().width])
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(340)
    const toc = detail.locator(`${readerOutlineSelectors.trigger}[data-pane="main"]`)
    await expect(toc).toBeVisible()
    await toc.click()
    const panel = page.locator(`${readerOutlineSelectors.panel}[data-pane="main"]`)
    const panelBox = await panel.boundingBox()
    const mainBox = await detail.locator('.ticket-viewer-content').boundingBox()
    expect(panelBox!.x + panelBox!.width).toBeLessThanOrEqual(mainBox!.x + mainBox!.width + 1)
    await mainScroll.evaluate(el => { el.scrollTop = 240 })
    await refScroll.evaluate(el => { el.scrollTop = 180 })
    await panel.getByRole('button', { name: 'Top', exact: true }).click()
    await expect.poll(() => mainScroll.evaluate(el => el.scrollTop)).toBeLessThan(5)
    await expect.poll(() => refScroll.evaluate(el => el.scrollTop)).toBe(180)
    await expect(page).toHaveURL(new RegExp(`/ticket/${a}/architecture\\.md$`))
    // Choose reference explicitly after a main ToC interaction.
    await pane.locator(sidePaneSelectors.header).click()
    await page.setViewportSize({ width: 600, height: 560 })
    await page.locator(sidePaneSelectors.useAsMain).click()
    await expect(page).toHaveURL(new RegExp(`/ticket/${b}/requirements\\.md$`))
    await expect(detail.locator('[data-testid="ticket-title"]')).toContainText(b)
    await expect(detail.locator('[data-testid="main-doc-navigation"] [aria-current="page"]')).toHaveText('Requirements')
    await expect(detail.locator(subdocSelectors.loading)).toHaveCount(0)
    await expect(pane).toBeHidden()
    await expect(switches).toHaveCount(0)
    await page.locator(mainPaneSelectors.back).click()
    await expect(page).toHaveURL(new RegExp(`/ticket/${a}/architecture\\.md$`))
  })

  test('@MDT-248 reader_height_stays_within_viewport (UAT r17)', async ({ page, e2eContext }, testInfo) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const created = await e2eContext.projectFactory.createTestCR(scenario.projectCode, {
      title: 'A deliberately long ticket title that wraps while keeping the reader header controls and document content inside a short browser viewport',
      type: 'Feature Enhancement',
    })
    const a = created.crCode!
    createSubDocFiles(scenario.projectDir, a, { 'architecture.md': `# Architecture\n\n${filler(50)}`, 'review.md': `# Review\n\n${filler(45)}` })
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, a)
    const detail = page.locator(ticketSelectors.detailPanel)
    await openTicketDocument(detail, 'architecture')
    const contained = async () => {
      const viewport = page.viewportSize()!
      await expect.poll(async () => {
        const card = await detail.boundingBox()
        return Boolean(card && card.y >= -1 && card.y + card.height <= viewport.height + 1)
      }).toBe(true)
      await expect(page.locator('[data-testid="close-detail"]')).toBeVisible()
      const body = await detail.locator('.ticket-viewer-body').boundingBox()
      expect(body!.y + body!.height).toBeLessThanOrEqual(viewport.height + 1)
    }
    for (const size of [{ width: 1200, height: 500 }, { width: 600, height: 480 }, { width: 360, height: 480 }]) {
      await page.setViewportSize(size)
      await contained()
      const toc = detail.locator(`${readerOutlineSelectors.trigger}[data-pane="main"]`)
      await expect(toc).toBeVisible()
      await toc.click()
      const tocPanel = page.locator(`${readerOutlineSelectors.panel}[data-pane="main"]`)
      const tocBox = await tocPanel.boundingBox()
      expect(tocBox!.y).toBeGreaterThanOrEqual(0)
      expect(tocBox!.x).toBeGreaterThanOrEqual(0)
      expect(tocBox!.x + tocBox!.width).toBeLessThanOrEqual(size.width)
      expect(tocBox!.y + tocBox!.height).toBeLessThanOrEqual(size.height)
      await page.keyboard.press('Escape')
      await detail.locator(mainPaneSelectors.pickerTrigger).click()
      await page.locator(`${mainPaneSelectors.pickerBeside}[data-doc-name="review"]`).click()
      await contained()
      await page.locator('[data-testid="reader-details-toggle"]').click()
      await contained()
      await page.locator('[data-testid="reader-fullscreen-toggle"]').click()
      await contained()
      await page.locator('[data-testid="reader-fullscreen-toggle"]').click()
      await contained()
      await page.screenshot({ path: testInfo.outputPath(`reader-${size.width}x${size.height}.png`) })
      await page.locator(sidePaneSelectors.close).click()
    }
  })

  test('@MDT-248 ticket_subdocument_frontmatter_stays_out_of_prose', async ({ page, e2eContext }, testInfo) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticket = scenario.crCodes[0]
    const yaml = `status: draft\ndate: 2026-11-02\nticket: ${ticket}`
    createSubDocFiles(scenario.projectDir, ticket, {
      'caching.md': `---\n${yaml}\n---\n\n# Cache document trees\n\n## Status and approval record\n\nDraft body, outside metadata.`,
      'plain.md': '# Plain document\n\nNo metadata here.\n\nRead the [repository note](../../frontmatter-guide.md).',
    })
    createProjectDocs(scenario.projectDir, { 'frontmatter-guide.md': `---\n${yaml}\n---\n\n# Repository note\n\n## Repository body\n\nReadable prose.` })
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticket)
    const detail = page.locator(ticketSelectors.detailPanel)
    await openTicketDocument(detail, 'caching')
    const main = detail.locator(subdocSelectors.content)
    await expect(main.getByText('Draft body, outside metadata.', { exact: true })).toBeVisible()
    await expect(main.locator('h1,h2,h3,h4,h5,h6').filter({ hasText: 'status: draft' })).toHaveCount(0)
    const mainMetadata = main.locator('details.document-frontmatter')
    await expect(mainMetadata).toBeVisible()
    await expect(mainMetadata).not.toHaveAttribute('open')
    await expect(main.getByText('Draft body, outside metadata.', { exact: true })).toBeVisible()
    await detail.screenshot({ path: testInfo.outputPath('frontmatter-collapsed.png') })
    await mainMetadata.locator('summary').click()
    await expect(mainMetadata.locator('code')).toHaveText(yaml)
    // Metadata has one outer frame, with no nested code-block panel.
    const initialDark = await page.evaluate(() => document.documentElement.classList.contains('dark'))
    for (const dark of [false, true]) {
      await page.evaluate(value => document.documentElement.classList.toggle('dark', value), dark)
      await expect(mainMetadata).toHaveCSS('border-top-width', '1px')
      await expect(mainMetadata.locator('pre')).toHaveCSS('border-top-width', '0px')
      await expect(mainMetadata.locator('pre')).toHaveCSS('border-radius', '0px')
      await expect(mainMetadata.locator('pre')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
      await mainMetadata.screenshot({ path: testInfo.outputPath(`frontmatter-single-frame-${dark ? 'dark' : 'light'}.png`) })
    }
    await page.evaluate(value => document.documentElement.classList.toggle('dark', value), initialDark)
    await mainMetadata.locator('summary').click()
    await detail.locator(`${readerOutlineSelectors.trigger}[data-pane="main"]`).click()
    const outline = page.locator(readerOutlineSelectors.panel)
    await expect(outline.getByRole('button', { name: 'Status and approval record', exact: true })).toBeVisible()
    await expect(outline).not.toContainText('status: draft')
    await page.keyboard.press('Escape')

    await openTicketDocument(detail, 'caching', { beside: true })
    const reference = page.locator(sidePaneSelectors.pane)
    const referenceMetadata = reference.locator('details.document-frontmatter')
    await expect(referenceMetadata).toBeVisible()
    await expect(referenceMetadata).not.toHaveAttribute('open')
    await referenceMetadata.locator('summary').click()
    await expect(referenceMetadata.locator('code')).toHaveText(yaml)
    await expect(mainMetadata).not.toHaveAttribute('open')
    await detail.locator('[data-testid="main-pane-close"]').click()
    await expect(reference).toBeHidden()
    await expect(mainMetadata).toBeVisible()
    await openTicketDocument(detail, 'plain')
    await expect(mainMetadata).toHaveCount(0)
    await expect(main.getByText('No metadata here.', { exact: true })).toBeVisible()
    await main.getByRole('link', { name: 'repository note', exact: true }).click()
    await expect(referenceMetadata).toBeVisible()
    await detail.locator('[data-testid="main-pane-close"]').click()
    await expect(detail.locator('[data-testid="reader-doc-title"]')).toHaveText('Repository note')
    await expect(mainMetadata).toBeVisible()
    await expect(mainMetadata).not.toHaveAttribute('open')
    await mainMetadata.locator('summary').click()
    await expect(mainMetadata.locator('code')).toHaveText(yaml)
    await expect(main.getByText('Readable prose.', { exact: true })).toBeVisible()
  })

  test('@MDT-248 reference_heading_anchors_stay_in_own_pane', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const ticket = scenario.crCodes[0]
    createSubDocFiles(scenario.projectDir, ticket, {
      'architecture.md': `# Architecture\n\n${filler(12)}\n\n## Common section\n\n${filler(12)}\n\n## Main only\n\n${filler(8)}`,
      'review.md': `# Review\n\n[Jump to common](#common-section) and [Unavailable here](#main-only).\n\n${filler(10)}\n\n## Common section\n\n${filler(12)}\n\n## Common section\n\n${filler(12)}`,
    })
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticket)
    const detail = page.locator(ticketSelectors.detailPanel)
    await openTicketDocument(detail, 'architecture')
    await openTicketDocument(detail, 'review', { beside: true })
    const pane = page.locator(sidePaneSelectors.pane)
    const main = detail.locator(subdocSelectors.content)
    const reference = pane.locator(sidePaneSelectors.scroll)
    const originalUrl = page.url()
    await main.evaluate(el => { el.scrollTop = 250 })
    const mainPosition = await main.evaluate(el => el.scrollTop)
    const common = reference.locator('a.header-anchor[href="#common-section"]')
    await common.click()
    await expect(page).toHaveURL(originalUrl)
    await expect.poll(() => main.evaluate(el => el.scrollTop)).toBe(mainPosition)
    const atOwnHeading = async (id: string) => {
      await expect.poll(async () => {
        const heading = await reference.locator(`[id="${id}"]`).boundingBox()
        const body = await reference.boundingBox()
        return Math.abs(heading!.y - body!.y - 16)
      }).toBeLessThan(2)
      await expect(page).toHaveURL(originalUrl)
      expect(await main.evaluate(el => el.scrollTop)).toBe(mainPosition)
    }
    await atOwnHeading('common-section')
    const duplicate = reference.locator('a.header-anchor[href="#common-section-1"]')
    await duplicate.focus()
    await duplicate.press('Enter')
    await atOwnHeading('common-section-1')
    await reference.getByRole('link', { name: 'Jump to common', exact: true }).click()
    await atOwnHeading('common-section')
    await reference.getByRole('link', { name: 'Unavailable here', exact: true }).click()
    await expect(page).toHaveURL(originalUrl)
    expect(await main.evaluate(el => el.scrollTop)).toBe(mainPosition)
    await expect(pane.locator(sidePaneSelectors.back)).toBeDisabled()
  })

  test('@MDT-248 reader_outline_is_pane_scoped (UAT r19)', async ({ page, e2eContext }, testInfo) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const [a, b] = scenario.crCodes
    createSubDocFiles(scenario.projectDir, a, {
      'architecture.md': `# Architecture\n\nCompare [${b}](/prj/${scenario.projectCode}/ticket/${b}/review.md).\n\n${filler(12)}\n\n## Common section\n\n${filler(12)}\n\n## Common section\n\n${filler(12)}\n\n## Final section\n\n| Item | Result |\n| --- | --- |\n| Last | Main last row |`,
      'notes.md': 'Plain text without headings.',
    })
    createSubDocFiles(scenario.projectDir, b, { 'review.md': `# Review\n\n## Common section\n\n${filler(30)}\n\n## Final section\n\n| Item | Result |\n| --- | --- |\n| Last | Reference last row |` })
    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, a)
    const detail = page.locator(ticketSelectors.detailPanel)
    await openTicketDocument(detail, 'architecture')
    const originalUrl = page.url()
    const compare = detail.locator(`${mainPaneSelectors.ticketReferenceBeside}[data-ticket-key="${b}"]`)
    await compare.locator('..').hover()
    await compare.click()
    const pane = page.locator(sidePaneSelectors.pane)
    const mainBody = detail.locator(subdocSelectors.content)
    const refBody = pane.locator(sidePaneSelectors.scroll)
    const mainOutline = detail.locator(`${readerOutlineSelectors.trigger}[data-pane="main"]`)
    const refOutline = pane.locator(readerOutlineSelectors.trigger)
    await expect(mainOutline).toBeVisible()
    await expect(refOutline).toBeVisible()
    await expect(mainOutline).toHaveText('')
    await expect(refOutline).toHaveText('')
    await expect(detail.locator('.table-of-contents')).toHaveCount(0)
    await mainBody.evaluate(el => { el.scrollTop = 300 })
    await refOutline.click()
    const panel = page.locator(readerOutlineSelectors.panel)
    await panel.getByRole('button', { name: 'Final section', exact: true }).click()
    await expect(panel).toBeHidden()
    await expect.poll(() => refBody.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight)).toBeLessThan(2)
    expect(await mainBody.evaluate(el => el.scrollTop)).toBe(300)
    await expect(page).toHaveURL(originalUrl)
    const last = await refBody.getByText('Reference last row', { exact: true }).boundingBox()
    const refBox = await refBody.boundingBox()
    expect(last!.y + last!.height).toBeLessThanOrEqual(refBox!.y + refBox!.height)
    const refPosition = await refBody.evaluate(el => el.scrollTop)
    await mainBody.evaluate(el => { el.scrollTop = el.scrollHeight })
    await page.screenshot({ path: testInfo.outputPath('both-panes-contents-bottom-rows.png') })
    await mainOutline.click()
    await panel.locator(readerOutlineSelectors.search).fill('Common section')
    const common = panel.getByRole('button', { name: 'Common section', exact: true })
    await expect(common).toHaveCount(2)
    const ids = await common.evaluateAll(elements => elements.map(el => el.getAttribute('data-heading-id')))
    expect(new Set(ids).size).toBe(2)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await expect(common.nth(1)).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(panel).toBeHidden()
    await expect.poll(async () => {
      const heading = await mainBody.locator(`[id="${ids[1]}"]`).boundingBox()
      const body = await mainBody.boundingBox()
      return Math.abs(heading!.y - body!.y - 16)
    }).toBeLessThan(2)
    expect(await refBody.evaluate(el => el.scrollTop)).toBe(refPosition)
    await mainOutline.click()
    await page.keyboard.press('Escape')
    await expect(mainOutline).toBeFocused()
    await expect(pane).toBeVisible()
    await expect(detail).toBeVisible()
    fs.appendFileSync(path.join(scenario.projectDir, TICKETS_PATH, a, 'architecture.md'), '\n\n## Live heading\n\nUpdated through the file watcher.\n')
    await mainOutline.click()
    await expect(panel.getByRole('button', { name: 'Live heading', exact: true })).toBeVisible()
    await page.keyboard.press('Escape')
    await page.setViewportSize({ width: 600, height: 500 })
    await page.locator(sidePaneSelectors.referenceSwitch).click()
    await refOutline.click()
    await panel.getByRole('button', { name: 'Final section', exact: true }).click()
    await expect.poll(() => refBody.evaluate(el => el.scrollHeight - el.scrollTop - el.clientHeight)).toBeLessThan(2)
    await refOutline.click()
    await expect(panel.getByRole('button', { name: 'Final section', exact: true })).toHaveAttribute('aria-current', 'location')
    await page.screenshot({ path: testInfo.outputPath('reference-contents-compact.png') })
    await page.keyboard.press('Escape')
    await page.locator(sidePaneSelectors.backToTicket).click()
    await openTicketDocument(detail, 'notes')
    await expect(mainOutline).toHaveCount(0)
    await expect(refOutline).toBeHidden()
    await page.locator(sidePaneSelectors.referenceSwitch).click()
    await expect(refOutline).toBeVisible()
  })

  test('@MDT-248 repository_smart_link_opens_in_main (UAT r19)', async ({ page, e2eContext }) => {
    const ctx = await setupChainedDocs(e2eContext, 'MDT-001')
    createProjectDocs(ctx.projectDir, {
      'side-doc-guide.md': `# Guide\n\n## Details\n\n${filler(8)}\n\nCompare the [deep dive](deep-dive.md).\n\n${filler(20)}`,
      'deep-dive.md': '# Deep dive\n\n## Delivery\n\nReturn to the [guide](side-doc-guide.md).',
    })
    const detail = await openSubdocWithGuideLink(page, ctx.projectCode, ctx.ticketCode)
    const initialUrl = page.url()
    await detail.locator('a.smart-link[data-link-type="document"]').click()
    const pane = page.locator(sidePaneSelectors.pane)
    await expect(pane.locator(sidePaneSelectors.path)).toHaveText('docs/side-doc-guide.md')
    const link = pane.locator('a.smart-link[data-link-type="document"]').first()
    await link.hover()
    const action = pane.locator(`${mainPaneSelectors.documentReferenceBeside}[data-document-path="docs/deep-dive.md"]`)
    await expect(action).toHaveText('Open beside')
    await expect(action.locator('svg')).toHaveClass(/lucide-arrow-left-to-line/)
    const scroll = pane.locator(sidePaneSelectors.scroll)
    const before = await scroll.evaluate(el => el.scrollTop)
    await action.click()
    await expect(page).toHaveURL(new RegExp(`/read\\?doc=docs%2Fdeep-dive\\.md$`))
    await expect(detail.locator('[data-testid="reader-doc-title"]')).toHaveText('Deep dive')
    await expect(pane.locator(sidePaneSelectors.path)).toHaveText('docs/side-doc-guide.md')
    await expect.poll(() => scroll.evaluate(el => el.scrollTop)).toBe(before)
    await expect(detail.locator(`${readerOutlineSelectors.trigger}[data-pane="main"]`)).toBeVisible()
    const mainDocLink = detail.locator(subdocSelectors.content).locator('a.smart-link[data-link-type="document"]').first()
    await mainDocLink.hover()
    const rightAction = detail.locator(subdocSelectors.content).locator(mainPaneSelectors.documentReferenceBeside)
    await expect(rightAction.locator('svg')).toHaveClass(/lucide-arrow-right-to-line/)
    await rightAction.click()
    await expect(pane.locator(sidePaneSelectors.path)).toHaveText('docs/side-doc-guide.md')
    await link.click()
    await expect(pane.locator(sidePaneSelectors.path)).toHaveText('docs/deep-dive.md')
    await expect(page).toHaveURL(new RegExp(`/read\\?doc=docs%2Fdeep-dive\\.md$`))
    await page.locator(mainPaneSelectors.back).click()
    await expect(page).toHaveURL(initialUrl)
  })

})
