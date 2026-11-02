import { expect, test } from '../fixtures/test-fixtures.js'

for (const theme of ['light', 'dark']) {
  test(`shared scrollbar appearance and native/Radix scrolling — ${theme}`, async ({ page }, testInfo) => {
    await page.goto('/src/styleguide.html#scrollbars')
    await page.evaluate(dark => document.documentElement.classList.toggle('dark', dark), theme === 'dark')
    const native = page.locator('[data-scrollbar-case="native"]')
    const custom = page.locator('[data-scrollbar-case="radix"]')
    const viewport = custom.locator('[data-radix-scroll-area-viewport]')
    await expect(native).toBeVisible()
    await native.scrollIntoViewIfNeeded()

    // Preserve both real native axes, including keyboard access to wide content.
    await native.evaluate(el => { el.scrollTop = 100; el.scrollLeft = 100 })
    expect(await native.evaluate(el => el.scrollTop)).toBe(100)
    expect(await native.evaluate(el => el.scrollLeft)).toBe(100)
    await native.focus()
    await page.keyboard.press('ArrowDown')
    await expect.poll(() => native.evaluate(el => el.scrollTop)).toBeGreaterThan(100)

    // Board-style custom bars keep their own viewport and hover lifecycle.
    await viewport.evaluate(el => { el.scrollTop = 150 })
    expect(await viewport.evaluate(el => el.scrollTop)).toBe(150)
    expect(await viewport.evaluate(el => getComputedStyle(el).scrollbarWidth)).toBe('none')
    await custom.hover()
    const track = custom.locator('.scroll-area__track')
    const thumb = custom.locator('.scroll-area__thumb')
    await expect(track).toBeVisible()
    const nativeThumb = await native.evaluate(el => getComputedStyle(el, '::-webkit-scrollbar-thumb').backgroundColor)
    await expect(thumb).toHaveCSS('background-color', nativeThumb)
    await expect(track).toHaveCSS('width', await native.evaluate(el => getComputedStyle(el, '::-webkit-scrollbar').width))
    await thumb.hover()
    await expect.poll(() => thumb.evaluate(el => getComputedStyle(el).backgroundColor)).not.toBe(nativeThumb)
    await page.screenshot({ path: testInfo.outputPath(`scrollbars-${theme}.png`) })
    await page.mouse.move(0, 0)
    await expect(track).toBeHidden()

    // Explicit hidden strips still override the global native presentation.
    await native.evaluate(el => el.classList.add('scrollbar-hide'))
    expect(await native.evaluate(el => getComputedStyle(el, '::-webkit-scrollbar').display)).toBe('none')
    await page.emulateMedia({ forcedColors: 'active' })
    expect(await native.evaluate(el => getComputedStyle(el).scrollbarColor)).toBe('auto')
  })
}
