import type { Page } from '@playwright/test'
import { request as httpRequest } from 'node:http'
import { expect, test } from './fixtures/test-fixtures.js'
import { buildScenario } from './setup/index.js'
import { openTicketDetail, waitForBoardReady } from './utils/helpers.js'
import { markdownRenderingFixture } from './utils/markdown-fixtures.js'
import { markdownSelectors, ticketSelectors } from './utils/selectors.js'

function getSseHeaders(url: string, origin: string): Promise<{ statusCode: number | undefined, headers: Record<string, string | string[] | undefined> }> {
  return new Promise((resolve, reject) => {
    const req = httpRequest(url, { headers: { Origin: origin } }, (res) => {
      resolve({
        statusCode: res.statusCode,
        headers: res.headers,
      })
      res.destroy()
      req.destroy()
    })

    req.setTimeout(1000, () => {
      req.destroy(new Error('SSE response did not start within timeout'))
    })
    req.on('error', reject)
    req.end()
  })
}

test.describe('Security hardening', () => {
  test('SSE stream allows GET /api/events from a configured browser origin', async ({ e2eContext }) => {
    const response = await getSseHeaders(`${e2eContext.backendUrl}/api/events`, 'http://localhost:6173')

    expect(response.statusCode).toBe(200)
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:6173')
    expect(response.headers['access-control-allow-origin']).not.toBe('*')
  })

  test('Devtools stream allows GET from a configured browser origin', async ({ e2eContext }) => {
    const response = await getSseHeaders(`${e2eContext.backendUrl}/api/devtools/logs/stream`, 'http://localhost:6173')

    expect(response.statusCode).toBe(200)
    expect(response.headers['access-control-allow-origin']).toBe('http://localhost:6173')
    expect(response.headers['access-control-allow-origin']).not.toBe('*')
  })

  test('directory browse denies outside root and allows inside root', async ({ request, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')

    const outside = await request.get(`${e2eContext.backendUrl}/api/directories?path=${encodeURIComponent('/etc')}`)

    expect(outside.status()).toBe(403)
    expect(await outside.json()).not.toHaveProperty('directories')

    const inside = await request.get(`${e2eContext.backendUrl}/api/directories?path=${encodeURIComponent(scenario.projectDir)}`)

    expect(inside.status()).toBe(200)
    expect((await inside.json()).directories).toBeDefined()
  })
})

interface PolicyProbeWindow {
  __cspViolations: string[]
  __inlineRan?: boolean
  __handlerRan?: boolean
  __urlRan?: boolean
}

/**
 * Records every policy violation from the first navigation onward. Init
 * scripts and `page.evaluate` are injected by the driver and are not subject
 * to the page policy.
 */
async function recordPolicyViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.addInitScript(() => {
    const probe = window as unknown as PolicyProbeWindow
    probe.__cspViolations = []
    document.addEventListener('securitypolicyviolation', (event) => {
      probe.__cspViolations.push(`${event.effectiveDirective} ${event.blockedURI} at ${event.sourceFile}:${event.lineNumber}`)
    })
  })
  return () => page.evaluate(() => (window as unknown as PolicyProbeWindow).__cspViolations)
}

test.describe('App shell Content-Security-Policy', () => {
  test('blocks script that is not part of the bundle', async ({ page, e2eContext }) => {
    const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
    const violations = await recordPolicyViolations(page)

    await page.goto(`/prj/${scenario.projectCode}`)
    await waitForBoardReady(page)
    expect(await violations()).toEqual([])

    // The three ways markup that slipped past sanitization would execute.
    await page.evaluate(() => {
      const inline = document.createElement('script')
      inline.textContent = 'window.__inlineRan = true'
      document.body.append(inline)

      const holder = document.createElement('div')
      holder.innerHTML = '<img src="data:image/gif;base64,AAAA" onerror="window.__handlerRan = true">'
      document.body.append(holder)

      const link = document.createElement('a')
      link.href = 'javascript:void(window.__urlRan = true)'
      document.body.append(link)
      link.click()
    })

    await expect.poll(violations).toHaveLength(3)
    expect(await page.evaluate(() => {
      const probe = window as unknown as PolicyProbeWindow
      return [probe.__inlineRan, probe.__handlerRan, probe.__urlRan]
    })).toEqual([undefined, undefined, undefined])
  })

  test('renders markdown, Mermaid and highlighted code without violations', async ({ page, e2eContext }) => {
    const project = await e2eContext.projectFactory.createProject('empty', {
      name: 'Policy Rendering',
    })
    const ticket = await e2eContext.projectFactory.createTestCR(project.key, {
      title: 'Render rich markdown under the policy',
      type: 'Bug Fix',
      status: 'Proposed',
      priority: 'High',
      content: markdownRenderingFixture,
    })
    const violations = await recordPolicyViolations(page)

    await page.goto(`/prj/${project.key}`)
    await waitForBoardReady(page)
    await openTicketDetail(page, ticket.crCode!)

    const content = page.locator(ticketSelectors.content)
    await expect(content.locator(markdownSelectors.mermaidContainer)).toContainText('Render')
    await expect(content.locator(markdownSelectors.codeBlock)).toContainText('const total = 1 + 2')
    expect(await violations()).toEqual([])
  })
})
