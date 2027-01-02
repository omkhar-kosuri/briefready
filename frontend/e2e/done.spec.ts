import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { addBakeryPoints, noSidewaysScroll } from './helpers'

const done = (page: Page) => page.locator('.done-when')
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()

test('a check can be written, copied, changed and removed by hand', async ({ page }) => {
  await addBakeryPoints(page)
  await press(page, '4 Brief')
  await expect(done(page)).toHaveCount(1)
  // On our computer this page has no AI. The public site may have it.
  if (!process.env.PUBLIC_URL) {
    await expect(page.getByRole('button', { name: 'Suggest checks with AI' })).toHaveCount(0)
  }

  await press(page, 'Write a check: Done when, Menu page')
  await page.getByLabel('Done when, Menu page', { exact: true }).fill('A visitor can open the menu from the home page.')
  await press(page, 'Save')
  await expect(done(page)).toContainText('Accepted by you. The client has not confirmed it.')
  await expect(page.getByLabel('Checklist as plain text')).toHaveValue(
    /\[ \] Menu page .*\n {4}Done when \(our words, not confirmed by the client\): A visitor can open the menu/,
  )
  await expect(page.getByRole('region', { name: 'What Changed' })).toContainText('Done when: Menu page')
  await expect(page.locator('.counts')).toContainText('2 Confirmed3 Unclear4 Missing')
  await page.reload()
  await expect(done(page)).toContainText('A visitor can open the menu')
  await press(page, 'Remove the check: Menu page')
  await expect(done(page)).toContainText('no check yet')
})

test.describe('with fixed AI answers', () => {
  test.skip(Boolean(process.env.PUBLIC_URL), 'The public site has no fixed answers.')

  test('AI suggests, rules refuse an invented number, and only Accept makes it count', async ({ page }, info) => {
    await page.setExtraHTTPHeaders({ 'X-Forwarded-For': info.testId })
    await page.goto('http://127.0.0.1:8124/brief')
    await press(page, 'Bakery website')
    await press(page, 'Analyse with BriefGuard')
    await press(page, '4 Brief')
    await press(page, 'Suggest checks with AI')
    await expect(page.getByText('They do not count until you accept them.')).toBeVisible()
    await expect(done(page).first()).toContainText('Suggested by AI. It does not count until you accept it.')
    await expect(page.getByRole('article')).not.toContainText('12 cakes')
    await expect(page.getByLabel('Brief as plain text')).not.toHaveValue(/Done when/)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((each) => each.id)).toEqual([])
    await noSidewaysScroll(page)

    await press(page, 'Accept: Bakery website')
    await expect(page.getByLabel('Brief as plain text')).toHaveValue(/Done when .*: A visitor can open the website in a browser\./)
    await press(page, 'Undo the last change')
    await expect(page.getByLabel('Brief as plain text')).not.toHaveValue(/Done when/)
  })

  test('when AI fails, the checks can still be written by hand', async ({ page }, info) => {
    await page.setExtraHTTPHeaders({ 'X-Forwarded-For': info.testId })
    await page.goto('http://127.0.0.1:8124/brief')
    await press(page, 'Bakery website')
    await press(page, 'Analyse with BriefGuard')
    await press(page, '4 Brief')
    await page.route('**/api/done-checks', (route) =>
      route.fulfill({ status: 503, json: { detail: 'AI is off for today, because our free daily limit at Cloudflare is used up.' } }),
    )
    await press(page, 'Suggest checks with AI')
    await expect(page.getByRole('alert')).toContainText('free daily limit at Cloudflare is used up')
    await expect(page.getByRole('button', { name: 'Write a check: Done when, Menu page' })).toBeEnabled()
  })
})
