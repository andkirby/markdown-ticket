/**
 * MDT-301 (AC-4): when the system drops file events, the watcher compares the
 * project's files again and the browser gets one "resync" message instead of
 * one message per file. The board then shows what is on disk.
 *
 * macOS only: the backend's `/_e2e/watchers/dropped-events` seam discards file
 * events and then reports them as dropped, which is what the system does when
 * a watcher falls behind.
 */

import { promises as fs } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '../fixtures/test-fixtures.js'
import { buildScenario } from '../setup/index.js'
import { waitForBoardReady } from '../utils/helpers.js'
import { boardSelectors } from '../utils/selectors.js'
import { captureSSEEvents, modifyTicketFile, waitForSSEEvent } from '../utils/sse-helpers.js'

interface CapturedEvent { type: string, data: { projectId?: string, filename?: string } }

test.describe('SSE resync after dropped file events', () => {
  test('one resync message brings the board in line with the files on disk', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const { projectCode, projectDir, crCodes } = scenario
    const [edited, deleted] = crCodes
    const crsDir = join(projectDir, 'docs', 'CRs')

    await page.goto(`/prj/${projectCode}`)
    await waitForBoardReady(page)
    await expect(page.locator(boardSelectors.ticketByCode(deleted))).toBeVisible()
    // Starts the capture and empties it. The app's own stream is already
    // connected, so the project's watchers are running.
    await captureSSEEvents(page)
    // Starting the watchers makes the server check ticket identities, which
    // ends in a refetch of its own. Let that pass, so that the refetch seen
    // below can only come from the resync.
    await page.waitForTimeout(2000)

    const supported = await e2eContext.fileWatcher.setDroppingFileEvents(true)
    test.skip(!supported, 'the dropped-events seam needs the macOS watch backend')
    try {
      await modifyTicketFile(projectDir, edited, { title: 'Edited while events were dropped' })
      const deletedFile = (await fs.readdir(crsDir)).find(name => name.startsWith(`${deleted}-`) || name === `${deleted}.md`)
      await fs.rm(join(crsDir, deletedFile!))

      // Nothing reaches the browser while events are dropped.
      await page.waitForTimeout(1000)
      await expect(page.locator(boardSelectors.ticketByCode(deleted))).toBeVisible()
    }
    finally {
      await e2eContext.fileWatcher.setDroppingFileEvents(false)
    }

    await waitForSSEEvent(page, 'resync', { projectId: projectCode })
    await expect(page.locator(boardSelectors.ticketByCode(edited))).toContainText('Edited while events were dropped', { timeout: 10000 })
    await expect(page.locator(boardSelectors.ticketByCode(deleted))).toHaveCount(0)

    // Later rescans would show up as further messages.
    await page.waitForTimeout(1500)
    const events = (await captureSSEEvents(page) as CapturedEvent[]).filter(event => event.data?.projectId === projectCode)
    expect(events.filter(event => event.type === 'resync')).toHaveLength(1)
    expect(events.filter(event => event.type === 'file-change' && [`${edited}.md`, `${deleted}.md`].includes(event.data.filename ?? ''))).toEqual([])
  })
})
