import { expect, type Page } from '@playwright/test'

type NewPoint = { words: string; about?: string; name?: string; confirmed?: boolean; notWanted?: boolean }

export async function addPoint(page: Page, point: NewPoint) {
  await page.getByLabel('Client’s exact words').fill(point.words)
  if (point.about) await page.getByLabel('What is it about?').selectOption(point.about)
  if (point.name) await page.getByLabel('Short name').fill(point.name)
  if (point.confirmed) await page.getByLabel(/^Confirmed:/).check()
  if (point.notWanted) await page.getByLabel('The client does not want this').check()
  await page.getByRole('button', { name: 'Add point' }).click()
  await expect(page.getByLabel('Points').getByRole('button', { name: `“${point.words}”` })).toBeVisible()
}

/** On a phone the review shows one part at a time. On a large screen all three are there. */
export async function show(page: Page, part: 'Request' | 'Points' | 'BriefGuard') {
  await page.getByRole('heading', { name: 'Review each point' }).waitFor()
  const tab = page.getByRole('group', { name: 'Show' }).getByRole('button', { name: part })
  if (await tab.isVisible()) await tab.click()
  else if (part === 'BriefGuard') {
    const fold = page.locator('.guard-fold')
    if ((await fold.getAttribute('open')) === null) await fold.locator('summary').click()
  }
}

export async function addBakeryPoints(page: Page) {
  await page.goto('/brief')
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await addPoint(page, { words: 'Must have a menu page', name: 'Menu page', confirmed: true })
  await addPoint(page, { words: 'No online payment', about: 'Online payment', notWanted: true, confirmed: true })
  await addPoint(page, { words: 'simple, modern', about: 'Visual style' })
  await addPoint(page, { words: 'in one month', about: 'Deadline' })
  await addPoint(page, { words: 'Maybe online orders', about: 'Ordering' })
}

export async function reply(page: Page, text: string) {
  await page.getByLabel('Paste the reply').fill(text)
  await page.getByRole('button', { name: 'Preview the changes' }).click()
  await page.getByRole('button', { name: 'Apply' }).click()
}

export async function noSidewaysScroll(page: Page) {
  const extra = await page.evaluate(() =>
    [document.documentElement, document.getElementById('root')!].reduce((sum, each) => sum + each.scrollWidth - each.clientWidth, 0),
  )
  expect(extra).toBe(0)
}
