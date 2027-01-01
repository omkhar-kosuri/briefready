import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { addBakeryPoints, noSidewaysScroll } from './helpers'

test.skip(Boolean(process.env.PUBLIC_URL), 'The public site has no fixed answers.')

test('without AI, the quick answers still work and say where they come from', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: 'Ask the assistant' }).click()
  const panel = page.getByRole('region', { name: 'Assistant' })
  await expect(panel).toContainText('AI is off')
  await expect(panel.getByLabel('Your message')).toBeDisabled()
  await panel.getByRole('button', { name: 'What is still open?' }).click()
  await expect(panel).toContainText('• Deadline (unclear)')
  await expect(panel).toContainText('From our rules, not AI')
  await noSidewaysScroll(page)
  expect((await new AxeBuilder({ page }).analyze()).violations.map((each) => each.id)).toEqual([])
  await panel.getByRole('button', { name: 'Open Ask' }).click()
  await expect(page.getByRole('heading', { name: 'Ask the client' })).toBeVisible()
  await page.getByRole('button', { name: 'Ask the assistant' }).click()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Ask the assistant' })).toBeFocused()
})

// The real app and adapter with fixed answers in place of the AI.
test('with AI it answers in the chat, and an invented price is not shown', async ({ page }, info) => {
  await page.setExtraHTTPHeaders({ 'X-Forwarded-For': info.testId })
  await page.goto('http://127.0.0.1:8124/')
  await page.getByRole('button', { name: 'Ask the assistant' }).click()
  const panel = page.getByRole('region', { name: 'Assistant' })
  await panel.getByLabel('Your message').fill('What does “soon” mean?')
  await page.keyboard.press('Enter')
  await expect(panel).toContainText('Ask the client which day they mean.')
  await expect(panel).toContainText('AI answer')
  await panel.getByLabel('Your message').fill('How much should I charge?')
  await panel.getByRole('button', { name: 'Send' }).click()
  await expect(panel).toContainText('it contained a number that is not in your brief')
  await expect(panel).not.toContainText('900')
  expect((await new AxeBuilder({ page }).analyze()).violations.map((each) => each.id)).toEqual([])
  await page.route('**/api/assistant', (route) => route.abort())
  await panel.getByLabel('Your message').fill('Hello?')
  await page.keyboard.press('Enter')
  await expect(panel.getByRole('alert')).toContainText('cannot be reached')
  await expect(panel.getByLabel('Your message')).toHaveValue('Hello?')
})
