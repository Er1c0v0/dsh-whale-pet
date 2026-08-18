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
    const image = page.locator('.dwp-petArt .dwp-image')
    const first = await image.getAttribute('src')
    await page.waitForTimeout(700)
    expect(await image.getAttribute('src')).toBe(first)
    const screenshot = await page.screenshot()
    await testInfo.attach('working-dark-reduced', { body: screenshot, contentType: 'image/png' })
  })

  test('keeps the idle greeting without transforming the pet', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/?state=idle')
    const pet = page.getByRole('button', { name: /current state/i })
    await pet.hover()
    await expect(page.getByText("I'm right here!")).toBeVisible()
    await expect(page.locator('.dwp-petArt .dwp-image')).toHaveCSS('transform', 'none')
  })

  test('switches collapse state immediately without transitions', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.goto('/?state=idle')
    await page.getByRole('button', { name: /current state/i }).click()
    await page.getByRole('button', { name: 'Collapse pet' }).click()
    const shell = page.locator('.dwp-shell')
    await expect(page.getByRole('button', { name: 'Restore pet' })).toBeVisible()
    await expect(shell).toHaveCSS('width', '96px')
    await expect(shell).toHaveCSS('transition-duration', '0s')
    await expect(page.locator('.dwp-art').first()).toHaveCSS('transition-duration', '0s')
  })
})

test('ready animation advances through all five generated frames', async ({ page }) => {
  await page.clock.install()
  await page.goto('/?state=ready')
  const image = page.locator('.dwp-petArt .dwp-image')
  for (const index of [0, 1, 2, 3, 4]) {
    await expect(image).toHaveAttribute('data-frame-index', String(index))
    if (index < 4) await page.clock.runFor(160)
  }
})

test('idle hover responds and collapsed launcher uses the 96px chibi asset', async ({ page }, testInfo) => {
  await page.goto('/?state=idle')
  const pet = page.getByRole('button', { name: /current state/i })
  await expect.poll(async () => (await pet.boundingBox())?.width).toBe(256)
  await expect.poll(async () => (await pet.boundingBox())?.height).toBe(256)
  await pet.hover()
  await expect(page.getByText("I'm right here!")).toBeVisible()
  await pet.click()
  await page.getByRole('button', { name: 'Collapse pet' }).click()
  const launcher = page.getByRole('button', { name: 'Restore pet' })
  await expect(launcher).toBeVisible()
  const shell = page.locator('.dwp-shell')
  await expect(shell).toHaveCSS('transition-property', 'left, top, width, height')
  await expect.poll(async () => (await launcher.boundingBox())?.width).toBe(96)
  await expect.poll(async () => (await launcher.boundingBox())?.height).toBe(96)
  await expect(launcher.locator('[data-asset="launcher"]')).toHaveAttribute('data-asset', 'launcher')
  await expect(page.locator('.dwp-petArt')).toHaveCSS('opacity', '0')
  await expect(page.locator('.dwp-launcherArt')).toHaveCSS('opacity', '1')
  await expect(page.locator('.dwp-imageMotion')).toHaveCSS('animation-name', 'none')
  await launcher.click()
  const restored = page.getByRole('button', { name: /current state/i })
  await expect.poll(async () => (await restored.boundingBox())?.width).toBe(256)
  await expect(page.locator('.dwp-petArt')).toHaveCSS('opacity', '1')
  await expect(page.locator('.dwp-launcherArt')).toHaveCSS('opacity', '0')
  const screenshot = await page.screenshot()
  await testInfo.attach('collapsed-chibi', { body: screenshot, contentType: 'image/png' })
})

