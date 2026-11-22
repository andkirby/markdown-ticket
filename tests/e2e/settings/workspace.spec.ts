import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from "@playwright/test";
import { expect, test } from "../fixtures/test-fixtures.js";
import { buildScenario } from "../setup/index.js";
import { openTicketDetail, openTicketDocument, waitForBoardReady, waitForListReady } from "../utils/helpers.js";
import {
  mainPaneSelectors,
  readerNavigationSelectors,
  sidePaneSelectors,
  subdocSelectors,
  ticketSelectors,
  projectSelectors,
  settingsWorkspaceSelectors as settings,
  sharingSelectors,
} from "../utils/selectors.js";

async function openSettings(page: Page) {
  await page.locator(projectSelectors.hamburgerMenu).click();
  await page.locator(sharingSelectors.settingsButton).click();
  await expect(page.locator(sharingSelectors.settingsModal)).toBeVisible();
}

test("workspace search finds legacy selectors and autosaves complete choices without Save", async ({
  page,
  e2eContext,
}) => {
  const scenario = await buildScenario(e2eContext.projectFactory, "simple");
  await page.goto(`/prj/${scenario.projectCode}`);
  await waitForBoardReady(page);
  const origin = page.url();
  await openSettings(page);
  for (const id of [
    "general",
    "appearance",
    "reading",
    "links",
    "projects",
    "access",
    "system",
  ])
    await expect(page.locator(settings.category(id))).toBeVisible();
  const currentCategory = page.locator(settings.category('general'));
  const selectedFill = await currentCategory.evaluate(element => getComputedStyle(element).backgroundColor);
  await currentCategory.hover();
  await expect.poll(() => currentCategory.evaluate(element => getComputedStyle(element).backgroundColor)).toBe(selectedFill);
  await page.locator(settings.search).fill("ui.projectSelector.visibleCount");
  await page.locator(settings.search).press("Enter");
  const count = page.locator(
    settings.scalar("ui.projectSelector.visibleCount"),
  );
  await expect(count).toBeFocused();
  let writes = 0;
  page.on("request", (request) => {
    if (
      request.method() === "PATCH" &&
      new URL(request.url()).pathname === "/api/config"
    )
      writes++;
  });
  await count.fill("8");
  await count.press("Enter");
  await count.blur();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(writes).toBe(1);
  const selectors = await page.request.get("/api/config/selectors");
  expect(
    (await selectors.json()).selectors.find(
      (entry: { selector: string }) =>
        entry.selector === "ui.projectSelector.visibleCount",
    ).value,
  ).toBe(8);
  await page.locator(settings.close).click();
  await expect(page).toHaveURL(origin);
});

test("load failure never writes defaults and scalar failure retains intent for Retry", async ({
  page,
  e2eContext,
}) => {
  const scenario = await buildScenario(e2eContext.projectFactory, "simple");
  let failReads = true;
  let writes = 0;
  await page.route("**/api/config/selectors", async (route) =>
    failReads
      ? route.fulfill({ status: 500, json: { error: "Unavailable" } })
      : route.continue(),
  );
  await page.route("**/api/config", async (route) => {
    if (route.request().method() !== "PATCH") return route.continue();
    writes++;
    if (writes === 1)
      return route.fulfill({ status: 500, json: { error: "Unavailable" } });
    return route.continue();
  });
  await page.goto(`/prj/${scenario.projectCode}?settings=general`);
  await expect(
    page.getByRole("button", { name: "Retry loading settings" }),
  ).toBeVisible();
  expect(writes).toBe(0);
  failReads = false;
  await page.getByRole("button", { name: "Retry loading settings" }).click();
  const count = page.locator(
    settings.scalar("ui.projectSelector.visibleCount"),
  );
  await expect(count).toBeVisible();
  await count.fill("9");
  await count.blur();
  await expect(
    page.getByRole("button", { name: "Retry", exact: true }),
  ).toBeVisible();
  await expect(count).toHaveValue("9");
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  expect(writes).toBe(2);
});

test("color popover writes a narrow mutation and Escape returns to Settings first", async ({
  page,
  e2eContext,
}) => {
  const scenario = await buildScenario(e2eContext.projectFactory, "simple");
  await page.goto(`/prj/${scenario.projectCode}?settings=appearance`);
  await expect(page.locator(settings.palette)).toBeEnabled();
  await page.locator(settings.palette).click();
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" &&
      response.url().endsWith("/api/config/selector/accent"),
  );
  await page.locator(settings.bluePreset).click();
  expect((await saved).ok()).toBe(true);
  await page.locator(settings.hexInput).fill("#12");
  await page.locator(settings.hexInput).press("Enter");
  await expect(page.getByText(/Enter a valid hex color/u)).toBeVisible();
  await page.locator(settings.hexInput).press("Escape");
  await expect(page.locator(settings.hexInput)).toHaveCount(0);
  await expect(page.locator(sharingSelectors.settingsModal)).toBeVisible();
  await expect(page.locator(settings.palette)).toBeFocused();
  const state = await page.request.get("/api/config/selector");
  expect((await state.json()).selectorState[scenario.projectCode].accent).toBe(
    "#2563eb",
  );
});

