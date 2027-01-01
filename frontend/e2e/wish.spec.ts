import { expect, test } from '@playwright/test'
import { addPoint, noSidewaysScroll } from './helpers'

test('an open wish stays until the client answers about it', async ({ page }) => {
  const press = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const brief = page.getByLabel('Brief as plain text')
  const message = page.getByLabel('Message for the client')
  await page.goto('/brief')
  await page.getByLabel('Client’s request').fill('We need a website with class times. Maybe they can also book online.')
  await press('Start by hand')
  await addPoint(page, { words: 'book online', about: 'Main features' })

  await press('3 Ask')
  await press('Make the next questions')
  await expect(message).toHaveValue(/1\. You wrote “book online”\. Should we include this\?\nA Yes, include “book online”/)
  await expect(message).toHaveValue(/2\. How many pages/)
  await page.getByLabel('Paste the reply').fill('S1: 2B')
  await press('Preview the changes')
  await press('Apply')
  await press('4 Brief')
  await expect(brief).toHaveValue(/Number of pages: 2 to 5 pages/)
  await expect(brief).toHaveValue(/Main features \(Unclear\): To be confirmed \(“book online”\)/)

  await press('3 Ask')
  await page.getByLabel('Paste the reply').fill('S1: 1A')
  await press('Preview the changes')
  await noSidewaysScroll(page)
  await press('Apply')
  await press('4 Brief')
  await expect(brief).toHaveValue(/Main features: Yes, include “book online” \(Client reply S1: 1A\)/)
})