test('idle hover plays the three-pose wave once', async ({ page }, testInfo) => {
  await page.clock.install()
  await page.goto('/?state=idle')
  const pet = page.getByRole('button', { name: /current state/i })
  const image = page.locator('.dwp-petArt .dwp-image')
  const awakeSource = await image.getAttribute('src')
  await pet.hover()
  await expect(image).toHaveAttribute('data-wave-frame-index', '0')
  await page.clock.runFor(80)
  await expect(image).toHaveAttribute('data-wave-frame-index', '1')
  await page.clock.runFor(130)
  await expect(image).toHaveAttribute('data-wave-frame-index', '2')
  const highPoint = await page.screenshot()
  await testInfo.attach('idle-hover-wave-high-point', { body: highPoint, contentType: 'image/png' })
  await page.clock.runFor(180)
  await page.clock.runFor(120)
  await page.clock.runFor(100)
  await expect(image).not.toHaveAttribute('data-wave-frame-index')
  expect(await image.getAttribute('src')).toBe(awakeSource)
})

test('idle pet sleeps after 40 seconds and startles awake on hover', async ({ page }, testInfo) => {
  await page.clock.install()
  await page.goto('/?state=idle')
  const shell = page.locator('.dwp-shell')
  const image = page.locator('.dwp-petArt .dwp-image')
  const awakeSource = await image.getAttribute('src')
  await expect(shell).toHaveAttribute('data-idle-phase', 'awake')
  await page.clock.runFor(40_000)
  await expect(shell).toHaveAttribute('data-idle-phase', 'drowsy')
  await page.clock.runFor(650)
  await expect(shell).toHaveAttribute('data-idle-phase', 'sleeping')
  const sleepSource = await image.getAttribute('src')
  expect(sleepSource).not.toBe(awakeSource)
  await expect(page.locator('.dwp-sleepZzz')).toContainText('Zzz')
  const sleeping = await page.screenshot()
  await testInfo.attach('idle-sleeping', { body: sleeping, contentType: 'image/png' })

  await page.getByRole('button', { name: /current state/i }).hover()
  await expect(shell).toHaveAttribute('data-idle-phase', 'waking')
  expect(await image.getAttribute('src')).not.toBe(sleepSource)
  await expect(page.getByText("Oh—you’re here!")).toBeVisible()
  const waking = await page.screenshot()
  await testInfo.attach('idle-waking', { body: waking, contentType: 'image/png' })
})

for (const viewport of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
  test(`work bubble stays inside ${viewport.width}x${viewport.height}`, async ({ page }, testInfo) => {
    await page.setViewportSize(viewport)
    await page.goto('/?state=working')
    const bubble = page.locator('.dwp-bubble')
    await expect(bubble).toContainText('Checking project status')
    const box = await bubble.boundingBox()
    const petBox = await page.getByRole('button', { name: /current state/i }).boundingBox()
    expect(box).not.toBeNull()
    expect(petBox).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.y).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width)
    expect(box!.y + box!.height).toBeLessThanOrEqual(viewport.height)
    await expect(bubble).toHaveAttribute('data-placement', 'above-left')
    expect(box!.y + box!.height).toBeLessThan(petBox!.y)
    const screenshot = await page.screenshot()
    await testInfo.attach(`work-bubble-${viewport.width}`, { body: screenshot, contentType: 'image/png' })
  })
}

test('work bubble moves below-right when the pet is at the top-left', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('dsh-whale-pet/preferences/v1', JSON.stringify({
      version: 1,
      position: { xRatio: 0, yRatio: 0 },
      collapsed: false,
    }))
  })
  await page.setViewportSize({ width: 1024, height: 768 })
  await page.goto('/?state=working')
  const bubble = page.locator('.dwp-bubble')
  const pet = page.getByRole('button', { name: /current state/i })
  await expect(bubble).toHaveAttribute('data-placement', 'below-right')
  const box = await bubble.boundingBox()
  const petBox = await pet.boundingBox()
  expect(box).not.toBeNull()
  expect(petBox).not.toBeNull()
  expect(box!.y).toBeGreaterThan(petBox!.y + petBox!.height)
})

test('work bubble preserves Chinese call view detail', async ({ page }) => {
  await page.goto('/?state=working&locale=zh')
  await expect(page.locator('.dwp-bubble')).toContainText('正在检查项目状态')
})
