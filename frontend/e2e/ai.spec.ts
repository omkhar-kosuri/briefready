import { expect, test } from '@playwright/test'
import { noSidewaysScroll, show } from './helpers'

// These tests use the real app and adapter with fixed answers in place of Claude.
test.skip(Boolean(process.env.PUBLIC_URL), 'The public site has no fixed answers.')

test.beforeEach(async ({ page }, info) => {
  // Each test is a different visitor, so the AI limit does not stop the tests.
  await page.setExtraHTTPHeaders({ 'X-Forwarded-For': info.testId })
  await page.goto('http://127.0.0.1:8124/brief')
})

// The pretend AI calls every point Confirmed, so these labels come from our rules.
test('rules correct the AI, say why, and every quote can be shown', async ({ page }) => {
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await page.getByRole('button', { name: 'Analyse with BriefGuard' }).click()
  await expect(page.getByText(/AI suggested these points/)).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.counts')).toContainText('3 Confirmed3 Unclear4 Missing')
  await expect(page.getByLabel('Points').getByText('The client wrote “Maybe”, so this is not decided.')).toBeVisible()
  await expect(page.getByText('Online payment (not wanted)')).toBeVisible()
  await page.getByRole('button', { name: '“Maybe online orders”' }).click()
  await expect(page.locator('mark')).toHaveText('Maybe online orders')
  await noSidewaysScroll(page)
})

test('when AI fails, the app says so and uses our rules', async ({ page }) => {
  await page.getByLabel('Client’s request').fill('AI must fail. We need a website.')
  await page.getByRole('button', { name: 'Analyse with BriefGuard' }).click()
  await expect(page.getByRole('alert')).toContainText('AI has a problem right now. Our rules looked for points instead.')
  await expect(page.getByRole('alert')).toBeInViewport({ ratio: 1 })
  await expect(page.locator('.counts')).toContainText('1 Confirmed0 Unclear5 Missing')
  await page.getByText('Add a point by hand').click()
  await expect(page.getByRole('button', { name: 'Add point' })).toBeVisible()
  await show(page, 'Request')
  await expect(page.locator('.request-text')).toHaveText('AI must fail. We need a website.')
})

test('the page says who read the text and how many calls were used, and keeps identical answers', async ({ page }) => {
  const used = async () => Number(/today: (\d+) of 200/.exec(await page.getByText(/AI calls used today/).first().innerText())?.[1] ?? NaN)
  await page.getByLabel('Client’s request').fill(`Need a bakery website. Must have a menu page. ${test.info().testId}`)
  const before = await used()
  await page.getByRole('button', { name: 'Analyse with BriefGuard' }).click()
  await expect(page.getByText(/read by Claude by Anthropic/)).toBeVisible()
  await page.getByRole('button', { name: '1 Home' }).click()
  // Other tests may use the same server, so the number is only known to grow.
  await expect.poll(used).toBeGreaterThan(before)
  const posts: string[] = []
  page.on('response', (response) => void (response.url().endsWith('/api/analyse') && posts.push(response.headers()['x-ai-read-by'] ?? '')))
  page.on('dialog', (dialog) => dialog.accept())
  await page.getByRole('button', { name: 'Analyse with BriefGuard' }).click()
  await expect(page.getByText(/read by Claude by Anthropic/)).toBeVisible()
  expect(posts).toEqual(['Claude by Anthropic'])
})
