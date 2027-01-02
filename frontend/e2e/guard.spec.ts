import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { addBakeryPoints, addPoint, noSidewaysScroll, show } from './helpers'

const guard = (page: Page) => page.getByRole('region', { name: 'BriefGuard' })
const warnings = (page: Page) => guard(page).getByRole('list', { name: 'Warnings' }).getByRole('listitem')
const press = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true }).click()

test('rule checks follow every change, without AI', async ({ page }) => {
  await addBakeryPoints(page)
  await show(page, 'BriefGuard')
  await expect(warnings(page)).toHaveCount(3)
  const ordering = warnings(page).filter({ hasText: 'Ordering' })
  await expect(ordering).toContainText('The client wrote “Maybe”, so this is not decided.')
  await expect(ordering).toContainText('Why it matters: If you quote this now')
  await expect(ordering).toContainText('“Maybe online orders”')
  await press(page, /^Dismiss: Visual style/)
  await expect(warnings(page)).toHaveCount(2)
  await show(page, 'Points')
  await press(page, 'Remove Ordering')
  await press(page, 'Remove Deadline')
  // The request still says "in one month", so the deadline is not called Missing.
  await expect(page.getByLabel('Points').getByText('The request mentions this, but')).toBeVisible()
  await show(page, 'BriefGuard')
  await expect(warnings(page)).toHaveCount(2)
  await expect(warnings(page).filter({ hasText: 'No point uses this sentence.' })).toContainText('“Maybe online orders.”')
  await page.reload()
  await show(page, 'BriefGuard')
  await expect(warnings(page)).toHaveCount(2)
  await expect(page.locator('.counts')).toContainText('2 Confirmed2 Unclear')
  await show(page, 'Points')
  await press(page, 'Deadline is not needed')
  await expect(page.locator('.counts')).toContainText('2 Confirmed1 Unclear')
})

test('Ask client starts the questions with that point', async ({ page }) => {
  await addBakeryPoints(page)
  await show(page, 'BriefGuard')
  await press(page, /^Ask client: Deadline/)
  await expect(page.getByRole('group', { name: /^1\. When must the website be ready/ })).toBeVisible()
  await press(page, '2 Review')
  await show(page, 'BriefGuard')
  await press(page, /^Ask client: Ordering/)
  await expect(page.getByText('This is already question 2 of S1.')).toBeVisible()
})

test('words that no point uses can be asked about', async ({ page }) => {
  await page.goto('/brief')
  await page.getByLabel('Client’s request').fill('Need a menu page. Please add a map to the shop.')
  await press(page, 'Start by hand')
  await addPoint(page, { words: 'a menu page', name: 'Menu page', confirmed: true })
  await show(page, 'BriefGuard')
  await press(page, /^Ask client: Words not used yet/)
  await expect(page.getByRole('group', { name: /^1\. You wrote “Please add a map to the shop\./ })).toBeVisible()
  await expect(page.locator('.counts')).toContainText('1 Confirmed1 Unclear')
})

test('no online payment and Razorpay is shown as a conflict', async ({ page }) => {
  await page.goto('/brief')
  await press(page, 'Saree shop')
  await press(page, 'Start by hand')
  await addPoint(page, { words: 'No online payments', about: 'Online payment', notWanted: true, confirmed: true })
  await addPoint(page, { words: 'Customers should pay through Razorpay', name: 'Razorpay', confirmed: true })
  await show(page, 'BriefGuard')
  await expect(warnings(page).filter({ hasText: 'Conflicting phrases' })).toHaveCount(1)
  const card = warnings(page).filter({ hasText: 'Conflicting phrases' })
  await expect(card.locator('blockquote')).toHaveText(['“No online payments”', '“Customers should pay through Razorpay”'])
  await show(page, 'Request')
  await expect(page.getByText('2 conflicting phrases underlined in red')).toBeVisible()
  await expect(page.locator('.request-text + details')).not.toContainText('vague')
  await expect(page.locator('.counts')).toContainText('0 Confirmed3 Unclear')
})

