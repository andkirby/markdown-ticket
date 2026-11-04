import type { Page } from '@playwright/test'
import type { E2EContext } from '../setup/e2e-context.js'
import { readFile, unlink, writeFile } from 'node:fs/promises'
import { expect, test } from '../fixtures/test-fixtures.js'
import { createExternalReferenceProject } from '../setup/external-references.js'
import { boardSelectors, externalReferenceSelectors, projectSelectors, swimlaneSelectors, ticketSelectors } from '../utils/selectors.js'

// Actual persisted writes: the production runtime must discover and watch these
// projects. No /_e2e/watchers init, component injection or fabricated SSE events.
async function edit(path: string, fields: Record<string, string | null>) {
  let raw = await readFile(path, 'utf8')
  for (const [key, value] of Object.entries(fields)) {
    raw = raw.replace(new RegExp(`^${key}:.*\\r?\\n`, 'm'), '')
    if (value !== null)
      raw = raw.replace(/^---\r?\n/, `---\n${key}: ${value}\n`)
  }
  if (fields.title)
    raw = raw.replace(/^# .+$/m, `# ${JSON.parse(fields.title)}`)
  await writeFile(path, raw)
}

async function setup(context: E2EContext, page: Page) {
  const fixture = await createExternalReferenceProject(context)
  const alpha = await fixture.ticket('Live Alpha Epic', [])
  const beta = await fixture.ticket('Live Beta Epic', [])
  await edit(alpha.path, { level: 'epic' })
  await edit(beta.path, { level: 'epic' })
  await page.goto(`/prj/${fixture.project.key}/epics`)
  await expect(page.locator(swimlaneSelectors.laneByKey(alpha.code))).toBeVisible()
  // Probe lazy registration with persisted changes until the UI proves the
  // production watcher is live. A title event also works on the broken code.
  await expect(async () => {
    const title = `Live Alpha ${Date.now()}`
    await edit(alpha.path, { title: JSON.stringify(title) })
    await expect(page.locator(swimlaneSelectors.laneByKey(alpha.code))).toContainText(title, { timeout: 1200 })
  }).toPass({ timeout: 15000 })
  await page.locator(swimlaneSelectors.expandAll).click()
  return { ...fixture, alpha, beta }
}

async function progress(page: Page, code: string, done: number, total: number) {
  const bar = page.locator(swimlaneSelectors.laneProgressByKey(code))
  await expect(bar).toHaveAttribute('aria-valuenow', String(total ? Math.round(done / total * 100) : 0))
  await expect(bar.locator('..')).toContainText(`${done}/${total}`)
  await expect(page.locator(swimlaneSelectors.laneByKey(code)).locator(swimlaneSelectors.laneChildCount)).toHaveText(String(total))
}

async function holdNextRead(page: Page, url: string) {
  let held = false
  let calls = 0
  let release = () => {}
  const gate = new Promise<void>((resolve) => { release = resolve })
  await page.route(url, async (route) => {
    if (route.request().method() !== 'GET' || ++calls !== 1) {
      await route.continue()
      return
    }
    const response = await route.fetch()
    const body = await response.body()
    held = true
    await gate
    await route.fulfill({ response, body, headers: { ...response.headers(), 'x-mdt206-held': 'true' } }).catch(() => {})
  })
  return {
    wait: () => expect.poll(() => held).toBe(true),
    calls: () => calls,
    release,
    async drain() {
      const response = page.waitForResponse(r => r.headers()['x-mdt206-held'] === 'true')
      release()
      await (await response).finished()
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    },
  }
}

test.describe('MDT-206 live epic reconciliation', () => {
  test('create then assign while creation read is pending updates two open boards and preserves open epic Markdown', async ({ page, browser, e2eContext }) => {
    const f = await setup(e2eContext, page)
    const original = await readFile(f.alpha.path, 'utf8')
    const observer = await browser.newPage({ baseURL: e2eContext.frontendUrl })
    const reader = await browser.newPage({ baseURL: e2eContext.frontendUrl })
    await observer.goto(`/prj/${f.project.key}/epics`)
    await expect(observer.locator(swimlaneSelectors.laneByKey(f.alpha.code))).toBeVisible()
    await observer.locator(swimlaneSelectors.expandAll).click()
    await expect(observer.locator(swimlaneSelectors.laneLabelByKey(f.alpha.code))).toHaveAttribute('aria-expanded', 'true')
    await reader.goto(`/prj/${f.project.key}/ticket/${f.alpha.code}?view=epics`)
    await expect(reader.locator(ticketSelectors.content)).toContainText('Live Alpha Epic.')
    const held = await holdNextRead(page, '**/api/projects/*/tickets/unified')
    try {
      const child = await f.ticket('Created while epic open', ['work:PRJ-123'])
      await held.wait()
      await edit(child.path, { phaseEpic: f.alpha.code, status: 'Implemented' })
      // Latest state must appear BEFORE the old creation response is released.
      await expect(page.locator(swimlaneSelectors.laneColumn(f.alpha.code, 'Implemented')).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
      await progress(page, f.alpha.code, 1, 1)
      await expect(observer.locator(swimlaneSelectors.laneColumn(f.alpha.code, 'Implemented')).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
      await progress(observer, f.alpha.code, 1, 1)
      await held.drain()
      await progress(page, f.alpha.code, 1, 1)
      await page.locator(swimlaneSelectors.showBadgesToggle).click()
      await expect(page.locator(boardSelectors.ticketByCode(child.code)).locator(externalReferenceSelectors.link)).toHaveAttribute('href', 'https://jira.example.test/jira/browse/PRJ-123')
      await expect(reader.locator(ticketSelectors.content)).toContainText('Live Alpha Epic.')
      expect(await readFile(f.alpha.path, 'utf8')).toBe(original)
      await reader.locator(ticketSelectors.closeDetail).click()
      await expect(reader).toHaveURL(new RegExp(`/prj/${f.project.key}/epics`))
      await progress(reader, f.alpha.code, 1, 1)
      await page.reload()
      await progress(page, f.alpha.code, 1, 1)
    }
    finally {
      held.release()
      await observer.close()
      await reader.close()
    }
  })

  test('settled creation, assignment, reassignment, removal and promotion/demotion agree after refresh', async ({ page, e2eContext }) => {
    const f = await setup(e2eContext, page)
    const child = await f.ticket('Settled live child', ['work:PRJ-123'])
    await expect(page.locator(swimlaneSelectors.laneByKey('__none')).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
    await edit(child.path, { phaseEpic: f.alpha.code, status: 'Implemented' })
    await progress(page, f.alpha.code, 1, 1)
    await edit(child.path, { phaseEpic: f.beta.code, refs: '["gh:acme/widgets#42"]', status: 'Approved' })
    await expect(page.locator(swimlaneSelectors.laneByKey(f.beta.code)).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
    await progress(page, f.alpha.code, 0, 0)
    await progress(page, f.beta.code, 0, 1)
    await edit(child.path, { phaseEpic: null, refs: null })
    await expect(page.locator(swimlaneSelectors.laneByKey('__none')).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
    await progress(page, f.beta.code, 0, 0)
    await edit(child.path, { level: 'epic' })
    await expect(page.locator(swimlaneSelectors.laneByKey(child.code))).toBeVisible()
    await expect(page.locator(boardSelectors.ticketByCode(child.code))).toHaveCount(0)
    await edit(child.path, { level: null })
    await expect(page.locator(swimlaneSelectors.laneByKey(child.code))).toHaveCount(0)
    await expect(page.locator(swimlaneSelectors.laneByKey('__none')).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
    await page.reload()
    await expect(page.locator(swimlaneSelectors.laneByKey(child.code))).toHaveCount(0)
    await expect(page.locator(swimlaneSelectors.laneByKey('__none')).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
    await progress(page, f.alpha.code, 0, 0)
    await progress(page, f.beta.code, 0, 0)
  })

  test('burst changes and deletion supersede an older list without resurrecting a child', async ({ page, e2eContext }) => {
    const f = await setup(e2eContext, page)
    const child = await f.ticket('Deleted live child', [])
    await expect(page.locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
    const held = await holdNextRead(page, '**/api/projects/*/tickets/unified')
    try {
      await edit(child.path, { phaseEpic: f.alpha.code })
      await held.wait()
      await edit(child.path, { phaseEpic: f.beta.code, status: 'Implemented' })
      await progress(page, f.beta.code, 1, 1)
      await unlink(child.path)
      await expect(page.locator(boardSelectors.ticketByCode(child.code))).toHaveCount(0)
      await progress(page, f.beta.code, 0, 0)
      await held.drain()
      await expect(page.locator(boardSelectors.ticketByCode(child.code))).toHaveCount(0)
      await progress(page, f.alpha.code, 0, 0)
    }
    finally { held.release() }
  })

  test('creation and immediate assignment converge even when watcher events coalesce', async ({ page, e2eContext }) => {
    const f = await setup(e2eContext, page)
    const child = await f.ticket('Immediately assigned child', [])
    await edit(child.path, { phaseEpic: f.alpha.code, status: 'Implemented' })
    await expect(page.locator(swimlaneSelectors.laneColumn(f.alpha.code, 'Implemented')).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
    await progress(page, f.alpha.code, 1, 1)
    await page.reload()
    await progress(page, f.alpha.code, 1, 1)
  })

  test('pending optimistic write survives an old list and reconciles external assignment after settlement', async ({ page, e2eContext }) => {
    const f = await setup(e2eContext, page)
    const child = await f.ticket('Optimistic live child', [])
    await edit(child.path, { phaseEpic: f.alpha.code })
    const card = page.locator(swimlaneSelectors.laneColumn(f.alpha.code, 'Approved')).locator(boardSelectors.ticketByCode(child.code))
    await expect(card).toBeVisible()
    const oldList = await holdNextRead(page, '**/api/projects/*/tickets/unified')
    let patchHeld = false
    let releasePatch = () => {}
    const gate = new Promise<void>((resolve) => { releasePatch = resolve })
    await page.route(`**/api/projects/*/crs/${child.code}`, async (route) => {
      if (route.request().method() !== 'PATCH') {
        await route.continue()
        return
      }
      const response = await route.fetch()
      const body = await response.body()
      patchHeld = true
      await gate
      await route.fulfill({ response, body }).catch(() => {})
    })
    try {
      await edit(child.path, { priority: 'High' })
      await oldList.wait()
      await card.dragTo(page.locator(swimlaneSelectors.laneColumn(f.alpha.code, 'In Progress')))
      await expect.poll(() => patchHeld).toBe(true)
      await expect(page.locator(swimlaneSelectors.laneColumn(f.alpha.code, 'In Progress')).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
      // Saving project metadata invokes the production project-list refresh.
      // It must not clear this project's pending optimistic ticket state.
      await page.locator(projectSelectors.hamburgerMenu).click()
      await page.locator(projectSelectors.editProjectButton).click()
      await expect(page.locator(projectSelectors.projectNameInput)).toHaveValue('External reference acceptance')
      await page.locator(projectSelectors.projectNameInput).fill('Metadata refreshed while write pending')
      await page.getByLabel('Repository URL').fill('https://example.test/repo')
      await page.locator(projectSelectors.projectSubmitButton).click()
      await expect(page.locator(projectSelectors.successDialog)).toBeVisible()
      await page.locator(projectSelectors.successDoneButton).click()
      await expect(page.locator(projectSelectors.projectSelectorCard(f.project.key))).toContainText('Metadata refreshed while write pending')
      await expect(page.locator(swimlaneSelectors.laneColumn(f.alpha.code, 'In Progress')).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
      await edit(child.path, { phaseEpic: f.beta.code, status: 'In Progress', refs: '["work:PRJ-456"]' })
      await oldList.drain()
      await expect(page.locator(swimlaneSelectors.laneColumn(f.alpha.code, 'In Progress')).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
      releasePatch()
      await expect(page.locator(swimlaneSelectors.laneColumn(f.beta.code, 'In Progress')).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
      await progress(page, f.alpha.code, 0, 0)
      await progress(page, f.beta.code, 0, 1)
      await page.locator(swimlaneSelectors.showBadgesToggle).click()
      await expect(page.locator(boardSelectors.ticketByCode(child.code)).locator(externalReferenceSelectors.link)).toHaveAttribute('href', 'https://jira.example.test/jira/browse/PRJ-456')
      await page.reload()
      await expect(page.locator(swimlaneSelectors.laneColumn(f.beta.code, 'In Progress')).locator(boardSelectors.ticketByCode(child.code))).toBeVisible()
    }
    finally {
      oldList.release()
      releasePatch()
    }
  })

  test('reader rejects older detail content and deletion prevents a late detail resurrection', async ({ page, e2eContext }) => {
    const f = await setup(e2eContext, page)
    await page.locator(swimlaneSelectors.laneOpenEpicByKey(f.alpha.code)).click()
    const content = page.locator(ticketSelectors.content)
    await expect(content).toContainText('Live Alpha Epic.')
    const held = await holdNextRead(page, `**/api/projects/*/crs/${f.alpha.code}`)
    try {
      await writeFile(f.alpha.path, (await readFile(f.alpha.path, 'utf8')).replace('Live Alpha Epic.', 'Older reader body.'))
      await held.wait()
      await writeFile(f.alpha.path, (await readFile(f.alpha.path, 'utf8')).replace('Older reader body.', 'Latest reader body.'))
      await expect(content).toContainText('Latest reader body.')
      await held.drain()
      await expect(content).toContainText('Latest reader body.')
      await expect(content).not.toContainText('Older reader body.')
    }
    finally { held.release() }
    const deletedRead = await holdNextRead(page, `**/api/projects/*/crs/${f.alpha.code}`)
    try {
      await edit(f.alpha.path, { priority: 'High' })
      await deletedRead.wait()
      await unlink(f.alpha.path)
      await expect(content).not.toBeVisible()
      await deletedRead.drain()
      await expect(content).not.toBeVisible()
    }
    finally { deletedRead.release() }
  })

})
