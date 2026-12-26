import { expect, test, type Page } from '@playwright/test'

async function answer(page: Page, value: string) {
  const input = page.getByRole('textbox')
  await input.fill(value)
  await input.press('Enter')
}

test('plays both sample rounds and replays locally without contacting a game service', async ({ page, baseURL }) => {
  const unexpected: string[] = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.origin !== baseURL || url.pathname.startsWith('/api/')) unexpected.push(url.pathname)
  })
  page.on('pageerror', error => unexpected.push(error.message))
  page.on('response', response => { if (!response.ok()) unexpected.push(String(response.status())) })
  await page.goto('/')
  await page.getByRole('button', { name: 'Play demo' }).click()
  await answer(page, 'Pluto')
  await expect(page.getByRole('alert')).toContainText('Try again')
  for (const name of ['Neptune', 'Waning crescent', 'Beryllium', 'Candela', 'Indigo', 'Capricorn', 'Thursday']) {
    await answer(page, name)
  }
  await expect(page.getByText('700 / 700 TT')).toBeVisible()
  await expect(page.locator('.comparison')).toContainText('sample opponents')
  await page.locator('.breakdown-row').first().click()
  await expect(page.locator('.review-chip.matched')).toContainText('Neptune')
  await page.getByRole('button', { name: 'Play round 2' }).click()
  for (const name of ['Europe', 'Pacific', 'Knight', 'Sight', 'Blue', 'Six', 'June']) await answer(page, name)
  await expect(page.locator('.breakdown-row')).toHaveCount(7)
  await expect(page.locator('.comparison')).toHaveCount(1)
  await expect(page.locator('.review-detail')).toHaveCount(0)
  for (const width of [375, 768, 1440]) {
    await page.setViewportSize({ width, height: 850 })
    await expect(page.getByRole('button', { name: 'Replay round 2' })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
  await page.getByRole('button', { name: 'Replay round 2' }).click()
  await expect(page.locator('#progress')).toContainText('Prompt 1 of 7')
  await expect(page.locator('.slots .earned')).toHaveCount(0)
  expect(unexpected).toEqual([])
})

test('times out an unanswered prompt and moves to the next one', async ({ page }) => {
  await page.clock.install()
  await page.goto('/')
  await page.getByRole('button', { name: 'Play demo' }).click()
  await page.clock.fastForward(26_000)
  await expect(page.locator('#progress')).toContainText('Prompt 2 of 7')
  await expect(page.locator('.slots li').first()).toHaveText('0')
})

test('animates ascent and settles into the next prompt with motion enabled', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Play demo' }).click()
  await answer(page, 'Neptune')
  await expect(page.locator('.gain')).toContainText('One in Lumenion +100 TT')
  await expect(page.locator('#progress')).toContainText('Prompt 2 of 7', { timeout: 6000 })
  await expect(page.locator('.score .counter__sr')).toHaveText('100 TT')
})