test.describe('with fixed AI answers', () => {
  // These tests use the real app and adapter with fixed answers in place of Claude.
  test.skip(Boolean(process.env.PUBLIC_URL), 'The public site has no fixed answers.')

  test.beforeEach(async ({ page }, info) => {
    await page.setExtraHTTPHeaders({ 'X-Forwarded-For': info.testId })
    await page.goto('http://127.0.0.1:8124/brief')
    await page.getByText(/AI is set up/).waitFor()
  })

  async function byHand(page: Page) {
    await page.getByLabel('Client’s request').fill('Need a menu page. We close on Mondays.')
    await press(page, 'Start by hand')
    await addPoint(page, { words: 'a menu page', name: 'Menu page', confirmed: true })
    await show(page, 'BriefGuard')
  }

  test('AI looks only when the user presses the button', async ({ page }) => {
    let looks = 0
    page.on('request', (request) => void (looks += Number(request.url().endsWith('/api/mistakes'))))
    await press(page, 'Bakery website')
    await press(page, 'Analyse with BriefGuard')
    await show(page, 'BriefGuard')
    await expect(guard(page)).toContainText('AI has not checked this brief.')
    expect(looks).toBe(0)
    await press(page, 'Check with AI')
    await expect(guard(page)).toContainText('Rules and AI have checked this version. Read by Claude by Anthropic.')
    await expect(guard(page)).toContainText(/AI calls used today: \d+ of 200/)
    await expect(page.getByRole('button', { name: 'Recheck' })).toBeDisabled()
    await show(page, 'Points')
    await press(page, 'Remove Menu page')
    await show(page, 'BriefGuard')
    await expect(guard(page)).toContainText('The brief has changed since the last AI check.')
    await page.reload()
    await show(page, 'BriefGuard')
    await expect(page.getByRole('button', { name: 'Recheck' })).toBeEnabled()
    expect(looks).toBe(1)
    await press(page, 'Recheck')
    await expect(guard(page)).toContainText('Rules and AI have checked this version.')
    expect(looks).toBe(2)
  })

  test('the user can go on working while AI checks, and nothing is lost', async ({ page }) => {
    await page.route('**/api/mistakes', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500))
      await route.continue()
    })
    await byHand(page)
    await press(page, 'Check with AI')
    await expect(guard(page)).toContainText('You can go on working.')
    await show(page, 'Points')
    await press(page, 'Who approves is not needed')
    await show(page, 'BriefGuard')
    await expect(warnings(page).filter({ hasText: 'AI says' })).toHaveCount(2)
    await show(page, 'Points')
    await expect(page.getByText('Bring back: Who approves')).toBeVisible()
  })

  test('it warns, changes nothing, and leaves the choice to the user', async ({ page }) => {
    await byHand(page)
    const counts = await page.locator('.counts').innerText()
    await press(page, 'Check with AI')
    await expect(warnings(page)).toHaveCount(2)
    await expect(guard(page)).not.toContainText('We want an app')
    await expect(guard(page)).toContainText('it can be wrong')
    expect(await page.locator('.counts').innerText()).toBe(counts)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((each) => each.id)).toEqual([])
    await noSidewaysScroll(page)

    await press(page, /^Fix: A guess\?/)
    await expect(page.getByLabel('Points').getByRole('listitem').filter({ hasText: 'Menu page' })).toBeFocused()
    await expect(page.locator('mark')).toHaveText('a menu page')
    await show(page, 'BriefGuard')
    await press(page, /^Dismiss: A guess\?/)
    await expect(warnings(page)).toHaveCount(1)

    await press(page, /^Fix: Missed point\?/)
    await expect(page.getByLabel('Client’s exact words')).toBeFocused()
    await expect(page.getByLabel('Client’s exact words')).toHaveValue('We close on Mondays')
    expect(await page.locator('.counts').innerText()).toBe(counts)
    await page.getByLabel('Short name').fill('Closed day')
    await press(page, 'Add point')
    await show(page, 'BriefGuard')
    await expect(warnings(page).filter({ hasText: 'AI says' })).toHaveCount(0)
    // The dismissed warning stays away.
    await press(page, 'Recheck')
    await expect(guard(page)).toContainText('Rules and AI have checked this version.')
    await expect(warnings(page).filter({ hasText: 'AI says' })).toHaveCount(0)
  })

  test('asking about a Confirmed point opens it again, and says so', async ({ page }) => {
    await byHand(page)
    await press(page, 'Check with AI')
    await press(page, /^Ask client: A guess\?/)
    await expect(page.getByRole('group', { name: /^1\. You wrote “a menu page”/ })).toBeVisible()
    await press(page, '4 Brief')
    await expect(page.getByRole('region', { name: 'What Changed' })).toContainText('Opened again by you, to ask the client')
  })

  test('when AI fails, the rules, the brief and Undo still work', async ({ page }) => {
    await page.route('**/api/mistakes', (route) =>
      route.fulfill({ status: 503, json: { detail: 'AI is off for today, because our free daily limit at Cloudflare is used up.' } }),
    )
    await byHand(page)
    await press(page, 'Check with AI')
    await expect(guard(page)).toContainText('free daily limit at Cloudflare is used up')
    await expect(guard(page)).toContainText('The rule checks still work.')
    await expect(page.getByRole('button', { name: 'Recheck' })).toBeEnabled()
    await press(page, 'Undo the last change')
    await expect(page.locator('.counts')).toContainText('0 Confirmed')
  })
})