test("focused pins and sharing use local Apply and Cancel", async ({
  page,
  e2eContext,
}) => {
  const scenario = await buildScenario(e2eContext.projectFactory, "simple");
  await page.goto(`/prj/${scenario.projectCode}?settings=reading`);
  await page.locator(settings.configurePins).click();
  const editor = page.getByRole("dialog", {
    name: "Pinned ticket documents",
    exact: true,
  });
  await expect(editor).toBeVisible();
  const original = await editor
    .getByLabel("Document 1 short label", { exact: true })
    .inputValue();
  await editor
    .getByLabel("Document 1 short label", { exact: true })
    .fill("Discard this");
  await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.locator(settings.configurePins).click();
  await expect(
    editor.getByLabel("Document 1 short label", { exact: true }),
  ).toHaveValue(original);
  await editor
    .getByLabel("Document 1 short label", { exact: true })
    .fill("Requirements");
  await editor.getByRole("button", { name: "Apply", exact: true }).click();
  await expect(editor).toHaveCount(0);
  await expect(page.locator(sharingSelectors.settingsModal)).toBeVisible();
  await page.locator(settings.category("access")).click();
  await page.locator(settings.changeSharing).click();
  const sharing = page.getByRole("dialog", {
    name: `Project access · ${scenario.projectCode}`,
  });
  await sharing
    .getByLabel("Project access", { exact: true })
    .selectOption("public-readonly");
  await sharing.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByTestId("settings-sharing-summary")).toHaveText(
    "Private",
  );
});

test("narrow and short viewports keep category labels, search and editor actions reachable", async ({
  page,
  e2eContext,
}) => {
  const scenario = await buildScenario(e2eContext.projectFactory, "simple");
  await page.setViewportSize({ width: 390, height: 520 });
  await page.goto(`/prj/${scenario.projectCode}`);
  await waitForBoardReady(page);
  await openSettings(page);
  await expect(page.locator(settings.category("reading"))).toBeVisible();
  await page.locator(settings.category('system')).focus();
  await page.keyboard.press('Tab');
  await expect(page.locator(settings.close)).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator(settings.category('system'))).toBeFocused();
  await page.locator(settings.category("reading")).click();
  await expect(page.locator(settings.search)).toBeVisible();
  await page.locator(settings.configurePins).click();
  const editor = page.getByRole("dialog", {
    name: "Pinned ticket documents",
    exact: true,
  });
  await expect(
    editor.getByRole("button", { name: "Cancel", exact: true }),
  ).toBeInViewport();
  await expect(
    editor.getByRole("button", { name: "Apply", exact: true }),
  ).toBeInViewport();
  expect(
    await page
      .locator(sharingSelectors.settingsModal)
      .evaluate((element) => element.scrollWidth <= element.clientWidth),
  ).toBe(true);
  await editor.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.setViewportSize({ width: 1100, height: 420 });
  await page.locator(settings.category("general")).click();
  await expect(page.locator(settings.defaultView)).toBeVisible();
  await expect(page.locator(settings.close)).toBeInViewport();
});

test("direct query intent and browser Back preserve the originating route", async ({
  page,
  e2eContext,
}) => {
  const scenario = await buildScenario(e2eContext.projectFactory, "simple");
  await page.goto(`/prj/${scenario.projectCode}/list?filter=mine`);
  await waitForListReady(page);
  const origin = page.url();
  await openSettings(page);
  await page.locator(settings.category("appearance")).click();
  await page.goBack();
  await expect(page).toHaveURL(origin);
  await expect(page.locator(sharingSelectors.settingsModal)).toHaveCount(0);
  await page.goto(`${origin}&settings=system`);
  await expect(
    page.getByRole("heading", { name: "System", exact: true }),
  ).toBeVisible();
  await page.locator(settings.close).click();
  await expect(page).toHaveURL(origin);
});

test("read-only sessions cannot mount or index owner Settings via a direct query", async ({
  page,
  e2eContext,
}) => {
  const scenario = await buildScenario(e2eContext.projectFactory, "simple");
  await page.route("**/api/auth/session", (route) =>
    route.fulfill({
      json: {
        authEnabled: true,
        authenticated: false,
        readAuthenticated: true,
        localExempt: false,
      },
    }),
  );
  let ownerRequests = 0;
  page.on("request", (request) => {
    if (
      /\/api\/(config|read-tokens|system\/build)/u.test(
        new URL(request.url()).pathname,
      )
    )
      ownerRequests++;
  });
  await page.goto(
    `/prj/${scenario.projectCode}?settings=appearance&setting=projectAccent`,
  );
  await waitForBoardReady(page);
  await expect(page.locator(sharingSelectors.settingsModal)).toHaveCount(0);
  expect(ownerRequests).toBe(0);
});

