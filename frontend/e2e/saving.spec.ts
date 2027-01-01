import { expect, test, type Page } from '@playwright/test'
import { addBakeryPoints, reply } from './helpers'

const readStorage = (page: Page) => page.evaluate(() => localStorage.getItem('briefready'))

test('a reload keeps the work, and the open questions still work', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: '3 Ask' }).click()
  await page.getByRole('button', { name: 'Make the next questions' }).click()
  await expect(page.getByRole('heading', { name: 'Question set S1' })).toBeVisible()
  await page.reload()
  await expect(page.getByText('Your saved brief is open again.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Question set S1' })).toBeVisible()
  await reply(page, 'S1: 1B')
  await expect(page.locator('.counts')).toContainText('3 Confirmed2 Unclear4 Missing')
})

test('delete my data removes everything', async ({ page }) => {
  await addBakeryPoints(page)
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Delete my data' }).click()
  await expect(page.getByText('Your data was deleted')).toBeVisible()
  await expect(page.getByLabel('Client’s request')).toHaveValue('')
  expect(await readStorage(page)).toBeNull()
  await page.reload()
  await expect(page.getByRole('button', { name: '2 Review' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Delete my data' })).toHaveCount(0)
})

for (const text of ['{broken', '{"version":1,"step":"Brief","project":{"original_request":"Need a website"}}']) {
  test(`damaged work is explained and not thrown away: ${text.slice(0, 12)}`, async ({ page }) => {
    await page.goto('/brief')
    await page.evaluate((value) => localStorage.setItem('briefready', value), text)
    await page.reload()
    await expect(page.getByRole('alert')).toContainText('could not be read')
    expect(await readStorage(page)).toBe(text)
    await page.getByRole('button', { name: 'Bakery website' }).click()
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Start by hand' }).click()
    await expect(page.locator('.counts')).toBeVisible()
    expect(await readStorage(page)).toContain('bakery')
  })
}

test('changed storage cannot make a point Confirmed', async ({ page }) => {
  await addBakeryPoints(page)
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('briefready')!)
    for (const point of saved.project.points) {
      point.status = 'confirmed'
      point.reasons = []
    }
    localStorage.setItem('briefready', JSON.stringify(saved))
  })
  await page.reload()
  await expect(page.locator('.counts')).toContainText('2 Confirmed')
})

test('when the server does not answer, saved work can be opened later', async ({ page }) => {
  await addBakeryPoints(page)
  await page.route('**/api/points', (route) => route.abort())
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('could not be opened yet')
  expect(await readStorage(page)).toContain('bakery')
  await page.unroute('**/api/points')
  await page.getByRole('button', { name: 'Open my saved brief' }).click()
  await expect(page.locator('.counts')).toContainText('2 Confirmed3 Unclear4 Missing')
})

test('a full browser says that work is not saved', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new DOMException('full', 'QuotaExceededError')
    }
  })
  await page.goto('/brief')
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await expect(page.getByRole('alert')).toContainText('did not let us save')
})

test('a change in another tab is noticed', async ({ page, context }) => {
  await addBakeryPoints(page)
  const other = await context.newPage()
  await other.goto('/brief')
  await expect(other.locator('.counts')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await other.getByRole('button', { name: 'Remove Menu page' }).click()
  await expect(page.getByRole('alert')).toContainText('changed or deleted in another tab')
})
