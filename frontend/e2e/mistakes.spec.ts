import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { addPoint, noSidewaysScroll } from './helpers'

// These tests use the real app and adapter with fixed answers in place of Claude.
test.skip(Boolean(process.env.PUBLIC_URL), 'The public site has no fixed answers.')

const checker = (page: Page) => page.getByRole('region', { name: 'Mistake Checker' })
const warnings = (page: Page) => checker(page).getByRole('list', { name: 'Warnings' }).getByRole('listitem')
const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true }).click()

test.beforeEach(async ({ page }, info) => {
  await page.setExtraHTTPHeaders({ 'X-Forwarded-For': info.testId })
  await page.goto('http://127.0.0.1:8124/brief')
  await page.getByText(/AI is set up/).waitFor()
  await page.getByLabel('Client’s request').fill('Need a menu page. We close on Mondays.')
  await press(page, 'Start by hand')
  await addPoint(page, { words: 'a menu page', name: 'Menu page', confirmed: true })
})

test('it warns, changes nothing, and Fix and Ignore leave the choice to the user', async ({ page }) => {
  const counts = await page.locator('.counts').innerText()
  await press(page, 'Check for mistakes')
  await expect(warnings(page)).toHaveCount(2)
  await expect(checker(page)).not.toContainText('We want an app')
  await expect(checker(page)).toContainText('it can be wrong')
  await expect(page.getByRole('button', { name: 'Check for mistakes' })).toHaveCount(0)
  expect(await page.locator('.counts').innerText()).toBe(counts)
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((each) => each.id)).toEqual([])
  await noSidewaysScroll(page)

  await press(page, /^Fix: A guess\?/)
  const row = page.getByRole('listitem').filter({ hasText: 'Menu page' }).first()
  await expect(row).toBeFocused()
  // The fixed request at the top must not cover it.
  await expect
    .poll(() =>
      row.evaluate((element) => {
        const { left, top } = element.getBoundingClientRect()
        return element.contains(document.elementFromPoint(left + 20, top + 20))
      }),
    )
    .toBe(true)
  await expect(page.locator('mark')).toHaveText('a menu page')
  await press(page, /^Ignore: A guess\?/)
  await expect(warnings(page)).toHaveCount(1)

  await press(page, /^Fix: Missed point\?/)
  await expect(page.getByLabel('Client’s exact words')).toBeFocused()
  await expect(page.getByLabel('Client’s exact words')).toHaveValue('We close on Mondays')
  expect(await page.locator('.counts').innerText()).toBe(counts)
  await page.getByLabel('Short name').fill('Closed day')
  await press(page, 'Add point')
  await expect(warnings(page)).toHaveCount(0)

  // The brief has changed, so one more look is possible. The ignored warning stays away.
  await press(page, 'Check for mistakes')
  await expect(checker(page)).toContainText('No open warnings for this version.')
  await page.reload()
  await expect(checker(page)).toContainText('No open warnings for this version.')
})

test('when AI fails, the brief stays and Undo still works', async ({ page }) => {
  await page.route('**/api/mistakes', (route) =>
    route.fulfill({ status: 503, json: { detail: 'AI is busy, or its free limit for today is used up.' } }),
  )
  await press(page, 'Check for mistakes')
  await expect(page.getByRole('alert')).toContainText('free limit for today is used up')
  await expect(page.getByRole('button', { name: 'Check for mistakes' })).toBeEnabled()
  await press(page, 'Undo the last change')
  await expect(page.locator('.counts')).toContainText('0 Confirmed')
})
