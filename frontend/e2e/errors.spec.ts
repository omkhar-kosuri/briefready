import { expect, test } from '@playwright/test'
import { addBakeryPoints, noSidewaysScroll, show } from './helpers'

test('a long request works, and a longer one is explained', async ({ page }) => {
  await page.goto('/brief')
  const box = page.getByLabel('Client’s request')
  await box.fill('🍞'.repeat(6001))
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await expect(page.getByRole('alert')).toContainText('too long')
  // One word without spaces is the hardest text to fit on a phone.
  await box.fill(`Website ${'w'.repeat(5992)}`)
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await expect(page.locator('.counts')).toContainText('5 Missing')
  await noSidewaysScroll(page)
  await page.getByLabel('Client’s exact words').fill('w'.repeat(5992))
  await page.getByLabel('Short name').fill('w'.repeat(120))
  await page.getByRole('button', { name: 'Add point' }).click()
  await expect(page.locator('.counts')).toContainText('1 Unclear')
  await noSidewaysScroll(page)
  await page.getByRole('button', { name: '4 Brief' }).click()
  await expect(page.getByRole('heading', { name: 'Open points' })).toBeVisible()
  await noSidewaysScroll(page)
})

test('markup in the text is shown as text', async ({ page }) => {
  await page.goto('/brief')
  const text = '<img src=x onerror="document.title=1"> <b>A shop</b> & more'
  await page.getByLabel('Client’s request').fill(text)
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await show(page, 'Request')
  await expect(page.locator('.request-text')).toHaveText(text)
  await expect(page.locator('.request-text img, .request-text b')).toHaveCount(0)
})

test('losing the connection keeps the work, and trying again helps', async ({ page, context }) => {
  await addBakeryPoints(page)
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Remove Menu page' }).click()
  await expect(page.getByRole('alert')).toContainText('cannot be reached. Your work is still here')
  await expect(page.locator('.counts')).toContainText('2 Confirmed')
  await context.setOffline(false)
  await page.getByRole('button', { name: 'Remove Menu page' }).click()
  await expect(page.locator('.counts')).toContainText('1 Confirmed')
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('a server problem gives a short message without details', async ({ page }) => {
  await page.route('**/api/points', (route) => route.fulfill({ status: 500, body: 'Traceback: secret' }))
  await page.goto('/brief')
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await expect(page.getByRole('alert')).toHaveText('Something went wrong. Please try again.')
  await expect(page.getByLabel('Client’s request')).toHaveValue(/bakery/)
})

test('a silent server is explained, and then the wait ends', async ({ page }) => {
  await page.route('**/api/points', () => {}) // never answers
  await page.addInitScript(() => {
    // Wait 9 seconds instead of 90.
    const real = AbortSignal.timeout.bind(AbortSignal)
    AbortSignal.timeout = (time) => real(time / 10)
  })
  await page.goto('/brief')
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await expect(page.getByText('Still working')).toBeVisible()
  await expect(page.getByRole('alert')).toContainText('did not answer in time', { timeout: 15_000 })
  await expect(page.getByRole('button', { name: 'Start by hand' })).toBeEnabled()
})
