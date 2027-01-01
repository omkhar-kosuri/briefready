import { expect, test } from '@playwright/test'

test('FastAPI serves the app and the app reaches the API', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()))
  page.on('pageerror', (error) => problems.push(error.message))

  await page.goto('/brief')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Turn a vague request')
  await expect(page.getByText(/No AI provider is set up|AI is set up/)).toBeVisible()
  expect(problems).toEqual([])
})

test('the page never scrolls sideways', async ({ page }) => {
  await page.goto('/brief')
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(extra).toBe(0)
})

test('the first Tab press offers to skip to the content', async ({ page }) => {
  await page.goto('/brief')
  const link = page.getByRole('link', { name: 'Skip to content' })
  await link.waitFor({ state: 'attached' }) // the page is drawn a moment after it has loaded
  await page.keyboard.press('Tab')
  await expect(link).toBeFocused()
  await expect(link).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.locator('main')).toBeFocused()
})
