import { expect, test } from '@playwright/test'

for (const state of ['idle', 'working', 'needs_input', 'ready', 'blocked']) {
  test(`${state} renders inside the desktop viewport`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(`/?state=${state}`)
    const root = page.locator('[data-dsh-whale-pet]')
    await expect(root).toBeVisible()
    const pet = root.getByRole('button')
    const box = await pet.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(1440)
    expect(box!.y + box!.height).toBeLessThanOrEqual(900)
    const screenshot = await page.screenshot()
    expect(screenshot.byteLength).toBeGreaterThan(10_000)
    await testInfo.attach(`${state}-desktop`, { body: screenshot, contentType: 'image/png' })
  })
}

for (const viewport of [{ width: 1024, height: 768 }, { width: 375, height: 812 }]) {
  test(`panel stays usable at ${viewport.width}x${viewport.height}`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport)
    await page.goto('/?state=needs_input')
    await page.getByRole('button', { name: /current state/i }).click()
    const panel = page.getByRole('region', { name: 'Whale Girl' })
    await expect(panel).toBeVisible()
    const box = await panel.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width)
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height)
    const screenshot = await page.screenshot()
    await testInfo.attach(`panel-${viewport.width}`, { body: screenshot, contentType: 'image/png' })
  })
}

test.describe('reduced motion', () => {
  test('freezes the working frame and renders in dark mode', async ({ page }, testInfo) => {
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' })
    await page.goto('/?state=working')
    const image = page.locator('.dwp-image')
    const first = await image.getAttribute('src')
    await page.waitForTimeout(700)
    expect(await image.getAttribute('src')).toBe(first)
    const screenshot = await page.screenshot()
    await testInfo.attach('working-dark-reduced', { body: screenshot, contentType: 'image/png' })
  })
})