test('production Settings styleguide opens the real browser-only workspace without owner requests', async ({ page }, testInfo) => {
  const ownerRequests: string[] = []
  page.on('request', request => { if (/\/api\/(config|read-tokens|system\/build)/u.test(new URL(request.url()).pathname)) ownerRequests.push(request.url()) })
  await page.goto('/src/styleguide.html#settings-workspace')
  await page.getByRole('button', { name: 'Open Settings workspace', exact: true }).click()
  await expect(page.locator(settings.search)).toBeFocused()
  await page.locator(settings.category('appearance')).click()
  await page.getByTestId('settings-theme-dark').click()
  await expect(page.getByTestId('settings-theme-dark')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('html')).toHaveClass(/dark/u)
  await page.mouse.move(0, 0)
  await page.screenshot({ path: testInfo.outputPath('settings-desktop-dark.png'), animations: 'disabled' })
  const chosenTheme = page.getByTestId('settings-theme-dark')
  const selectedColors = await chosenTheme.evaluate(element => [getComputedStyle(element).backgroundColor, getComputedStyle(element).color])
  await chosenTheme.hover()
  await expect.poll(() => chosenTheme.evaluate(element => [getComputedStyle(element).backgroundColor, getComputedStyle(element).color])).toEqual(selectedColors)
  await page.setViewportSize({ width: 390, height: 520 })
  await page.locator(settings.search).fill('Markdown density')
  await page.locator(settings.search).press('Enter')
  await expect(page.getByTestId('settings-markdown-density')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('settings-narrow-dark.png'), animations: 'disabled' })
  expect(ownerRequests).toEqual([])
})

test('reader Settings Cancel, Apply and browser Back preserve both sources and scroll', async ({ page, e2eContext }) => {
  const scenario = await buildScenario(e2eContext.projectFactory, 'simple')
  const code = scenario.crCodes[0]
  const directory = join(scenario.projectDir, 'docs/CRs', code)
  mkdirSync(directory, { recursive: true })
  const body = Array.from({ length: 50 }, (_, index) => `Paragraph ${index}. Keep this reading position.`).join('\n\n')
  writeFileSync(join(directory, 'requirements.md'), `# Requirements\n\n${body}`)
  writeFileSync(join(directory, 'tasks.md'), `# Tasks\n\n${body}`)
  await page.request.patch('/api/config', { headers: { 'X-MDT-Owner-Intent': '1' }, data: { selector: 'ui.reader.pinnedDocuments', value: [{ path: 'requirements.md' }, { path: 'tasks.md' }] } })
  await page.goto(`/prj/${scenario.projectCode}`)
  await waitForBoardReady(page)
  await openTicketDetail(page, code)
  const detail = page.locator(ticketSelectors.detailPanel)
  await page.locator(readerNavigationSelectors.mainShortcuts).getByRole('button', { name: 'Open Requirements (requirements.md) in left pane', exact: true }).click()
  await expect(detail.locator(subdocSelectors.content).first()).toContainText('Paragraph 49')
  await openTicketDocument(detail, 'tasks', { beside: true })
  const main = detail.locator(`.ticket-viewer-content > ${subdocSelectors.content}`)
  const side = page.locator(sidePaneSelectors.scroll)
  await expect.poll(() => main.evaluate(element => { element.scrollTop = 180; return element.scrollTop })).toBe(180)
  await expect.poll(() => side.evaluate(element => { element.scrollTop = 120; return element.scrollTop })).toBe(120)
  const source = page.url()
  const sidePath = await page.locator(sidePaneSelectors.path).textContent()
  const openPins = async () => {
    await page.locator(mainPaneSelectors.pickerTrigger).click()
    await page.locator(readerNavigationSelectors.mainConfigure).click()
    await expect(page.getByRole('dialog', { name: 'Pinned ticket documents', exact: true })).toBeVisible()
    expect(await detail.evaluate(element => element.closest<HTMLElement>('.ticket-detail-modal')?.inert)).toBe(true)
  }
  await openPins()
  await page.getByRole('dialog', { name: 'Pinned ticket documents', exact: true }).getByRole('button', { name: 'Cancel', exact: true }).click()
  await expect(page).toHaveURL(source)
  await expect(page.locator(mainPaneSelectors.pickerTrigger)).toBeFocused()
  await openPins()
  const editor = page.getByRole('dialog', { name: 'Pinned ticket documents', exact: true })
  await editor.getByLabel('Document 1 short label', { exact: true }).fill('Needs')
  await editor.getByRole('button', { name: 'Apply', exact: true }).click()
  await expect(editor).toHaveCount(0)
  await expect(page).toHaveURL(source)
  await expect(page.locator(sidePaneSelectors.path)).toHaveText(sidePath ?? '')
  await expect.poll(() => main.evaluate(element => element.scrollTop)).toBe(180)
  await expect.poll(() => side.evaluate(element => element.scrollTop)).toBe(120)
  await expect(page.locator(readerNavigationSelectors.mainShortcuts)).toContainText('Needs')
  await openPins()
  await page.goBack()
  await expect(page).toHaveURL(source)
  await expect(page.locator(sharingSelectors.settingsModal)).toHaveCount(0)
  await expect(page.locator(sidePaneSelectors.path)).toHaveText(sidePath ?? '')
  await expect.poll(() => main.evaluate(element => element.scrollTop)).toBe(180)
})
