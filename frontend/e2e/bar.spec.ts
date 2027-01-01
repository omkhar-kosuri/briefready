import { expect, test, type Page } from '@playwright/test'
import { addBakeryPoints, noSidewaysScroll } from './helpers'

/** At the top, in the middle and at the end: the page itself must stop where the bar starts. */
async function barCoversNothing(page: Page, bar: string) {
  const top = (await page.locator(bar).boundingBox())!.y
  for (const part of [0, 0.5, 1]) {
    const end = await page.evaluate((part) => {
      const root = document.getElementById('root')!
      root.scrollTop = part * (root.scrollHeight - root.clientHeight)
      return root.getBoundingClientRect().bottom
    }, part)
    expect(end).toBeLessThanOrEqual(top + 0.5)
  }
  // The last words of the page can be read.
  const last = page.locator('main :is(p, button, a):visible').filter({ hasNot: page.locator('*') }).last()
  await last.scrollIntoViewIfNeeded()
  await expect(last).toBeInViewport({ ratio: 1 })
  await noSidewaysScroll(page)
}

test('the bottom bar never covers the page', async ({ page }) => {
  await page.goto('/')
  await barCoversNothing(page, '.assistant-corner')
  await page.goto('/brief')
  await barCoversNothing(page, '.assistant-corner')
  await addBakeryPoints(page)
  for (const step of ['1 Home', '2 Review', '3 Ask', '4 Brief']) {
    await page.getByRole('button', { name: step }).click()
    await barCoversNothing(page, '.next-bar')
  }
})

test('the keyboard scrolls the page, also right after it opens', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 400 })
  await page.goto('/brief')
  await page.getByText('The server is running').waitFor()
  await page.keyboard.press('PageDown')
  await expect.poll(() => page.evaluate(() => document.getElementById('root')!.scrollTop)).toBeGreaterThan(50)
})
