import { expect, test, type Page } from '@playwright/test'

type NewPoint = { words: string; about?: string; name?: string; confirmed?: boolean; notWanted?: boolean }

async function addPoint(page: Page, point: NewPoint) {
  await page.getByLabel('Client’s exact words').fill(point.words)
  if (point.about) await page.getByLabel('What is it about?').selectOption(point.about)
  if (point.name) await page.getByLabel('Short name').fill(point.name)
  if (point.confirmed) await page.getByLabel(/^Confirmed:/).check()
  if (point.notWanted) await page.getByLabel('The client does not want this').check()
  await page.getByRole('button', { name: 'Add point' }).click()
  await expect(page.getByLabel('Points').getByText(`“${point.words}”`)).toBeVisible()
}

async function addBakeryPoints(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await addPoint(page, { words: 'Must have a menu page', name: 'Menu page', confirmed: true })
  await addPoint(page, { words: 'No online payment', about: 'Online payment', notWanted: true, confirmed: true })
  await addPoint(page, { words: 'simple, modern', about: 'Visual style' })
  await addPoint(page, { words: 'in one month', about: 'Deadline' })
  await addPoint(page, { words: 'Maybe online orders', about: 'Ordering' })
}

async function noSidewaysScroll(page: Page) {
  const extra = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  )
  expect(extra).toBe(0)
}

test('bakery: from request to an updated brief, without AI', async ({ page }) => {
  await addBakeryPoints(page)
  const counts = page.locator('.counts')
  await expect(counts).toContainText('2 Confirmed3 Unclear3 MissingNot ready to quote: 6 open points')

  await page.getByRole('button', { name: '“in one month”' }).click()
  await expect(page.locator('mark')).toHaveText('in one month')
  await page.getByRole('button', { name: '“Maybe online orders”' }).click()
  await expect(page.locator('mark')).toHaveText('Maybe online orders')
  await expect(page.locator('mark')).toBeInViewport()
  await noSidewaysScroll(page)

  await page.getByRole('button', { name: '3 Ask' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await page.getByRole('button', { name: 'Make the next question' }).click()
  await expect(page.getByLabel('Message for the client')).toHaveValue(/1\. How should customers order\?/)

  await page.getByLabel('Paste the reply').fill('S7: 1B')
  await page.getByRole('button', { name: 'Preview the change' }).click()
  await expect(page.getByRole('alert')).toContainText('There is no question set S7')

  await page.getByLabel('Paste the reply').fill('S1: 1B')
  await page.getByRole('button', { name: 'Preview the change' }).click()
  await expect(page.getByText('Ordering: WhatsApp button')).toBeVisible()
  await expect(counts).toContainText('2 Confirmed') // nothing changes before Apply
  await noSidewaysScroll(page)
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(counts).toContainText('3 Confirmed2 Unclear3 MissingNot ready to quote: 5 open points')

  await page.getByRole('button', { name: '4 Brief' }).click()
  const text = page.getByLabel('Brief as plain text')
  await expect(text).toHaveValue(/\[ \] Ordering: WhatsApp button \(Client reply S1: 1B\)/)
  await expect(text).toHaveValue(/Not included\n- Online payment \(“No online payment”\)/)
  await expect(text).toHaveValue(/Deadline: To be confirmed/)
  await noSidewaysScroll(page)
})

test('the order form waits for the client to agree', async ({ page }) => {
  await addBakeryPoints(page)
  await page.getByRole('button', { name: '3 Ask' }).click()
  await page.getByRole('button', { name: 'Make the next question' }).click()
  await page.getByLabel('Paste the reply').fill('S1: 1C')
  await page.getByLabel('Paste the reply').press('Enter')
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(page.getByText(/Awaiting client confirmation/)).toBeVisible()
  await expect(page.locator('.counts')).toContainText('2 Confirmed3 Unclear')
})

test('selected words become the quote', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Video reel' }).click()
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await expect(page.locator('.counts')).toContainText('4 Missing')
  await page.locator('.request-text').evaluate((element) => {
    const range = document.createRange()
    range.setStart(element.firstChild!, 7)
    range.setEnd(element.firstChild!, 21)
    window.getSelection()!.removeAllRanges()
    window.getSelection()!.addRange(range)
  })
  await page.getByRole('button', { name: 'Use selected words' }).click()
  await expect(page.getByLabel('Client’s exact words')).toHaveValue('cinematic reel')
})

test('words that are not in the request are refused', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Bakery website' }).click()
  await page.getByRole('button', { name: 'Start by hand' }).click()
  await page.getByLabel('Client’s exact words').fill('We want a blog')
  await page.getByLabel('Short name').fill('Blog')
  await page.getByRole('button', { name: 'Add point' }).click()
  await expect(page.getByRole('alert')).toContainText('copied exactly')
})
