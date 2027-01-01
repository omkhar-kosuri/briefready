import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { addBakeryPoints, noSidewaysScroll, show } from './helpers'

test('vague words are underlined while the message is pasted', async ({ page }) => {
  await page.goto('/brief')
  await expect(page.getByRole('heading', { name: 'Example' })).toBeVisible()
  const message = '🍞 A modern site, maybe with orders. <b>Soon</b>.'
  await page.getByLabel('Client’s request').fill(message)
  const found = page.getByRole('region', { name: '3 vague words found' })
  await expect(found.locator('.marked-text')).toHaveText(message)
  await expect(found.locator('.marked-text .vague')).toHaveText(['modern', 'maybe', 'Soon'])
  await expect(found).toContainText('Which exact date?')
  await expect(found.locator('.vague').first()).toHaveCSS('color', 'rgb(179, 38, 30)')
  expect((await new AxeBuilder({ page }).analyze()).violations.map((each) => each.id)).toEqual([])
  await noSidewaysScroll(page)
  await page.getByLabel('Client’s request').fill('Five pages please.')
  await expect(page.getByText('Our rules found none.')).toBeVisible()
  await page.getByLabel('Client’s request').fill('')
  await expect(page.getByRole('heading', { name: 'Example' })).toBeVisible()
})

test('when the check fails, the user can go on', async ({ page }) => {
  await page.route('**/api/vague-words', (route) => route.abort())
  await page.goto('/brief')
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await expect(page.getByText('The vague words could not be checked')).toBeVisible()
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await expect(page.getByRole('heading', { name: 'Review each point' })).toBeVisible()
})

test('the review keeps the underlines, also inside the highlighted quote', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: '“Maybe online orders”' }).click()
  await show(page, 'Request')
  await expect(page.locator('.request-text .vague')).toHaveText(['simple', 'modern', 'in one month', 'Maybe'])
  await expect(page.locator('mark')).toHaveText('Maybe online orders')
  await expect(page.locator('mark .vague')).toHaveText('Maybe')
  await page.getByText('underlined in red').click()
  await expect(page.getByText('Do you want this or not?', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Write the questions' }).click()
  await expect(page.getByRole('heading', { name: 'Ask the client' })).toBeVisible()
  await page.getByRole('button', { name: '2 Review' }).click()
  await show(page, 'Request')
  await expect(page.getByRole('heading', { name: 'Question set S1' })).toBeVisible()
  await expect(page.locator('.choices')).toContainText('WhatsApp')
})
