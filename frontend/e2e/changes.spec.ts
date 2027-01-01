import { expect, test, type Page } from '@playwright/test'
import { addBakeryPoints, addPoint, noSidewaysScroll, reply } from './helpers'

const changes = (page: Page) => page.getByRole('region', { name: 'What changed' })
const newest = (page: Page) => changes(page).getByRole('listitem').first()
const open = (page: Page, step: string) => page.getByRole('button', { name: step, exact: true }).click()

test('shows old value, new value and cause, and survives a reload', async ({ page }) => {
  await page.goto('/brief')
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await open(page, 'Start by hand')
  await open(page, '4 Brief')
  await expect(changes(page)).toContainText('Nothing has changed')

  await open(page, '2 Review')
  await addPoint(page, { words: 'Must have a menu page', name: 'Menu page', confirmed: true })
  await addPoint(page, { words: 'Maybe online orders', about: 'Ordering' })
  await addPoint(page, { words: 'in one month', about: 'Deadline' })
  await addPoint(page, { words: 'simple, modern', about: 'Visual style' })
  await open(page, '3 Ask')
  await open(page, 'Make the next questions')
  await reply(page, 'S1: 2B')
  await open(page, '4 Brief')
  await expect(newest(page)).toHaveText('Number of pagesBeforeMissingAfterConfirmed: 2 to 5 pagesCauseClient reply S1: 2B')

  await page.getByRole('button', { name: 'Edit: Features, Menu page', exact: true }).click()
  await page.getByLabel('Features, Menu page', { exact: true }).fill('Menu with prices')
  await open(page, 'Save')
  await expect(newest(page)).toHaveText('Words in the briefBeforeMenu pageAfterMenu with pricesCauseEdited by you')
  await page.reload()
  await expect(newest(page)).toContainText('Menu with prices')
  await changes(page).getByText(/Show older changes/).click()
  await noSidewaysScroll(page)
})

test('undo takes the change out of the list', async ({ page }) => {
  await addBakeryPoints(page)
  await open(page, 'Who approves is not needed')
  await open(page, '4 Brief')
  await expect(newest(page)).toContainText('AfterNot neededCauseDecided by you, not by the client')
  await open(page, 'Undo the last change')
  await expect(newest(page)).toContainText('Maybe online orders')
})

test('work saved before this list existed still opens', async ({ page }) => {
  await addBakeryPoints(page)
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('briefready')!)
    delete saved.project.history
    localStorage.setItem('briefready', JSON.stringify({ ...saved, step: 'Brief' }))
  })
  await page.reload()
  await expect(changes(page)).toContainText('Nothing has changed')
  await expect(page.locator('.counts')).toContainText('2 Confirmed3 Unclear3 Missing')
})
